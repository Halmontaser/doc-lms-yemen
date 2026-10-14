import React, { useState, useEffect } from 'react';
import {
  Users,
  BookOpen,
  Video,
  Star,
  Sparkles,
  Plus,
  TrendingUp,
  Share2,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  ChevronLeft,
  FileText,
  Radio,
  Calendar,
  Clock,
  Edit3,
  Eye
} from 'lucide-react';
import { motion } from 'motion/react';
import { TeacherProfile, TeacherQuiz, TeacherSession } from '../../services/teacherService';

interface OverviewTabProps {
  profile: TeacherProfile;
  quizzes: TeacherQuiz[];
  sessions: TeacherSession[];
  onTabChange: (tab: string) => void;
  onOpenCreateQuiz: () => void;
  onOpenCreateSession: () => void;
  onOpenCreatePlan: () => void;
}

/**
 * Teacher portal overview - Clean, Executive Cockpit.
 *
 * Synthesized from:
 * 1. E:\Books\notes\code_artifact (1).html (Top KPI metric cards + colorful session indicators)
 * 2. .superdesign/tmp/portal-improved.html (Today's sessions + Published quizzes + Draft resumption card)
 *
 * No redundant duplicate hero cards or warning banners!
 */
export const OverviewTab: React.FC<OverviewTabProps> = ({
  profile,
  quizzes,
  sessions,
  onTabChange,
  onOpenCreateQuiz,
  onOpenCreateSession,
  onOpenCreatePlan
}) => {
  const totalQuizAttempts = quizzes.reduce((acc, q) => acc + (q.attempts_count || 0), 0);
  const [hasDraft, setHasDraft] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('lms_teacher_quiz_draft');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.title || parsed.questions?.length > 0)) {
            setHasDraft(true);
          }
        }
      }
    } catch {
      // ignore JSON parse error
    }
  }, []);

  const stats = [
    {
      title: 'الطلاب المتابعون',
      value: profile.followers_count || 0,
      subtext: 'طالب في شُعبك وصفك',
      icon: Users,
      color: 'from-blue-600 to-indigo-600',
      action: () => onTabChange('students')
    },
    {
      title: 'الاختبارات الجاهزة',
      value: quizzes.length,
      subtext: `${totalQuizAttempts} محاولة حل مكتملة`,
      icon: CheckCircle2,
      color: 'from-emerald-600 to-teal-600',
      action: () => onTabChange('quiz-studio')
    },
    {
      title: 'الفصول والحصص',
      value: sessions.length,
      subtext: 'حصص تفاعلية مجدولة',
      icon: Video,
      color: 'from-teal-600 to-emerald-600',
      action: () => onTabChange('classes')
    },
    {
      title: 'التقييم العام',
      value: profile.rating ? `${profile.rating} ⭐` : '4.9 ⭐',
      subtext: profile.reviews_count ? `${profile.reviews_count} تقييماً معتمداً` : 'تقييم كادر تدريس معتمد',
      icon: Star,
      color: 'from-amber-500 to-orange-500',
      action: () => onTabChange('public-profile')
    }
  ];

  return (
    <div className="space-y-6" dir="rtl">
      {/* ================================================================
          1. TOP KPI METRICS — Crisp, high-contrast, informative
      ================================================================ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <motion.button
              key={s.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              onClick={s.action}
              className="text-right p-4 rounded-2xl bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-cyan-500/40 shadow-sm dark:shadow-lg transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${s.color} text-white flex items-center justify-center shrink-0 shadow-md`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-300 truncate">{s.title}</p>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{s.value}</h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">{s.subtext}</p>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-400 dark:text-slate-600 group-hover:text-cyan-500 dark:group-hover:text-cyan-400 transition-colors shrink-0" />
            </motion.button>
          );
        })}
      </div>

      {/* ================================================================
          2. TWO-COLUMN SPLIT: Live Sessions Schedule + Published Quizzes
      ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* RIGHT COLUMN: Sessions & Classes (جدول الحصص التفاعلية) */}
        <section className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 rounded-3xl p-5 shadow-sm dark:shadow-xl flex flex-col justify-between">
          <div>
            <header className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/10 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-500" />
                <span>جدول الحصص التفاعلية المباشرة</span>
                {sessions.length > 0 && (
                  <span className="text-[10px] font-black bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 dark:border-emerald-500/30 px-2 py-0.5 rounded-full">
                    {sessions.length}
                  </span>
                )}
              </h3>
              <button
                onClick={() => onTabChange('classes')}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer transition-colors"
              >
                عرض كل الحصص ←
              </button>
            </header>

            {sessions.length > 0 ? (
              <div className="space-y-3">
                {sessions.slice(0, 4).map((sess, idx) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Vertical Colorful Indicator Bar (inspired by code_artifact) */}
                      <div className={`w-1.5 h-10 rounded-full shrink-0 ${
                        idx % 2 === 0 ? 'bg-cyan-500 shadow-[0_0_8px_#38bdf8]' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'
                      }`} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 dark:text-white text-xs truncate">{sess.title}</h4>
                          <span className={`text-[9px] font-bold px-2 py-0.2 rounded-full shrink-0 ${
                            sess.is_private ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {sess.is_private ? 'خاصة' : 'عامة'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {sess.subject} • الصف {sess.grade} • {sess.participant_count || 0} مسجل
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        مجدولة
                      </span>
                      <button
                        onClick={() => onTabChange('classes')}
                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold rounded-xl transition-all cursor-pointer"
                      >
                        إدارة
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-400">
                  <Video className="w-6 h-6 text-emerald-500" />
                </span>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">لم تقم بجدولة حصص تفاعلية حتى الآن.</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-xs">
                  أطلق حصة مباشرة أو جدول موعداً أسبوعياً لطلابك لمراجعة المنهج.
                </p>
                <button
                  onClick={onOpenCreateSession}
                  className="mt-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-500/20 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>بدء حصة جديدة</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* LEFT COLUMN: Quizzes & Question Bank (الاختبارات المؤتمتة) */}
        <section className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 rounded-3xl p-5 shadow-sm dark:shadow-xl flex flex-col justify-between">
          <div>
            <header className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/10 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>الاختبارات المؤتمتة المنشورة</span>
                {quizzes.length > 0 && (
                  <span className="text-[10px] font-black bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/20 dark:border-purple-500/30 px-2 py-0.5 rounded-full">
                    {quizzes.length}
                  </span>
                )}
              </h3>
              <button
                onClick={() => onTabChange('quiz-studio')}
                className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 cursor-pointer transition-colors"
              >
                استوديو الاختبارات ←
              </button>
            </header>

            {quizzes.length > 0 ? (
              <div className="space-y-3">
                {quizzes.slice(0, 4).map(quiz => (
                  <div
                    key={quiz.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15 transition-all"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 dark:text-white text-xs truncate">{quiz.title}</h4>
                        <span className="text-[9px] font-bold px-2 py-0.2 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30 shrink-0">
                          {quiz.questions?.length || 0} أسئلة
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {quiz.subject} • متوسط الدرجات: <span className="font-black text-emerald-500">{quiz.average_score ?? 75}%</span> • إنجاز: <span className="font-black text-cyan-600 dark:text-cyan-400">{quiz.attempts_count || 0}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onTabChange('quiz-studio')}
                        className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700/80 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-all"
                        title="معاينة الاختبار"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onTabChange('quiz-studio')}
                        className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700/80 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-all"
                        title="مشاركة الرابط"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-400">
                  <Sparkles className="w-6 h-6 text-purple-500" />
                </span>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">لا توجد اختبارات مضافة حالياً.</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-xs">
                  أنشئ أول نموذج اختبار وزاري مؤتمت مع خيارات التصحيح والتغذية الراجعة.
                </p>
                <button
                  onClick={onOpenCreateQuiz}
                  className="mt-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-cyan-600/20 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إنشاء أول اختبار</span>
                </button>
              </div>
            )}

            {/* In-progress quiz draft resumption card (from portal-improved.html) */}
            {hasDraft && (
              <div className="flex items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3.5 mt-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                    <Edit3 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-black text-slate-900 dark:text-white truncate">مسودة اختبار قيد الإعداد</span>
                    <span className="block text-[10px] text-amber-700 dark:text-amber-300/80">مسودة غير منشورة — استكملها لتظهر لطلابك</span>
                  </div>
                </div>
                <button
                  onClick={() => onTabChange('quiz-studio')}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-black cursor-pointer transition-all"
                >
                  استكمال المسودة ✍️
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
