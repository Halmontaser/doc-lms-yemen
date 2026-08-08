import { useState, useEffect } from 'react';
import { BarChart3, Clock, Play, Pause, RotateCcw, Trophy } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';

interface DeepTutorAnalyticsProps {
  courseData?: CourseLessonContext;
  xp?: number;
}

export function DeepTutorAnalytics({ courseData, xp = 40 }: DeepTutorAnalyticsProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  // Pomodoro Timer State
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isActive && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft(prev => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, secondsLeft]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleResetTimer = () => {
    setIsActive(false);
    setSecondsLeft(25 * 60);
  };

  const masteryScore = Math.min(100, Math.floor((xp / 150) * 100));

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/20">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              مؤشرات الإتقان ومؤقت التركيز
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                Pomodoro & Analytics
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              تابع إنجازاتك في درس <span className="text-sky-300 font-semibold">{lessonTitle}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Content */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 min-h-0">
        {/* Mastery Score Gauge */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-5 flex flex-col justify-between items-center text-center space-y-3">
          <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            نسبة إتقان الدرس التراكمية
          </h4>

          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-800"
                strokeWidth="3"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-sky-400 transition-all duration-1000 ease-out"
                strokeDasharray={`${masteryScore}, 100`}
                strokeWidth="3"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-extrabold text-white">{masteryScore}%</span>
              <span className="text-[9px] text-slate-400">مستوى الإتقان</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20">
              {masteryScore >= 80 ? '👑 متمكن ممتاز' : masteryScore >= 50 ? '⭐ متقدم نشط' : '🌱 مستكشف مبتدئ'}
            </span>
          </div>
        </div>

        {/* Pomodoro Focus Timer */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-5 flex flex-col justify-between items-center text-center space-y-3">
          <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-400" />
            مؤقت جلسة التركيز (Pomodoro)
          </h4>

          <div className="text-3xl font-extrabold font-mono text-white tracking-widest bg-slate-950 px-6 py-3 rounded-2xl border border-slate-800 shadow-inner">
            {formatTime(secondsLeft)}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsActive(!isActive)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 text-white ${
                isActive ? 'bg-amber-600 hover:bg-amber-500' : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isActive ? 'إيقاف مؤقت' : 'بدء التركيز'}</span>
            </button>
            <button
              onClick={handleResetTimer}
              className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition-colors"
              title="إعادة ضبط"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
