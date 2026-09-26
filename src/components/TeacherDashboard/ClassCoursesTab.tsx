import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Plus, 
  Users, 
  Calendar, 
  Clock, 
  Share2, 
  Video, 
  Copy, 
  Check, 
  Sparkles, 
  Lock, 
  Globe, 
  Trash2, 
  X, 
  CheckCircle2, 
  Radio, 
  Send,
  Play,
  QrCode,
  Printer,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ClassCourse, ClassSession, teacherService } from '../../services/teacherService';
import { useNavigate } from 'react-router-dom';

interface ClassCoursesTabProps {
  teacherId: string;
  teacherName?: string;
  specialization?: string;
}

export const ClassCoursesTab: React.FC<ClassCoursesTabProps> = ({
  teacherId,
  teacherName,
  specialization
}) => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState<ClassCourse | null>(null);
  const [flyerClass, setFlyerClass] = useState<ClassCourse | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // New Class Form State
  const [classTitle, setClassTitle] = useState('');
  const [subject, setSubject] = useState(specialization || 'الفيزياء');
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [durationMonths, setDurationMonths] = useState(4); // Limited period!
  const [maxStudents, setMaxStudents] = useState(60);
  const [description, setDescription] = useState('');

  // New Session Form State (within selected ClassCourse)
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDesc, setSessionDesc] = useState('');
  const [sessionDuration, setSessionDuration] = useState(60);

  const loadClasses = async () => {
    setLoading(true);
    const data = await teacherService.getClassCourses(teacherId);
    setClasses(data);
    setLoading(false);
  };

  useEffect(() => {
    loadClasses();
  }, [teacherId]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classTitle.trim()) {
      alert('يرجى إدخال اسم الفصل.');
      return;
    }

    setSaving(true);
    const now = new Date();
    const end = new Date(now.getTime() + durationMonths * 30 * 24 * 60 * 60 * 1000);

    try {
      await teacherService.createClassCourse(teacherId, {
        title: classTitle,
        subject,
        grade,
        term,
        start_date: now.toISOString().split('T')[0],
        end_date: end.toISOString().split('T')[0],
        max_students: maxStudents,
        is_public: true,
        tenant_id: null, // Cross-tenant! Open to all students in Yemen!
        description
      });

      alert('تم إنشاء فصل المقرر بنجاح لفترة محددة!');
      setIsCreatingClass(false);
      loadClasses();
      setClassTitle('');
      setDescription('');
    } catch (err) {
      console.error('Create class error:', err);
      alert('حدث خطأ أثناء إنشاء الفصل.');
    } finally {
      setSaving(false);
    }
  };

  const handleLaunchNewSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCreatingSession || !sessionTitle.trim()) return;

    setSaving(true);
    try {
      const sess = await teacherService.createClassSession({
        class_course_id: isCreatingSession.id,
        class_title: isCreatingSession.title,
        teacher_id: teacherId,
        teacher_name: teacherName || 'المعلم',
        title: sessionTitle,
        description: sessionDesc,
        duration_minutes: sessionDuration,
        session_type: 'study_party',
        is_private: false
      });

      setIsCreatingSession(null);
      setSessionTitle('');
      setSessionDesc('');
      navigate(`/session/${sess.share_token}`);
    } catch (err) {
      console.error('Launch session error:', err);
      alert('حدث خطأ أثناء إطلاق الحصة.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInviteCode = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    navigator.clipboard.writeText(link);
    setCopiedCode(cls.id);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleWhatsAppClassInvite = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    const msg = `🇾🇪 دعوة خاصة من الأستاذ ${teacherName || ''} للانضمام إلى فصل المقرر:\n"${cls.title}" (مادة ${cls.subject} - الصف ${cls.grade})\nكود الانضمام: ${cls.invite_code}\n⏳ المدة: الفصل الدراسي الأول (متبقي ${cls.days_remaining || 90} يوماً)\nرابط الانضمام المباشر:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleTelegramClassInvite = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    const msg = `🇾🇪 دعوة خاصة من الأستاذ ${teacherName || ''} للانضمام إلى فصل المقرر:\n"${cls.title}" (مادة ${cls.subject} - الصف ${cls.grade})\nكود الانضمام: ${cls.invite_code}\n⏳ متبقي ${cls.days_remaining || 90} يوماً\n${link}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-400" />
            فصول المقررات والحصص التفاعلية (ClassCourses) 🏫
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            أنشئ فصولاً دراسية مرتبطة بمقررات المنهج لفترة زمنية محددة، مفتوحة لجميع طلاب اليمن دون تقيد بمدرسة معينة، واستضف حصصاً تفاعلية مباشرة.
          </p>
        </div>

        <button
          onClick={() => setIsCreatingClass(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          إنشاء فصل مقرر جديد
        </button>
      </div>

      {/* ClassCourses Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-xs">جاري تحميل فصول المقررات...</div>
      ) : classes.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-3">
          <BookOpen className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">لم تقم بإنشاء فصول مقررات بعد</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            أنشئ فصلاً دراسياً لمادتك لدعوة الطلاب، وجدولة الحصص التفاعلية، ومتابعة درجاتهم في الاختبارات.
          </p>
          <button
            onClick={() => setIsCreatingClass(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors cursor-pointer"
          >
            إنشاء أول فصل
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {classes.map(cls => (
            <div
              key={cls.id}
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {cls.subject} • الصف {cls.grade}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                      <Globe className="w-3 h-3" />
                      مفتوح لجميع طلاب اليمن
                    </span>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      متبقي {cls.days_remaining || 60} يوماً
                    </span>
                  </div>
                </div>

                <h3 className="font-bold text-white text-base mb-1">{cls.title}</h3>
                {cls.description && (
                  <p className="text-xs text-slate-300 line-clamp-2 mb-3 leading-relaxed">{cls.description}</p>
                )}

                {/* Class Stats & Code Bar */}
                <div className="p-3 bg-slate-800/60 rounded-xl my-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400">
                      الطلاب: <strong className="text-white">{cls.students_count || 0} / {cls.max_students}</strong>
                    </span>
                    <span className="text-slate-400">
                      الحصص: <strong className="text-emerald-400">{cls.sessions_count || 0}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1 font-mono text-[11px] bg-slate-900 px-2 py-1 rounded-lg border border-slate-700">
                    <span className="text-slate-400">كود:</span>
                    <span className="text-blue-300 font-bold">{cls.invite_code}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <button
                  onClick={() => setIsCreatingSession(cls)}
                  className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Radio className="w-4 h-4 animate-pulse" />
                  بدء حصة تفاعلية مباشرة داخل هذا الفصل
                </button>

                <div className="grid grid-cols-4 gap-2">
                  <button
                    onClick={() => handleWhatsAppClassInvite(cls)}
                    className="py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-emerald-500/20"
                    title="مشاركة عبر واتساب"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </button>

                  <button
                    onClick={() => handleTelegramClassInvite(cls)}
                    className="py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-sky-500/20"
                    title="مشاركة عبر تيليجرام"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>تيليجرام</span>
                  </button>

                  <button
                    onClick={() => setFlyerClass(cls)}
                    className="py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-purple-500/20"
                    title="بطاقة إعلان الفصل للطباعة والنشر"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>الملصق 🖨️</span>
                  </button>

                  <button
                    onClick={() => handleCopyInviteCode(cls)}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    title="نسخ رابط الفصل"
                  >
                    {copiedCode === cls.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>الرابط</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE CLASSCOURSE MODAL */}
      <AnimatePresence>
        {isCreatingClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
                <button
                  onClick={() => setIsCreatingClass(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">إنشاء فصل دراسي لمقرر (ClassCourse)</h3>
                  <BookOpen className="w-5 h-5 text-blue-400" />
                </div>
              </div>

              <form onSubmit={handleCreateClass} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم الفصل والشعبة</label>
                  <input
                    type="text"
                    required
                    value={classTitle}
                    onChange={(e) => setClassTitle(e.target.value)}
                    placeholder="مثال: شعبة المتفوقين - فيزياء الصف العاشر"
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-blue-500/30 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المادة الدراسية</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="الفيزياء">الفيزياء</option>
                      <option value="الرياضيات">الرياضيات</option>
                      <option value="الكيمياء">الكيمياء</option>
                      <option value="الأحياء">الأحياء</option>
                      <option value="اللغة العربية">اللغة العربية</option>
                      <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الصف</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر</option>
                      <option value="11">الصف الحادي عشر</option>
                      <option value="10">الصف العاشر</option>
                      <option value="9">الصف التاسع</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">مدة الفصل (فترة محددة)</label>
                    <select
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value={4}>فصل دراسي كامل (4 أشهر)</option>
                      <option value={3}>دورة مكثفة (3 أشهر)</option>
                      <option value={2}>مراجعة نهائية (شهران)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الحد الأقصى للطلاب</label>
                    <input
                      type="number"
                      min={10}
                      max={200}
                      value={maxStudents}
                      onChange={(e) => setMaxStudents(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">وصف الفصل وخطة الدراسة</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="نبذة عن محتوى الفصل ومواعيد الحصص التفاعلية..."
                    className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                  />
                </div>

                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>هذا الفصل عام ومفتوح لجميع طلاب اليمن بغض النظر عن المدرسة المسجلين بها.</span>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingClass(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الإنشاء...' : 'إنشاء الفصل الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* LAUNCH SESSION MODAL */}
      <AnimatePresence>
        {isCreatingSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
                <button
                  onClick={() => setIsCreatingSession(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">إطلاق حصة تفاعلية مباشرة</h3>
                  <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                </div>
              </div>

              <p className="text-xs text-slate-400 mb-4">
                الفصل: <strong className="text-white">{isCreatingSession.title}</strong>
              </p>

              <form onSubmit={handleLaunchNewSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">موضوع وعنوان الحصة</label>
                  <input
                    type="text"
                    required
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    placeholder="مثال: مراجعة نهائية وحل نماذج أسئلة الأتمتة الوزارية"
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500/30 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">وصف سريع وملاحظات للطلاب</label>
                  <textarea
                    rows={2}
                    value={sessionDesc}
                    onChange={(e) => setSessionDesc(e.target.value)}
                    placeholder="سنناقش في هذه الحصة المسائل الوزارية الأكثر تكراراً..."
                    className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">مدة الحصة التقديرية</label>
                  <select
                    value={sessionDuration}
                    onChange={(e) => setSessionDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                  >
                    <option value={45}>45 دقيقة (حصة قياسية)</option>
                    <option value={60}>60 دقيقة (ساعة كاملة)</option>
                    <option value={90}>90 دقيقة (جلسة مكثفة)</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingSession(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {saving ? 'جاري الإطلاق...' : 'دخول الغرفة وبدء الحصة الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CLASS FLYER MODAL FOR PRINT & SOCIAL SHARING */}
      <AnimatePresence>
        {flyerClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 my-8"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <button
                  onClick={() => setFlyerClass(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white">إعلان وملصق الفصل الدراسي 🇾🇪</h3>
                  <QrCode className="w-5 h-5 text-purple-400" />
                </div>
              </div>

              {/* Printable Flyer Sheet */}
              <div id="printable-flyer" className="p-5 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 rounded-2xl border-2 border-indigo-500/40 text-center space-y-3 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-center gap-2">
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full text-[11px] font-black">
                    منصة مدرستي الذكية • الجمهورية اليمنية
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-base md:text-lg font-black text-white">{flyerClass.title}</h2>
                  <p className="text-xs text-amber-300 font-bold">
                    مادة {flyerClass.subject} • الصف {flyerClass.grade} (الفصل الدراسي {flyerClass.term})
                  </p>
                  <p className="text-xs text-slate-300">
                    إشراف ومتابعة: <strong className="text-white">{teacherName || 'الأستاذ المعتمد'}</strong>
                  </p>
                </div>

                {/* QR Code and Code box */}
                <div className="p-3 bg-white rounded-2xl inline-block shadow-lg mx-auto">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(typeof window !== 'undefined' ? `${window.location.origin}/join-class/${flyerClass.invite_code}` : `https://lms-yemen.com/join-class/${flyerClass.invite_code}`)}`}
                    alt="Class QR Code"
                    className="w-36 h-36 mx-auto"
                    loading="lazy"
                  />
                  <div className="mt-2 pt-1 border-t border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 block">كود الانضمام المباشر</span>
                    <span className="text-base font-black text-slate-950 font-mono tracking-widest">{flyerClass.invite_code}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>خفيفة على الباقة • تعمل على أي هاتف و3G ضعيف</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    امسح رمز الاستجابة السريعة (QR) أو ادخل الكود في الرابط: lms-yemen.com
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => window.print()}
                  className="py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة ملصق A4</span>
                </button>

                <button
                  onClick={() => handleWhatsAppClassInvite(flyerClass)}
                  className="py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  <Send className="w-4 h-4" />
                  <span>مشاركة واتساب</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
