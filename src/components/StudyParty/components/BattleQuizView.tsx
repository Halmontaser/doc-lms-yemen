import React, { useState, useEffect } from 'react';
import { ChevronLeft, Sword, CheckCircle2, XCircle, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { cn } from '../../../lib/utils';
import { Peer, SubjectType } from '../types';
import { QUESTIONS_DB } from '../constants';

interface BattleQuizViewProps {
  selectedOpponent: Peer;
  battleSubject: SubjectType;
  onBackToLobby: () => void;
  onRestartBattle: (opponent: Peer, subject: SubjectType) => void;
}

export const BattleQuizView: React.FC<BattleQuizViewProps> = ({
  selectedOpponent,
  battleSubject,
  onBackToLobby,
  onRestartBattle
}) => {
  const [battleQuestionIdx, setBattleQuestionIdx] = useState(0);
  const [battleTimer, setBattleTimer] = useState(15);
  const [myScore, setMyScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [mySelectedAns, setMySelectedAns] = useState<number | null>(null);
  const [opponentSelectedAns, setOpponentSelectedAns] = useState<number | null>(null);
  const [battleStatus, setBattleStatus] = useState<'countdown' | 'playing' | 'result'>('countdown');
  const [battleCountdown, setBattleCountdown] = useState(3);

  // Battle Countdown Timer
  useEffect(() => {
    let timer: any = null;
    if (battleStatus === 'countdown') {
      if (battleCountdown > 0) {
        timer = setTimeout(() => setBattleCountdown(battleCountdown - 1), 1000);
      } else {
        setBattleStatus('playing');
        setBattleTimer(15);
      }
    }
    return () => clearTimeout(timer);
  }, [battleStatus, battleCountdown]);

  const handleBattleNextQuestion = () => {
    const currentQ = QUESTIONS_DB[battleSubject][battleQuestionIdx];
    const simulatedOpponentAns = Math.random() > 0.3 ? currentQ.correctIndex : (currentQ.correctIndex + 1) % 4;
    setOpponentSelectedAns(simulatedOpponentAns);

    if (mySelectedAns === currentQ.correctIndex) {
      setMyScore(s => s + 100);
    }
    if (simulatedOpponentAns === currentQ.correctIndex) {
      setOpponentScore(s => s + 100);
    }

    setTimeout(() => {
      if (battleQuestionIdx + 1 < QUESTIONS_DB[battleSubject].length) {
        setBattleQuestionIdx(i => i + 1);
        setBattleTimer(15);
        setMySelectedAns(null);
        setOpponentSelectedAns(null);
      } else {
        setBattleStatus('result');
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    }, 2000);
  };

  // Battle Question Play Timer
  useEffect(() => {
    let timer: any = null;
    if (battleStatus === 'playing') {
      if (battleTimer > 0) {
        timer = setInterval(() => setBattleTimer(t => t - 1), 1000);
      } else {
        handleBattleNextQuestion();
      }
    }
    return () => clearInterval(timer);
  }, [battleStatus, battleTimer, battleQuestionIdx, mySelectedAns]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 relative z-10 text-right flex flex-col h-[75vh]">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToLobby} 
            className="p-2 hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h3 className="text-2xl font-black text-white flex items-center gap-2">
            <Sword className="w-6 h-6 text-indigo-400" />
            <span>مسابقة التحدي الحي</span>
          </h3>
        </div>
        <div className="text-xs text-slate-400 font-bold bg-slate-800 px-3 py-1.5 rounded-full uppercase tracking-widest">
          موضوع المسابقة: {battleSubject === 'chemistry' ? 'كيمياء' : battleSubject === 'physics' ? 'فيزياء' : 'رياضيات'}
        </div>
      </div>

      {battleStatus === 'countdown' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <motion.div 
            key={battleCountdown} 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            className="text-8xl font-black text-indigo-400"
          >
            {battleCountdown}
          </motion.div>
          <h3 className="text-2xl font-bold text-slate-300">يتم إعداد حلبة التحدي والمواجهة...</h3>
        </div>
      )}

      {battleStatus === 'playing' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="bg-slate-800 p-6 rounded-3xl border border-slate-700/80 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-400 font-bold">السؤال {battleQuestionIdx + 1} من {QUESTIONS_DB[battleSubject].length}</span>
                <span className="bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full">المتبقي: {battleTimer} ثانية</span>
              </div>
              <h3 className="text-xl lg:text-2xl font-bold text-white leading-relaxed text-right">
                {QUESTIONS_DB[battleSubject][battleQuestionIdx].question}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {QUESTIONS_DB[battleSubject][battleQuestionIdx].options.map((option, idx) => {
                const isSelectedByMe = mySelectedAns === idx;
                const isCorrect = QUESTIONS_DB[battleSubject][battleQuestionIdx].correctIndex === idx;
                const showFeedback = mySelectedAns !== null;
                
                return (
                  <button
                    key={idx}
                    disabled={mySelectedAns !== null}
                    onClick={() => setMySelectedAns(idx)}
                    className={cn(
                      "p-5 rounded-2xl border text-right font-bold transition-all flex items-center justify-between gap-4",
                      showFeedback 
                        ? isCorrect 
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : isSelectedByMe 
                            ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        : 'bg-slate-800 hover:bg-slate-750 border-slate-700 hover:border-slate-500 text-white'
                    )}
                  >
                    <span>{option}</span>
                    {showFeedback && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                    {showFeedback && isSelectedByMe && !isCorrect && <XCircle className="w-5 h-5 text-rose-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-1 flex flex-col gap-6 bg-slate-800/40 p-6 rounded-3xl border border-slate-800 justify-around">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto border-2 border-indigo-500 font-bold text-indigo-400 text-xl">
                أ
              </div>
              <h4 className="font-bold text-white">أنت</h4>
              <div className="text-2xl font-black text-indigo-400">{myScore} XP</div>
              {mySelectedAns !== null && (
                <span className="text-xs bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full">
                  تم اختيار الإجابة
                </span>
              )}
            </div>

            <div className="text-center font-black text-2xl text-slate-600">VS</div>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-sky-500/20 rounded-full flex items-center justify-center mx-auto border-2 border-sky-500 font-bold text-sky-400 text-xl">
                {selectedOpponent.name[0]}
              </div>
              <h4 className="font-bold text-white">{selectedOpponent.name}</h4>
              <div className="text-2xl font-black text-sky-400">{opponentScore} XP</div>
              {opponentSelectedAns !== null && (
                <span className="text-xs bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full">
                  تم اختيار الإجابة
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {battleStatus === 'result' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center">
          <div className="w-24 h-24 bg-amber-500/20 rounded-full flex items-center justify-center border-2 border-amber-500 text-amber-400 mx-auto">
            <Trophy className="w-12 h-12" />
          </div>
          <div>
            <h3 className="text-3xl font-black text-white">
              {myScore > opponentScore ? '🎉 ألف مبروك! لقد فزت في التحدي' : myScore < opponentScore ? 'حظاً أوفر في المرة القادمة!' : 'تعادل رائع ومباراة ملحمية!'}
            </h3>
            <p className="text-slate-400 mt-2">
              نقاطك: <strong className="text-white">{myScore}</strong> مقابل <strong className="text-white">{opponentScore}</strong> لمنافسك {selectedOpponent.name}
            </p>
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={() => onRestartBattle(selectedOpponent, battleSubject)}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all"
            >
              جولة جديدة
            </button>
            <button
              onClick={onBackToLobby}
              className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl transition-all"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};
