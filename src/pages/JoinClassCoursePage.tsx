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
  AlertCircle,
  KeyRound,
  Check
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { teacherService, ClassCourse } from '../services/teacherService';

export const JoinClassCoursePage: React.FC = () => {
  const { code: urlCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [inputCode, setInputCode] = useState('');
  const activeCode = (urlCode || inputCode).trim().toUpperCase();

  const [classDetails, setClassDetails] = useState<ClassCourse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchingClass, setFetchingClass] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPersonalStudentCode = activeCode.startsWith('STU-');

  useEffect(() => {
    async function loadPreview() {
      if (!activeCode || activeCode.length < 4) {
        setClassDetails(null);
        return;
      }
      setFetchingClass(true);
      setError(null);
      try {
        const preview = await teacherService.getClassCourseByCode(activeCode);
        if (preview) {
          setClassDetails(preview);
        } else {
          setClassDetails(null);
          if (urlCode || activeCode.length >= 4) {
            setError('لم يتم العثور على فصل أو كود دعوة مطابق. يرجى التحقق من الكود.');
          }
        }
      } catch (err) {
        console.warn('Class preview fetch error:', err);
      } finally {
        setFetchingClass(false);
      }
    }
    loadPreview();
  }, [activeCode, urlCode]);

  const handleJoinClass = async () => {
    if (!activeCode) return;
    if (!classDetails) {
      setError('يرجى التحقق من صحة كود الفصل أو كود الطالب أولاً.');
      return;
    }
    if (!user) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await teacherService.enrollStudentByCode(activeCode, user.id, profile?.full_name || 'طالب');
      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          navigate('/courses-v2');
        }, 2200);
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
          {isPersonalStudentCode ? <KeyRound className="w-8 h-8 text-amber-400" /> : <BookOpen className="w-8 h-8" />}
        </div>

        <div>
          <span className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider border ${
            isPersonalStudentCode
              ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          }`}>
            {isPersonalStudentCode ? '🔑 تفعيل كود طالب مخصص مسبقاً 🇾🇪' : 'دعوة انضمام لفصل دراسي 🇾🇪'}
          </span>
          <h1 className="text-xl md:text-2xl font-black text-white mt-3">
            {classDetails?.title || 'الانضمام إلى الفصل الدراسي'}
          </h1>
          {activeCode ? (
            <p className="text-xs text-slate-400 mt-1 font-mono">
              {isPersonalStudentCode ? 'كود الطالب:' : 'كود الفصل:'} <strong className="text-blue-300">{activeCode}</strong>
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-1">
              أدخل كود الفصل أو كود الطالب الشخصي المستلم من معلمك للانضمام فوراً
            </p>
          )}
        </div>

        {/* Manual Code Input if no URL code */}
        {!urlCode && (
          <div className="text-right space-y-1.5">
            <label className="text-xs font-bold text-slate-300">كود الانضمام أو كود الطالب:</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder="مثال: PHY10-1234 أو STU-948201"
                className="flex-1 px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-xs font-bold text-center uppercase outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {fetchingClass ? (
          <div className="py-6 text-center text-xs text-slate-400 font-bold">جاري جلب بيانات الفصل...</div>
        ) : classDetails ? (
          <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/60 text-right space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span>المادة والصف:</span>
              <span className="font-bold text-white">
                {classDetails.subject} • الصف {classDetails.grade}
              </span>
            </div>
            {classDetails.course_title && (
              <div className="flex items-center justify-between text-slate-300">
                <span>المقرر المرتبط:</span>
                <span className="font-bold text-blue-300">{classDetails.course_title}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                تاريخ البداية:
              </span>
              <span className="font-bold text-white">
                {classDetails.start_date || 'اليوم'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>تاريخ النهاية:</span>
              <span className="font-bold text-slate-300">
                {classDetails.end_date || 'نهاية الفصل'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>حالة الفصل:</span>
              <span className="font-bold text-emerald-400">
                {classDetails.is_active !== false ? '🟢 نشط ومتاح للانضمام' : '⏸️ متوقف مؤقتاً'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>المقاعد المتبقية:</span>
              <span className="font-bold text-amber-300">
                {Math.max(0, (classDetails.max_students || 60) - (classDetails.students_count || 0))} مقعد متاح
              </span>
            </div>
          </div>
        ) : null}

        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-300 space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
            <h3 className="font-black text-sm">تم انضمامك إلى الفصل وتفعيل مقعدك بنجاح!</h3>
            <p className="text-xs text-slate-300">جاري نقلك إلى المواد الدراسية التفاعلية...</p>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              onClick={handleJoinClass}
              disabled={loading || !activeCode || !classDetails || fetchingClass}
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30"
            >
              {loading ? (
                <span>جاري الانضمام وتفعيل المقعد...</span>
              ) : (
                <>
                  <span>{isPersonalStudentCode ? 'تأكيد تفعيل مقعد الطالب والدخول' : 'تأكيد الانضمام إلى الفصل'}</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </>
              )}
            </button>

            {!user && (
              <p className="text-[11px] text-slate-400">
                ليس لديك حساب بعد؟ بالضغط أعلاه سيتم توجيهك لإنشاء حساب طالب مجاني وربطه بكودك فوراً.
              </p>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
