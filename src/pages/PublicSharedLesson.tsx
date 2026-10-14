import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Clock, Sparkles, BookOpen, AlertCircle, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { LessonActivityViewer } from '../components/LessonActivityViewer';

export const PublicSharedLesson: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isExpired, setIsExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    fetch(`/api/public/share/resolve/${token}`)
      .then(res => res.json())
      .then(json => {
        if (json.valid) {
          setData(json);
          setRemainingSeconds(json.remainingSeconds || 0);
        } else if (json.expired) {
          setIsExpired(true);
          setData(json);
        } else {
          setError(json.error || 'الرابط غير صالح');
        }
      })
      .catch(err => {
        setError('تعذر تحميل بيانات الدرس المشفر');
      })
      .finally(() => setLoading(false));
  }, [token]);

  // Countdown timer ticker
  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds(prev => {
        if (prev <= 1) {
          setIsExpired(true);
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingSeconds]);

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const inviterCode = data?.inviterCode;
  const registerUrl = `/auth${inviterCode ? `?ref=${inviterCode}` : ''}`;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="w-12 h-12 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin mb-4" />
        <h3 className="text-base font-bold text-slate-300">جارٍ التحقق من الرابط المشفر وفك التشفير...</h3>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-white mb-2">رابط المشاركة غير صالح أو تالف</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">{error}</p>
        <Link
          to="/auth"
          className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all shadow-lg shadow-emerald-600/25"
        >
          الذهاب لصفحة التسجيل الرئيسية
        </Link>
      </div>
    );
  }

  if (isExpired) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
          <Clock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-white mb-2">انتهت صلاحية رابط المعاينة المؤقت ⏳</h2>
        <p className="text-sm text-slate-300 max-w-md mb-6 leading-relaxed">
          انتهت المهلة المحددة لمشاهدة هذا الدرس تجريبياً. يمكنك الآن تسجيل حسابك مجاناً لفتح هذا الدرس وكافة مناهج الجمهورية اليمنية بدون قيود!
        </p>
        <Link
          to={registerUrl}
          className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm shadow-xl shadow-emerald-600/30 transition-all flex items-center gap-2"
        >
          <span>سجل حسابك مجاناً الآن واكسب 500 نقطة 🎁</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const lesson = data?.lesson;
  const course = lesson?.modules?.courses;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
      {/* Top Promotional & Time Restriction Bar */}
      <header className="sticky top-0 z-50 bg-slate-900/95 border-b border-white/10 backdrop-blur-xl px-4 py-3 shadow-xl">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black border border-emerald-500/30">
                <Sparkles className="w-3 h-3" />
                معاينة ترويجية عامة
              </span>
              <span className="text-xs font-bold text-slate-300 hidden md:inline">
                {course?.title || course?.subject || 'المنهج اليمني'} • {lesson?.title}
              </span>
            </div>

            {/* Countdown timer badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-black">
              <Clock className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              <span>الوقت المتبقي للمعاينة: {formatTimer(remainingSeconds)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <span className="text-xs font-bold text-slate-300 hidden lg:inline">
              سجل الآن واحصل على اشتراك سنوي مجاني لـ 5000 رائد!
            </span>
            <Link
              to={registerUrl}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-black shadow-md shadow-emerald-600/30 transition-all flex items-center gap-1.5"
            >
              <span>انضم الآن مجاناً 🚀</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6">
        <LessonActivityViewer
          data={{
            ...(data?.lesson || {}),
            id: data?.lesson?.id,
            lesson_code: data?.lesson?.lesson_code || data?.lesson?.slug || 'shared_lesson',
            lesson_name: data?.lesson?.lesson_name || data?.lesson?.title || 'الدرس المشترك',
            course_slug: data?.course?.slug || data?.course_slug,
            unit_code: data?.unit_code || data?.lesson?.modules?.slug,
            subject_code: data?.course?.subject_code,
            subject_name: data?.course?.subject || data?.course?.title
          }}
        />
      </main>
    </div>
  );
};
