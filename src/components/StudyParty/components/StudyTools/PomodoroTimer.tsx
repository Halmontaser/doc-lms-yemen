import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useSubscription } from '../../../../hooks/useSubscription';

export const PomodoroTimer: React.FC = () => {
  const { awardPoints } = useSubscription();
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'focus' | 'break'>('focus');
  const [pointsAwardedThisSession, setPointsAwardedThisSession] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        if (timerSeconds > 0) {
          setTimerSeconds(timerSeconds - 1);
        } else if (timerSeconds === 0) {
          if (timerMinutes > 0) {
            setTimerMinutes(timerMinutes - 1);
            setTimerSeconds(59);
          } else {
            // Timer finished
            setIsTimerRunning(false);
            if (timerMode === 'focus') {
              confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
              if (!pointsAwardedThisSession) {
                setPointsAwardedThisSession(true);
                awardPoints(25, 'study_party', 'إتمام جلسة بومودورو 25 دقيقة جماعية');
              }
              setTimerMode('break');
              setTimerMinutes(5);
            } else {
              setTimerMode('focus');
              setTimerMinutes(25);
            }
          }
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds, timerMinutes, timerMode, pointsAwardedThisSession, awardPoints]);

  return (
    <div className="flex-1 flex flex-col justify-center items-center gap-4 p-4 text-center">
      <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">
        {timerMode === 'focus' ? '🎯 وضع التركيز العميق (بومودورو)' : '☕ وقت الاستراحة'}
      </span>
      <div className="text-5xl font-black font-mono tracking-widest text-white">
        {String(timerMinutes).padStart(2, '0')}:{String(timerSeconds).padStart(2, '0')}
      </div>

      <div className="flex gap-2">
        <button 
          onClick={() => setIsTimerRunning(!isTimerRunning)}
          className="p-3 bg-indigo-600 hover:bg-indigo-500 rounded-2xl transition-all shadow-md"
          title={isTimerRunning ? 'إيقاف مؤقت' : 'بدء'}
        >
          {isTimerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
        </button>
        <button 
          onClick={() => { setIsTimerRunning(false); setTimerMinutes(25); setTimerSeconds(0); }}
          className="p-3 bg-slate-700 hover:bg-slate-600 rounded-2xl transition-all"
          title="إعادة ضبط"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-xs text-indigo-300 text-right w-full">
        💡 <strong>نظام الحوافز:</strong> عند إنهاء جلسة الـ 25 دقيقة يضاف إلى حسابك تلقائياً <strong>+25 نقطة إنجاز 💎</strong>.
      </div>
    </div>
  );
};
