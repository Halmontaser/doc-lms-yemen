import React, { useState } from 'react';
import { 
  Video, 
  Plus, 
  Trash2, 
  Share2, 
  Users, 
  Lock, 
  Globe, 
  Copy, 
  Check, 
  X, 
  ExternalLink, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  Radio, 
  Sparkles,
  PhoneCall,
  Play,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TeacherSession, teacherService } from '../../services/teacherService';
import { useNavigate } from 'react-router-dom';

interface ClassroomsSessionsTabProps {
  teacherId: string;
  teacherName?: string;
  sessions: TeacherSession[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
}

export const ClassroomsSessionsTab: React.FC<ClassroomsSessionsTabProps> = ({
  teacherId,
  teacherName,
  sessions,
  onRefresh,
  isCreateOpenInitial = false
}) => {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // New Session Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [sessionType, setSessionType] = useState<'openmaic' | 'study_party' | 'live_voice'>('openmaic');
  const [isPrivate, setIsPrivate] = useState(false);
  const [duration, setDuration] = useState(60);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('يرجى إدخال عنوان الحصة.');
      return;
    }

    setSaving(true);
    try {
      await teacherService.createSession({
        teacher_id: teacherId,
        teacher_name: teacherName || 'المعلم المعتمد',
        title,
        description,
        subject,
        grade,
        session_type: sessionType,
        is_private: isPrivate,
        duration_minutes: duration
      });

      alert('تم إنشاء وجدولة الحصة التفاعلية بنجاح!');
      setIsCreating(false);
      onRefresh();
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error('Create session error:', err);
      alert('حدث خطأ أثناء إنشاء الجلسة.');
    } finally {
      setSaving(false);
    }
  };

  const getSessionUrl = (sess: TeacherSession) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    if (sess.session_type === 'study_party') {
      return `${origin}/study-party?room=${sess.share_token}`;
    }
    return `${origin}/classroom/${sess.share_token}`;
  };

  const handleCopyLink = (sess: TeacherSession) => {
    const url = getSessionUrl(sess);
    navigator.clipboard.writeText(url);
    setCopiedToken(sess.id);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const handleWhatsAppInvite = (sess: TeacherSession) => {
    const url = getSessionUrl(sess);
    let message = `🔴 دعوة لحصة دراسية تفاعلية مباشرة في مادة ${sess.subject} (الصف ${sess.grade})\nمع ${teacherName || 'الأستاذ'}:\n"${sess.title}"\n`;
    if (sess.is_private && sess.access_code) {
      message += `🔒 كود الدخول الخاص بالصف: ${sess.access_code}\n`;
    }
    message += `اضغط على الرابط للانضمام مباشرة:\n${url}`;

    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const handleLaunchSession = (sess: TeacherSession) => {
    if (sess.session_type === 'study_party') {
      navigate(`/study-party?room=${sess.share_token}`);
    } else {
      navigate(`/classroom/${sess.share_token}`);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
            الفصول الذكية وحصص المذاكرة التفاعلية المباشرة 🎙️
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            استضف حصصاً افتراضية تفاعلية بتقنية OpenMAIC أو سهرات مذاكرة جماعية مخصصة لشبكات اليمن الخفيفة (2G/3G).
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          بدء أو جدولة حصة جديدة
        </button>
      </div>

      {/* Sessions Grid */}
      {sessions.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-3">
          <Video className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">لا توجد حصص مجدولة حالياً</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            قم بجدولة حصة تفاعلية عامة لزيادة شعبيتك ومتابعيك، أو خاصة لطلاب صفك بكود سري.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-500 transition-colors"
          >
            جدولة أول حصة
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sessions.map(sess => (
            <div
              key={sess.id}
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {sess.subject} • الصف {sess.grade}
                    </span>

                    {sess.is_private ? (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        خاصة بكود: {sess.access_code || 'سري'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        عامة لجميع طلاب اليمن
                      </span>
                    )}

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                      {sess.session_type === 'openmaic' ? 'فصل OpenMAIC' : 'سهرة StudyParty'}
                    </span>
                  </div>
                </div>

                <h3 className="font-bold text-white text-sm mb-1">{sess.title}</h3>
                {sess.description && (
                  <p className="text-xs text-slate-400 line-clamp-2 mb-3">{sess.description}</p>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-400 bg-slate-800/40 px-3 py-2 rounded-xl my-3">
                  <div className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    <span>{sess.participant_count} طالب منضم</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>{sess.duration_minutes} دقيقة</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <button
                  onClick={() => handleLaunchSession(sess)}
                  className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  دخول وبدء الغرفة التفاعلية
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleWhatsAppInvite(sess)}
                    className="flex-1 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-500/20"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    دعوة عبر واتساب
                  </button>

                  <button
                    onClick={() => handleCopyLink(sess)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    {copiedToken === sess.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    نسخ الرابط
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE SESSION MODAL */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
                <button
                  onClick={() => setIsCreating(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">بدء أو جدولة حصة دراسية جديدة</h3>
                  <Video className="w-5 h-5 text-emerald-400" />
                </div>
              </div>

              <form onSubmit={handleCreateSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">عنوان الحصة أو السهرة الدراسية</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: مراجعة نهائية وحل نماذج أسئلة الأتمتة الوزارية"
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500/30 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المادة</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="الفيزياء">الفيزياء</option>
                      <option value="الرياضيات">الرياضيات</option>
                      <option value="الكيمياء">الكيمياء</option>
                      <option value="الأحياء">الأحياء</option>
                      <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                      <option value="اللغة العربية">اللغة العربية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الصف</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر (الثالث ثانوي)</option>
                      <option value="11">الصف الحادي عشر (الثاني ثانوي)</option>
                      <option value="10">الصف العاشر (الأول ثانوي)</option>
                      <option value="9">الصف التاسع الأساسي</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">نوع الغرفة التفاعلية</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSessionType('openmaic')}
                      className={`p-3 rounded-xl border text-xs font-bold text-right transition-all cursor-pointer ${
                        sessionType === 'openmaic'
                          ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-500'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      <div className="font-bold">فصل OpenMAIC الذكي</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">سبورة، تجارب، ومحاكاة تفاعلية</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSessionType('study_party')}
                      className={`p-3 rounded-xl border text-xs font-bold text-right transition-all cursor-pointer ${
                        sessionType === 'study_party'
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 ring-1 ring-emerald-500'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      <div className="font-bold">سهرة StudyParty المباشرة</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">صوت خفيف 2G/3G وتحدي أسئلة جماعي</div>
                    </button>
                  </div>
                </div>

                {/* Privacy Toggle */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">خصوصية الحصة والوصول</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPrivate(false)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                        !isPrivate
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 ring-1 ring-emerald-500'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      🌍 جلسة عامة (لكل طلاب اليمن)
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPrivate(true)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                        isPrivate
                          ? 'bg-amber-600/20 border-amber-500 text-amber-300 ring-1 ring-amber-500'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      🔒 جلسة خاصة (بكود سري لصفك)
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {!isPrivate 
                      ? 'الجلسات العامة تظهر في صالة المنصة لجميع الطلاب وتكسبك متابعين جدد ونقاط سمعة.' 
                      : 'الجلسة الخاصة لا يمكن دخولها إلا من يملك الكود السري أو الرابط الخاص الذي تشاركه معه.'}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الإنشاء...' : 'بدء الحصة الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
