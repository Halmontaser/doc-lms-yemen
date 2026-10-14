import React, { useState, useEffect } from 'react';
import { 
  ChevronLeft, 
  Sword, 
  CheckCircle2, 
  XCircle, 
  Trophy, 
  Clock, 
  RotateCcw, 
  Sparkles, 
  Zap, 
  Award 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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

  // Battle Countdown Timer (3, 2, 1, GO!)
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
    const simulatedOpponentAns = Math.random() > 0.35 ? currentQ.correctIndex : (currentQ.correctIndex + 1) % 4;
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

  const questions = QUESTIONS_DB[battleSubject] || [];
  const currentQ = questions[battleQuestionIdx];
  const subjectNameAr = battleSubject === 'chemistry' ? 'كيمياء' : battleSubject === 'physics' ? 'فيزياء' : 'رياضيات';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 relative z-10 text-right flex flex-col min-h-[80vh]">
      {/* Top Header */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToLobby} 
            className="p-2 hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <Sword className="w-5 h-5 text-indigo-400" />
              <span>حلبة التحدي الحي: مادة {subjectNameAr}</span>
            </h3>
            <span className="text-xs text-slate-400">أسئلة وزارية مجمعة للشهادة الثانوية 🇾🇪</span>
          </div>
        </div>

        <button
          onClick={onBackToLobby}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
        >
          الانسحاب للردهة
        </button>
      </div>

      {/* ── COUNTDOWN OVERLAY ── */}
      {battleStatus === 'countdown' && (
        <div className="flex-1 flex flex-col items-center justify-center space-y-6">
          <div className="flex items-center gap-8">
            <div className="text-center">
              <div className="w-20 h-20 rounded-3xl bg-indigo-600/20 border-2 border-indigo-500/40 flex items-center justify-center text-2xl font-black text-white shadow-xl">
                أنت
              </div>
              <span className="text-xs font-bold text-slate-300 mt-2 block">البطل المتحدي</span>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 font-black text-xl flex items-center justify-center shadow-lg">
              VS
            </div>

            <div className="text-center">
              <div className="w-20 h-20 rounded-3xl bg-rose-600/20 border-2 border-rose-500/40 flex items-center justify-center text-2xl font-black text-white shadow-xl">
                {selectedOpponent.name[0]}
              </div>
              <span className="text-xs font-bold text-slate-300 mt-2 block">{selectedOpponent.name}</span>
            </div>
          </div>

          <motion.div
            key={battleCountdown}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            className="text-6xl sm:text-8xl font-black text-amber-400 font-mono"
          >
            {battleCountdown === 0 ? 'انطلق!' : battleCountdown}
          </motion.div>

          <p className="text-xs text-slate-400">استعد للإجابة بأسرع وقت لحصد أعلى النقاط!</p>
        </div>
      )}

      {/* ── PLAYING ARENA ── */}
      {battleStatus === 'playing' && currentQ && (
        <div className="flex-1 flex flex-col justify-between space-y-6 max-w-3xl mx-auto w-full">
          {/* Realtime Score Tug-Of-War Bar */}
          <div className="bg-slate-900/90 p-4 rounded-3xl border border-slate-800 space-y-3 shadow-xl">
            <div className="flex justify-between items-center text-xs font-black">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-indigo-500" />
                <span className="text-indigo-300">أنت: {myScore} XP</span>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1 rounded-xl border border-slate-800 font-mono text-amber-400 font-bold">
                <Clock className="w-3.5 h-3.5" />
                <span>{battleTimer} ثوانٍ</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-rose-300">{selectedOpponent.name}: {opponentScore} XP</span>
                <span className="w-3 h-3 rounded-full bg-rose-500" />
              </div>
            </div>

            {/* Tug-of-war visual bar */}
            <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
              <div 
                className="bg-indigo-600 transition-all duration-500 h-full"
                style={{ width: `${Math.max(10, Math.min(90, (myScore + 50) / (myScore + opponentScore + 100) * 100))}%` }}
              />
              <div 
                className="bg-rose-600 transition-all duration-500 h-full flex-1"
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="bg-slate-900/90 p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-center text-xs text-slate-400">
              <span className="bg-indigo-500/10 text-indigo-300 font-bold px-3 py-1 rounded-full border border-indigo-500/20">
                السؤال {battleQuestionIdx + 1} من {questions.length}
              </span>
              <span className="text-slate-400 font-bold">{currentQ.points} XP</span>
            </div>

            <h4 className="text-lg sm:text-xl font-black text-white leading-relaxed">
              {currentQ.question}
            </h4>
          </div>

          {/* Answer Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt, idx) => {
              const isSelected = mySelectedAns === idx;
              const hasAnswered = mySelectedAns !== null;
              const isCorrect = idx === currentQ.correctIndex;
              const isOpponentChoice = opponentSelectedAns === idx;

              let btnStyle = "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-indigo-500 hover:bg-slate-850";
              if (hasAnswered) {
                if (isSelected && isCorrect) {
                  btnStyle = "bg-emerald-600/30 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/50";
                } else if (isSelected && !isCorrect) {
                  btnStyle = "bg-rose-600/30 border-rose-500 text-rose-300";
                } else if (isCorrect) {
                  btnStyle = "bg-emerald-600/20 border-emerald-500/60 text-emerald-300";
                }
              }

              return (
                <button
                  key={idx}
                  disabled={hasAnswered}
                  onClick={() => setMySelectedAns(idx)}
                  className={cn(
                    "p-4 rounded-2xl border text-right transition-all font-bold text-xs sm:text-sm flex items-center justify-between gap-3 relative cursor-pointer",
                    btnStyle
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-slate-950 flex items-center justify-center text-slate-400 text-xs font-mono shrink-0">
                      {['أ', 'ب', 'ج', 'د'][idx]}
                    </span>
                    <span>{opt}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOpponentChoice && (
                      <span className="text-[10px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded border border-rose-500/30 font-bold">
                        اختيار {selectedOpponent.name}
                      </span>
                    )}
                    {hasAnswered && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                    {hasAnswered && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── FINAL RESULT ARENA ── */}
      {battleStatus === 'result' && (
        <div className="flex-1 flex flex-col items-center justify-center space-y-6 text-center max-w-md mx-auto">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center shadow-2xl shadow-amber-500/30">
            <Trophy className="w-12 h-12" />
          </div>

          <div>
            <h3 className="text-3xl font-black text-white">
              {myScore > opponentScore ? '🎉 انتصار رائع ومستحق!' : myScore === opponentScore ? '🤝 تعادل بطولي!' : '💪 محاولة بطولية!'}
            </h3>
            <p className="text-xs text-slate-400 mt-1.5">
              {myScore > opponentScore 
                ? `تفوقك على ${selectedOpponent.name} يعكس إتقانك الرائع للمفاهيم الوزارية!`
                : `المنافسة قوية ومتقاربة، استمروا في حل نماذج الاختبارات معاً!`}
            </p>
          </div>

          {/* Scoreboard Card */}
          <div className="w-full bg-slate-900/90 p-5 rounded-3xl border border-slate-800 space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-slate-800 text-sm font-bold">
              <span className="text-indigo-400">نقاطك النهائية:</span>
              <span className="text-white text-lg font-black font-mono">{myScore} XP</span>
            </div>
            <div className="flex justify-between items-center py-2 text-sm font-bold">
              <span className="text-rose-400">نقاط {selectedOpponent.name}:</span>
              <span className="text-white text-lg font-black font-mono">{opponentScore} XP</span>
            </div>
          </div>

          <div className="flex gap-3 w-full justify-center">
            <button
              onClick={() => onRestartBattle(selectedOpponent, battleSubject)}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black transition-all flex items-center gap-2 shadow-lg shadow-indigo-950/40 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>جولة إعادة ⚔️</span>
            </button>
            <button
              onClick={onBackToLobby}
              className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-2xl text-xs font-bold border border-slate-700 transition-all cursor-pointer"
            >
              العودة للردهة
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};
