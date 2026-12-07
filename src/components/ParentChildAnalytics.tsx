import React from 'react';
import { Target, TrendingUp, Award, Zap, BookOpen, CheckCircle2, Sparkles, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

export interface SubjectMasteryItem {
  subject: string;
  percent: number;
  color?: string;
}

export interface ParentChildAnalyticsProps {
  studentId: string;
  studentName?: string;
  avgScore?: number;
  streak?: number;
  totalCompleted?: number;
  todayLessonsCompleted?: number;
  dailyGoalLessons?: number;
  subjectMastery?: SubjectMasteryItem[];
}

export const ParentChildAnalytics: React.FC<ParentChildAnalyticsProps> = ({
  studentId,
  studentName,
  avgScore = 0,
  streak = 0,
  totalCompleted = 0,
  todayLessonsCompleted = 0,
  dailyGoalLessons = 2,
  subjectMastery = []
}) => {
  const goalProgressPercent = dailyGoalLessons > 0 
    ? Math.min(100, Math.round((todayLessonsCompleted / dailyGoalLessons) * 100))
    : 100;

  const getScoreBadge = (score: number) => {
    if (score === 0 && totalCompleted === 0) return { label: 'لم يبدأ بعد ⏳', color: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700' };
    if (score >= 90) return { label: 'ممتاز 🌟', color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20' };
    if (score >= 75) return { label: 'جيد جداً 👍', color: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20' };
    if (score >= 60) return { label: 'مستوى جيد 📚', color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20' };
    return { label: 'يحتاج تعزيز 🎯', color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20' };
  };

  const scoreBadge = getScoreBadge(avgScore);

  const stats = [
    {
      title: 'معدل درجات الاختبارات',
      value: `${avgScore}%`,
      subtitle: scoreBadge.label,
      subtitleColor: scoreBadge.color,
      icon: Target,
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-500/10',
      border: 'border-indigo-100 dark:border-indigo-500/20'
    },
    {
      title: 'أيام الالتزام والمذاكرة',
      value: `${streak} أيام`,
      subtitle: streak >= 3 ? 'مواظبة ممتازة 🔥' : 'بداية التزام 👍',
      subtitleColor: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20',
      icon: Zap,
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-50 dark:bg-amber-500/10',
      border: 'border-amber-100 dark:border-amber-500/20'
    },
    {
      title: 'الدروس والأنشطة المكتملة',
      value: `${totalCompleted}`,
      subtitle: 'دروس وتجارب معملية ✅',
      subtitleColor: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20',
      icon: Award,
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-500/10',
      border: 'border-emerald-100 dark:border-emerald-500/20'
    },
    {
      title: 'إنجاز هدف اليوم',
      value: `${todayLessonsCompleted} من ${dailyGoalLessons}`,
      subtitle: goalProgressPercent >= 100 ? 'اكتمل الهدف اليومي 🎯' : `متبقي ${Math.max(0, dailyGoalLessons - todayLessonsCompleted)} دروس`,
      subtitleColor: goalProgressPercent >= 100 
        ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/20'
        : 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      icon: TrendingUp,
      color: 'text-teal-600 dark:text-teal-400',
      bg: 'bg-teal-50 dark:bg-teal-500/10',
      border: 'border-teal-100 dark:border-teal-500/20'
    },
  ];

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            key={i}
            className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">{s.title}</span>
              <div className={`p-2.5 rounded-xl ${s.bg} ${s.color} shrink-0`}>
                <s.icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">{s.value}</div>
              <div className="mt-2.5">
                <span className={`inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-lg border ${s.subtitleColor}`}>
                  {s.subtitle}
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Subject Mastery & Smart Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject Mastery Breakdown (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>معدل التمكن الأكاديمي حسب المادة</span>
            </h4>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              محسوب من الأنشطة واختبارات الأتمتة
            </span>
          </div>

          <div className="space-y-4 pt-1">
            {subjectMastery.length === 0 ? (
              <div className="py-8 text-center space-y-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 p-4">
                <AlertCircle className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  لا توجد مقررات مسجلة أو دروس مكتملة بعد
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  ستظهر نسب الإنجاز الحقيقية لكل مادة فور بدء الطالب في فتح الدروس وحل الاختبارات.
                </p>
              </div>
            ) : (
              subjectMastery.map((item, i) => {
                const badge = getScoreBadge(item.percent);
                return (
                  <div key={i} className="space-y-1.5 group">
                    <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                      <span className="text-slate-800 dark:text-slate-200">{item.subject}</span>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${badge.color}`}>
                          {badge.label}
                        </span>
                        <span className="font-mono text-slate-900 dark:text-white">{item.percent}%</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${item.percent}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className={`h-full rounded-full ${
                          item.percent >= 85 
                            ? 'bg-emerald-500' 
                            : item.percent >= 70 
                              ? 'bg-sky-500'
                              : 'bg-amber-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Smart AI Advisory Card (1 col) */}
        <div className="bg-indigo-50 dark:bg-slate-900 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-500/20 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>توجيه الموجه الأكاديمي الذكي</span>
            </div>
            
            <h5 className="text-base font-black text-slate-900 dark:text-white leading-snug">
              {totalCompleted === 0
                ? `حساب ${studentName ? `(${studentName})` : 'الطالب'} جاهز للانطلاق!`
                : avgScore >= 85 
                  ? `مستوى متميز وإتقان واعد لابنكم ${studentName ? `(${studentName})` : ''}!`
                  : `فرصة رائعة لتعزيز استيعاب الابن ${studentName ? `(${studentName})` : ''}`}
            </h5>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {totalCompleted === 0
                ? 'لم يسجل الطالب نشاطاً مكتملًا حتى الآن. يمكنه تسجيل الدخول برقمه المكون من 6 أرقام وبدء أول درس لبناء سلسلة الالتزام اليومية.'
                : avgScore >= 85
                  ? 'يظهر الطالب استيعاباً عالياً لمفاهيم المناهج واختبارات الأتمتة الوزارية. ننصح بمكافأته بنقاط التحفيز وإرسال تقرير إنجاز مشجع عبر الواتساب.'
                  : streak >= 3
                    ? 'الالتزام اليومي ممتاز وثابت! ركزوا معه على مراجعة الأسئلة التي تحتاج تعزيزاً قبل خوض الاختبارات القادمة.'
                    : 'ننصح بتشجيع الابن على إكمال الهدف اليومي (درسين يومياً) لبناء عادة المذاكرة المنتظمة والتفوق في الامتحانات.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-indigo-100 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>نصيحة أسرية مقترحة:</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              خصص 5 دقائق يومياً لمناقشة ما تعلمه ابنك في معمل المحاكاة وسؤاله عن تجربته التعليمية لتعزيز ثقته.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
