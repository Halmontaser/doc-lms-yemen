import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Gem, 
  Flame, 
  Coffee, 
  Sparkles, 
  CheckCircle2, 
  Volume2, 
  VolumeX 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useSubscription } from '../../../../hooks/useSubscription';
import { cn } from '../../../../lib/utils';
import { getDailyPomodoroCount, incrementDailyPomodoroCount } from '../../hooks/useStudyPartyData';

export const PomodoroTimer: React.FC = () => {
  const { awardPoints } = useSubscription();

  // Mode: 'focus' (25m), 'short_break' (5m), 'long_focus' (50m)
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'focus' | 'break' | 'deep'>('focus');
  const [completedSessions, setCompletedSessions] = useState<number>(() => getDailyPomodoroCount());
  const [audioTick, setAudioTick] = useState(false);
  const [lastReward, setLastReward] = useState<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const endTimeRef = useRef<number | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const awardPointsRef = useRef(awardPoints);

  useEffect(() => {
    awardPointsRef.current = awardPoints;
  }, [awardPoints]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Reuse single AudioContext for soft mechanical tick & finish chime
  const playChime = (freq = 880) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioContextClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch (_) {}
  };

  const setPreset = (mode: 'focus' | 'break' | 'deep') => {
    setIsRunning(false);
    endTimeRef.current = null;
    setTimerMode(mode);
    let seconds = 25 * 60;
    if (mode === 'break') seconds = 5 * 60;
    if (mode === 'deep') seconds = 50 * 60;
    setTotalSeconds(seconds);
    setRemainingSeconds(seconds);
  };

  useEffect(() => {
    if (!isRunning) {
      endTimeRef.current = null;
      return;
    }

    endTimeRef.current = Date.now() + remainingSeconds * 1000;

    const interval = setInterval(() => {
      if (!endTimeRef.current) return;
      const nextRemaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));

      if (nextRemaining <= 0) {
        clearInterval(interval);
        endTimeRef.current = null;
        setIsRunning(false);
        setRemainingSeconds(0);
        playChime(1100);
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 }
        });

        if (timerMode === 'focus' || timerMode === 'deep') {
          const reward = timerMode === 'deep' ? 50 : 25;
          awardPointsRef.current(
            reward,
            'study_party',
            `إتمام جلسة بومودورو ${timerMode === 'deep' ? '50' : '25'} دقيقة`
          );
          setLastReward(reward);
          setCompletedSessions(incrementDailyPomodoroCount());
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => setLastReward(null), 5000);
        }
        return;
      }

      setRemainingSeconds(prev => {
        if (audioTick && nextRemaining !== prev && nextRemaining % 2 === 0) {
          playChime(440);
        }
        return nextRemaining;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, audioTick, timerMode]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const progressPercent = totalSeconds > 0 ? (1 - remainingSeconds / totalSeconds) : 0;

  // SVG Circular dial constants
  const size = 150;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressPercent * circumference;

  return (
    <div className="flex-1 flex flex-col justify-between items-center p-3.5 bg-slate-900/90 rounded-2xl border border-slate-800 text-center min-h-0 relative overflow-hidden">
      {/* Mode Switcher Buttons */}
      <div className="grid grid-cols-3 gap-1 w-full bg-slate-950 p-1 rounded-xl text-[11px] font-bold">
        <button
          onClick={() => setPreset('focus')}
          className={cn(
            "py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer",
            timerMode === 'focus'
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Flame className="w-3 h-3 text-amber-400" />
          <span>25د تركيز</span>
        </button>

        <button
          onClick={() => setPreset('break')}
          className={cn(
            "py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer",
            timerMode === 'break'
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Coffee className="w-3 h-3 text-emerald-300" />
          <span>5د راحة</span>
        </button>

        <button
          onClick={() => setPreset('deep')}
          className={cn(
            "py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer",
            timerMode === 'deep'
              ? "bg-purple-600 text-white shadow-sm"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Sparkles className="w-3 h-3 text-purple-300" />
          <span>50د مكثف</span>
        </button>
      </div>

      {/* Circular Progress Dial */}
      <div className="relative my-2 flex items-center justify-center">
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className="stroke-slate-800"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className={cn(
              "transition-all duration-500 ease-linear",
              timerMode === 'break' 
                ? "stroke-emerald-500" 
                : timerMode === 'deep' 
                  ? "stroke-purple-500" 
                  : "stroke-indigo-500"
            )}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>

        {/* Time Text Inside Dial */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-black font-mono tracking-widest text-white drop-shadow-md">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </span>
          <span className="text-[10px] font-bold text-slate-400 mt-0.5">
            {timerMode === 'break' ? 'استراحة وتجديد طاقة' : 'تركيز ومذاكرة'}
          </span>
        </div>
      </div>

      {/* Control Buttons & Options */}
      <div className="flex items-center gap-2 w-full justify-center">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className={cn(
            "px-6 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 shadow-lg cursor-pointer",
            isRunning
              ? "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-950/40"
              : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950/40"
          )}
        >
          {isRunning ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{isRunning ? 'إيقاف مؤقت' : 'بدء الجلسة'}</span>
        </button>

        <button
          onClick={() => setPreset(timerMode)}
          className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer"
          title="إعادة ضبط"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={() => setAudioTick(!audioTick)}
          className={cn(
            "p-2.5 rounded-xl border transition-all cursor-pointer",
            audioTick
              ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
              : "bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700"
          )}
          title={audioTick ? "صوت التكتكة مفعّل" : "تفعيل صوت التكتكة الهادئ"}
        >
          {audioTick ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Reward Status Banner */}
      <div className="w-full mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
        <span className="flex items-center gap-1 font-bold text-emerald-400">
          <Gem className="w-3 h-3 text-emerald-400" />
          <span>مكافأة الجلسة: +{timerMode === 'deep' ? '50' : '25'} نقطة</span>
        </span>

        <span className="text-slate-400 font-medium">
          الجلسات المنجزة: <strong className="text-white font-mono">{completedSessions}</strong> 🎯
        </span>
      </div>

      {/* Floating Gem Reward Notification */}
      <AnimatePresence>
        {lastReward !== null && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.9 }}
            className="absolute top-3 inset-x-3 bg-emerald-600 text-white p-2.5 rounded-xl shadow-xl flex items-center justify-between z-20 text-xs font-bold"
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>مبارك! تم إضافة +{lastReward} نقطة إنجاز 💎</span>
            </div>
            <CheckCircle2 className="w-4 h-4 text-white" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
