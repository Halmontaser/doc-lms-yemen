import React from 'react';
import { Target, TrendingUp, Award, Zap, BookOpen, CheckCircle2, Sparkles, AlertCircle, Clock, Wifi, WifiOff, HardDrive } from 'lucide-react';
import { motion } from 'motion/react';
import { FeatureGuard } from '../features/core';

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
  todayStudyMinutes?: number;
  dailyGoalMinutes?: number;
  onlineSessionsCount?: number;
  offlineSessionsCount?: number;
  onlineMinutes?: number;
  offlineMinutes?: number;
  courseviewerAssetsCount?: number;
  lastConnectivityMode?: 'online' | 'offline' | 'hybrid';
  weeklySeries?: Array<{ date: string; onlineMinutes: number; offlineMinutes: number }>;
  assetsBreakdown?: {
    totalLessons: number;
    completeLessons: number;
    classroomCount: number;
    pagesCount: number;
    totalBytes: number;
  };
  courseviewerAssets?: Array<{
    course_slug?: string;
    courseSlug?: string;
    unit_code?: string;
    unitCode?: string;
    lesson_code?: string;
    lessonCode?: string;
    title?: string;
    has_classroom?: boolean;
    hasClassroom?: boolean;
    has_pages?: boolean;
    hasPages?: boolean;
    is_complete?: boolean;
    isComplete?: boolean;
  }>;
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
  todayStudyMinutes = 0,
  dailyGoalMinutes = 60,
  onlineSessionsCount = 0,
  offlineSessionsCount = 0,
  onlineMinutes = 0,
  offlineMinutes = 0,
  courseviewerAssetsCount = 0,
  lastConnectivityMode = 'online',
  weeklySeries = [],
  assetsBreakdown,
  courseviewerAssets = [],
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
      <FeatureGuard feature="student-tracking" mode="inline" showDisabledNotice={false}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">وقت المذاكرة اليوم</span>
              <Clock className="w-4 h-4 text-sky-500" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {todayStudyMinutes} <span className="text-xs font-bold text-slate-400">من {dailyGoalMinutes} دقيقة</span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all"
                style={{ width: `${Math.min(100, dailyGoalMinutes > 0 ? Math.round((todayStudyMinutes / dailyGoalMinutes) * 100) : 100)}%` }}
              />
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">توزيع الجلسات (xAPI)</span>
              {lastConnectivityMode === 'offline' ? (
                <WifiOff className="w-4 h-4 text-amber-500" />
              ) : (
                <Wifi className="w-4 h-4 text-emerald-500" />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20">
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">متصل بالإنترنت</div>
                <div className="font-black text-slate-900 dark:text-white mt-0.5">{onlineSessionsCount} جلسات · {onlineMinutes} د</div>
              </div>
              <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20">
                <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300">بدون إنترنت</div>
                <div className="font-black text-slate-900 dark:text-white mt-0.5">{offlineSessionsCount} جلسات · {offlineMinutes} د</div>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">محتوى CourseViewer2 المحفوظ</span>
              <HardDrive className="w-4 h-4 text-cyan-500" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {courseviewerAssetsCount} <span className="text-xs font-bold text-slate-400">درساً جاهزاً أوفلاين</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {assetsBreakdown
                ? `حصة تفاعلية: ${assetsBreakdown.classroomCount} · صفحات مطبوعة: ${assetsBreakdown.pagesCount}`
                : 'تتم مزامنة جلسات الأوفلاين تلقائياً فور عودة الاتصال بالإنترنت.'}
            </p>
          </div>
        </div>

        {(weeklySeries.length > 0 || courseviewerAssets.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {weeklySeries.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200">النشاط الأسبوعي (متصل مقابل أوفلاين)</span>
                  <div className="flex items-center gap-3 text-[10px] font-bold">
                    <span className="text-emerald-500">● متصل</span>
                    <span className="text-amber-500">● أوفلاين</span>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
                  {(() => {
                    const maxDay = Math.max(10, ...weeklySeries.map((d) => d.onlineMinutes + d.offlineMinutes));
                    return weeklySeries.map((day) => {
                      const totalDay = day.onlineMinutes + day.offlineMinutes;
                      const totalPct = Math.min(100, Math.round((totalDay / maxDay) * 100));
                      const offPct = totalDay > 0 ? Math.round((day.offlineMinutes / totalDay) * totalPct) : 0;
                      const onPct = Math.max(0, totalPct - offPct);
                      return (
                        <div key={day.date} className="flex flex-col items-center gap-1 h-full justify-end" title={`${day.date}: ${day.onlineMinutes} د متصل / ${day.offlineMinutes} د أوفلاين`}>
                          <div className="w-full max-w-[20px] flex flex-col justify-end h-14 bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden">
                            {day.offlineMinutes > 0 && (
                              <div className="w-full bg-amber-500" style={{ height: `${Math.max(4, offPct)}%` }} />
                            )}
                            {day.onlineMinutes > 0 && (
                              <div className="w-full bg-emerald-500" style={{ height: `${Math.max(4, onPct)}%` }} />
                            )}
                          </div>
                          <span className="text-[9px] font-mono text-slate-400">{day.date.slice(5)}</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {courseviewerAssets.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200">الدروس والأصول المحفوظة أوفلاين (CourseViewer2)</span>
                  <span className="text-[10px] font-bold text-cyan-500">{courseviewerAssets.length} عناصر</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {courseviewerAssets.slice(0, 8).map((a, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <HardDrive className="w-3 h-3 text-cyan-500" />
                      <span>{a.title || `${a.course_slug || a.courseSlug || ''} ${a.lesson_code || a.lessonCode || ''}`}</span>
                      {(a.has_classroom ?? a.hasClassroom) && <span className="text-emerald-500">• حصة</span>}
                      {(a.has_pages ?? a.hasPages) && <span className="text-sky-500">• كتاب</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </FeatureGuard>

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
