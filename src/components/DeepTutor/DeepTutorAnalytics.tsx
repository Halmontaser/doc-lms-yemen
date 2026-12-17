import { useState, useEffect } from 'react';
import { BarChart3, Clock, Play, Pause, RotateCcw, Trophy, AlertTriangle } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { aiClient } from '../../services/aiClient';

interface DeepTutorAnalyticsProps {
  courseData?: CourseLessonContext;
  xp?: number;
}

export function DeepTutorAnalytics({ courseData, xp = 40 }: DeepTutorAnalyticsProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  // Pomodoro Timer State
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);

  // Live BKT Mastery Telemetry
  const [liveAverageMastery, setLiveAverageMastery] = useState<number | null>(null);
  const [skills, setSkills] = useState<Array<{ skill_code: string; p_mastery: number; attempts: number }>>([]);
  const [weakSkills, setWeakSkills] = useState<Array<{ skill_code: string; p_mastery: number }>>([]);

  useEffect(() => {
    let active = true;
    aiClient
      .getMasterySummary(courseData?.subject_code)
      .then((res) => {
        if (!active || !res.ok) return;
        const rows = Array.isArray(res.data?.skills) ? res.data.skills : [];
        if (rows.length > 0) {
          setSkills(rows);
          setWeakSkills(Array.isArray(res.data?.weakSkills) ? res.data.weakSkills : []);
          setLiveAverageMastery(Number(res.data?.averageMastery ?? 0));
        } else {
          setSkills([]);
          setWeakSkills([]);
          setLiveAverageMastery(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [courseData?.subject_code, xp]);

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

  const masteryScore = liveAverageMastery !== null ? liveAverageMastery : Math.min(100, Math.floor((xp / 150) * 100));

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-y-auto border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              مؤشرات الإتقان ومؤقت التركيز
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                {liveAverageMastery !== null ? 'تتبع BKT المباشر' : 'التقدم الموضعي'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              تابع إنجازاتك في درس <span className="text-sky-300 font-semibold">{lessonTitle}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Content */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Mastery Score Gauge */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-5 flex flex-col justify-between items-center text-center space-y-3">
          <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            {liveAverageMastery !== null ? 'متوسط إتقان المهارات المنهجية' : 'تفاعل الجلسة الحالية'}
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
              <span className="text-[9px] text-slate-400">{skills.length > 0 ? `${skills.length} مهارات` : 'مستوى الإتقان'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20">
              {masteryScore >= 80 ? '👑 متمكن ممتاز' : masteryScore >= 50 ? '⭐ متقدم نشط' : '🌱 قيد التطوير'}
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

      {/* Tracked Skills & Weaknesses List */}
      {skills.length > 0 && (
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">تفصيل المهارات المسجلة (BKT)</span>
            {weakSkills.length > 0 && (
              <span className="text-[11px] text-amber-300 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {weakSkills.length} تحتاج مراجعة
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {skills.slice(0, 6).map((s) => {
              const pct = Math.round(Number(s.p_mastery ?? 0) * 100);
              return (
                <div key={s.skill_code} className="flex items-center justify-between bg-slate-950/60 px-3 py-2 rounded-lg border border-slate-800/80">
                  <span className="text-slate-300 truncate max-w-[65%]">{s.skill_code}</span>
                  <span className={`font-bold ${pct >= 70 ? 'text-emerald-400' : 'text-amber-300'}`}>{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
