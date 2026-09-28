import React from 'react';
import { 
  Users, 
  BookOpen, 
  Video, 
  Star, 
  Sparkles, 
  Plus, 
  ArrowRight, 
  TrendingUp, 
  Share2, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  ShieldCheck, 
  ExternalLink,
  ChevronLeft,
  FileText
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
      title: 'الاختبارات المنشورة',
      value: quizzes.length,
      subtext: `${totalQuizAttempts} محاولة حل مكتملة`,
      icon: BookOpen,
      color: 'from-purple-600 to-violet-600',
      action: () => onTabChange('quiz-studio')
    },
    {
      title: 'الفصول والحصص',
      value: sessions.length,
      subtext: 'حصص تفاعلية مجدولة',
      icon: Video,
      color: 'from-emerald-600 to-teal-600',
      action: () => onTabChange('classes')
    },
    {
      title: 'التقييم العام',
      value: `${profile.rating || 5.0} ⭐`,
      subtext: `${profile.reviews_count || 0} تقييماً معتمداً`,
      icon: Star,
      color: 'from-amber-500 to-orange-500',
      action: () => onTabChange('public-profile')
    }
  ];

  return (
    <div className="space-y-6" dir="rtl">
      {/* Teacher Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-6 md:p-8 text-white border border-blue-500/20 shadow-2xl">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="relative">
              <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-400 p-0.5 shadow-xl flex items-center justify-center text-2xl md:text-3xl font-black text-white">
                {profile.full_name?.charAt(0) || 'أ'}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-slate-950 p-1 rounded-lg shadow-md" title="معلم معتمد في المنصة">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl md:text-2xl font-black">{profile.full_name || 'أستاذ المادة'}</h1>
                <span className="bg-blue-500/20 text-blue-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-blue-400/30 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-blue-300" />
                  معلم معتمد 🇾🇪
                </span>
                <span className="bg-purple-500/20 text-purple-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-purple-400/30 flex items-center gap-1">
                  🎓 {profile.stage_tier === 'middle' ? 'المرحلة الإعدادية (7 - 9)' : profile.stage_tier === 'primary' ? 'المرحلة الابتدائية (1 - 6)' : 'المرحلة الثانوية (10 - 12)'}
                </span>
                {profile.school_name && (
                  <a
                    href={`/school/${profile.school_slug || 'al-rowad'}`}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-emerald-500/20 text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1 hover:bg-emerald-500/30 transition-all cursor-pointer shadow-sm"
                    title="زيارة صفحة المدرسة الرسمية المعتمدة"
                  >
                    <span>🏛️ كادر تدريس معتمد لدى: {profile.school_name}</span>
                  </a>
                )}
              </div>

              <p className="text-slate-300 text-xs md:text-sm mt-1 max-w-xl">
                تخصص: <span className="font-bold text-white">{profile.specialization}</span> • {profile.school_name || 'مدارس الجمهورية اليمنية'} • {profile.governorate ? `محافظة ${profile.governorate}` : ''}
              </p>
            </div>
          </div>

          {/* Quick Primary Actions */}
          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
            <button
              onClick={onOpenCreateQuiz}
              className="flex-1 md:flex-none px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إنشاء اختبار مؤتمت
            </button>
            <button
              onClick={onOpenCreatePlan}
              className="flex-1 md:flex-none px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              تحضير درس
            </button>
            <button
              onClick={onOpenCreateSession}
              className="flex-1 md:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              حصة تفاعلية
            </button>
            <button
              onClick={() => onTabChange('public-profile')}
              className="px-3 py-2.5 bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-white/10"
              title="معاينة الملف التعريفي العام"
            >
              <ExternalLink className="w-4 h-4" />
              الملف العام
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              onClick={s.action}
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 p-5 rounded-2xl transition-all cursor-pointer group shadow-sm hover:shadow-md"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-400 group-hover:text-slate-300">{s.title}</span>
                <div className={`p-2.5 rounded-xl bg-gradient-to-tr ${s.color} text-white shadow-md`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-white">{s.value}</div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                <span>{s.subtext}</span>
                <ChevronLeft className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 group-hover:-translate-x-1 transition-transform" />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Two Column Layout: Active Live Sessions & Recent Quizzes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active / Scheduled Sessions */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                  <Video className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-white text-sm">الحصص والغرف الصفية التفاعلية</h3>
              </div>
              <button
                onClick={() => onTabChange('classes')}
                className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
              >
                عرض كل الحصص
              </button>
            </div>

            {sessions.length > 0 ? (
              <div className="space-y-3">
                {sessions.slice(0, 4).map(sess => (
                  <div
                    key={sess.id}
                    className="p-4 bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-2xl flex items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sess.is_private ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        {sess.is_private ? <ShieldCheck className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-xs md:text-sm">{sess.title}</h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sess.is_private ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'}`}>
                            {sess.is_private ? 'خاصة' : 'عامة'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {sess.subject} • الصف {sess.grade} • {sess.participant_count || 0} مسجل
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onTabChange('classes')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      إدارة ودعوة
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs space-y-2">
                <Video className="w-8 h-8 text-slate-600 mx-auto" />
                <p>لم تقم بجدولة حصص تفاعلية حتى الآن.</p>
                <button
                  onClick={onOpenCreateSession}
                  className="px-3.5 py-1.5 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 rounded-xl text-xs font-bold transition-all border border-emerald-500/30 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>بدء حصة جديدة</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Published Quizzes */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-white text-sm">الاختبارات المؤتمتة المنشورة</h3>
              </div>
              <button
                onClick={() => onTabChange('quiz-studio')}
                className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
              >
                استوديو الاختبارات
              </button>
            </div>

            {quizzes.length > 0 ? (
              <div className="space-y-3">
                {quizzes.slice(0, 4).map(quiz => (
                  <div
                    key={quiz.id}
                    className="p-4 bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-2xl flex items-center justify-between gap-4 transition-all"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-white text-xs md:text-sm">{quiz.title}</h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                          {quiz.questions?.length || 0} أسئلة
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {quiz.subject} • متوسط الدرجات: {quiz.average_score || 85}% • {quiz.attempts_count || 0} إنجاز
                      </p>
                    </div>

                    <button
                      onClick={() => onTabChange('quiz-studio')}
                      className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      مشاركة الرابط
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs space-y-2">
                <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                <p>لا توجد اختبارات مضافة حالياً.</p>
                <button
                  onClick={onOpenCreateQuiz}
                  className="px-3.5 py-1.5 bg-purple-600/20 text-purple-300 hover:bg-purple-600/30 rounded-xl text-xs font-bold transition-all border border-purple-500/30 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إنشاء أول اختبار</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
