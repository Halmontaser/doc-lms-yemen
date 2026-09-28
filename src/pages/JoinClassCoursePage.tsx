import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  BookOpen, 
  Users, 
  Clock, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight, 
  LogIn, 
  ShieldCheck,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { teacherService, ClassCourse } from '../services/teacherService';

export const JoinClassCoursePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [classDetails, setClassDetails] = useState<ClassCourse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchingClass, setFetchingClass] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadPreview() {
      if (!code) return;
      setFetchingClass(true);
      try {
        const preview = await teacherService.getClassCourseByCode(code);
        if (preview) {
          setClassDetails(preview);
        }
      } catch (err) {
        console.warn('Class preview fetch error:', err);
      } finally {
        setFetchingClass(false);
      }
    }
    loadPreview();
  }, [code]);

  const handleJoinClass = async () => {
    if (!code) return;
    if (!user) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await teacherService.enrollStudentByCode(code, user.id, profile?.full_name || 'طالب');
      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          navigate('/courses-v2');
        }, 2000);
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء الانضمام.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 relative overflow-hidden" dir="rtl">
      {/* Background Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative z-10 text-center space-y-6"
      >
        <div className="w-16 h-16 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mx-auto shadow-lg">
          <BookOpen className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full uppercase tracking-wider">
            دعوة انضمام لفصل دراسي 🇾🇪
          </span>
          <h1 className="text-xl md:text-2xl font-black text-white mt-3">
            {classDetails?.title || 'الانضمام إلى فصل المقرر'}
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-mono">كود الفصل: {code?.toUpperCase()}</p>
        </div>

        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/60 text-right space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span>المادة والصف:</span>
            <span className="font-bold text-white">
              {classDetails ? `${classDetails.subject} • الصف ${classDetails.grade}` : 'المنهج اليمني الرسمي'}
            </span>
          </div>
          {classDetails?.course_title && (
            <div className="flex items-center justify-between text-slate-300">
              <span>المقرر المرتبط:</span>
              <span className="font-bold text-blue-300">{classDetails.course_title}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-slate-300">
            <span>المدة والوصول:</span>
            <span className="font-bold text-amber-300">
              {classDetails?.days_remaining ? `متبقي ${classDetails.days_remaining} يوماً` : 'فصل دراسي كامل'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>المقاعد المتبقية:</span>
            <span className="font-bold text-emerald-400">
              {classDetails ? `${Math.max(0, (classDetails.max_students || 60) - (classDetails.students_count || 0))} مقعد متاح` : 'مقاعد متاحة'}
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-300 space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
            <h3 className="font-black text-sm">تم انضمامك إلى الفصل بنجاح!</h3>
            <p className="text-xs text-slate-300">جاري نقلك إلى المواد الدراسية التفاعلية...</p>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              onClick={handleJoinClass}
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>جاري الانضمام...</span>
              ) : (
                <>
                  <span>تأكيد الانضمام إلى الفصل</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </>
              )}
            </button>

            {!user && (
              <p className="text-[11px] text-slate-400">
                ليس لديك حساب بعد؟ بالضغط أعلاه سيتم نقلك لإنشاء حساب طالب مجاني فوراً.
              </p>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
