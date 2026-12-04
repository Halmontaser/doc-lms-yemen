import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  Building2, 
  ShieldCheck, 
  MapPin, 
  Phone, 
  Users, 
  GraduationCap, 
  BookOpen, 
  Sparkles, 
  Award, 
  CheckCircle2, 
  ExternalLink, 
  Send, 
  Share2, 
  Loader2,
  Calendar,
  MessageSquare,
  ChevronRight,
  Star,
  Flame
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../components/ui';
import { schoolAdminService } from '../services/schoolAdminService';
import { cn } from '../lib/utils';
import { copyTextToClipboard } from '../lib/clipboard';

export const PublicSchoolPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [school, setSchool] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  // Inquiry Form State
  const [studentName, setStudentName] = useState('');
  const [grade, setGrade] = useState('10');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleSharePage = async () => {
    const shareData = {
      title: school?.name || 'مدرسة معتمدة في المنصة الوطنية LMS Yemen',
      text: `تعرف على ${school?.name || 'المدرسة'} وسجل إلكترونياً عبر المنصة الوطنية للتعليم الذكي في اليمن:`,
      url: window.location.href,
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // user cancelled or unsupported
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await copyTextToClipboard(window.location.href);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } catch {
        // fallback
      }
    }
  };

  useEffect(() => {
    if (slug) {
      loadSchoolData(slug);
    }
  }, [slug]);

  const loadSchoolData = async (schoolSlug: string) => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getPublicSchoolShowcase(schoolSlug);
      setSchool(data);
    } finally {
      setLoading(false);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !parentPhone.trim() || !slug) return;
    setSubmittingInquiry(true);
    try {
      await schoolAdminService.submitPublicInquiry(slug, {
        studentName,
        grade,
        parentName,
        parentPhone,
        notes
      });
      setInquirySuccess(true);
    } finally {
      setSubmittingInquiry(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3" dir="rtl">
        <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
        <span className="text-xs font-bold">جارٍ تحميل الواجهة الرسمية للمدرسة...</span>
      </div>
    );
  }

  if (!school) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 p-6 text-center" dir="rtl">
        <Building2 className="w-12 h-12 text-slate-600 mb-3" />
        <h2 className="text-lg font-bold text-white">المدرسة غير موجودة</h2>
        <p className="text-xs text-slate-500 mt-1">تأكد من صحة الرابط أو تواصل مع إدارة المدرسة</p>
        <Link to="/" className="mt-4 px-4 py-2 bg-sky-600 text-white rounded-xl text-xs font-bold">
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-sky-500/30 selection:text-sky-200" dir="rtl">
      {/* Top Floating Navigation */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-xl border-b border-slate-900 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
              <img src="/logo.svg" alt="LMS Yemen" className="w-5 h-5 object-contain" />
            </Link>
            <div className="text-xs font-black text-slate-300 hidden sm:block">
              المنصة الوطنية للتعليم التفاعلي الذكي 🇾🇪
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleSharePage}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all"
              title="مشاركة صفحة المدرسة"
            >
              <Share2 className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">{copiedLink ? 'تم نسخ الرابط!' : 'مشاركة'}</span>
            </button>

            <a
              href={schoolAdminService.getWhatsAppChatUrl(school.manager_whatsapp || school.whatsapp || '', `مرحباً، أستفسر بخصوص التسجيل في ${school.name}`)}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-black flex items-center gap-1.5 transition-all"
            >
              <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">واتساب الإدارة</span>
            </a>

            <button
              onClick={() => setIsApplyModalOpen(true)}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md shadow-sky-600/25"
            >
              <Send className="w-3.5 h-3.5" />
              <span>طلب تسجيل إلكتروني</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Showcase Section */}
      <section className="relative overflow-hidden pt-12 pb-16 px-4 border-b border-slate-900">
        <div className="absolute left-1/2 -top-40 -translate-x-1/2 w-[700px] h-[350px] bg-sky-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center space-y-6 relative z-10">
          {/* Logo & Accreditation Badge */}
          <div className="flex flex-col items-center gap-3">
            <div className="w-24 h-24 rounded-3xl bg-slate-900 border-2 border-sky-400/40 p-1 flex items-center justify-center shadow-2xl shadow-sky-500/10">
              {school.logo_url ? (
                <img src={school.logo_url} alt="Logo" className="w-full h-full object-cover rounded-2xl" />
              ) : (
                <Building2 className="w-12 h-12 text-sky-400" />
              )}
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black">
              <ShieldCheck className="w-4 h-4" />
              <span>مدرسة نموذجية معتمدة في المنصة الوطنية LMS</span>
            </div>
          </div>

          {/* School Titles */}
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">{school.name}</h1>
            {school.name_en && (
              <p className="text-sm font-bold text-slate-400 font-mono tracking-wide">{school.name_en}</p>
            )}
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-400 pt-1">
              <MapPin className="w-4 h-4 text-sky-400" />
              <span>{school.governorate} - {school.city} {school.address ? `• ${school.address}` : ''}</span>
            </div>
          </div>

          {/* Mission & Description */}
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed font-medium">
            {school.description || 'صرح تعليمي رائد يجمع بين أصالة المنهج الوطني وأحدث تقنيات التعليم الرقمي الذكي والمعامل الافتراضية.'}
          </p>

          {/* Call to Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setIsApplyModalOpen(true)}
              className="px-7 py-3.5 bg-sky-600 hover:bg-sky-500 text-slate-950 font-black rounded-2xl text-sm transition-all flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>التقديم والالتحاق بالمدرسة للعام الجديد</span>
            </button>

            <a
              href={schoolAdminService.getWhatsAppChatUrl(school.manager_whatsapp || school.whatsapp || '', `مرحباً، أود الاستفسار عن برامج ورسوم التسجيل في ${school.name}`)}
              target="_blank"
              rel="noreferrer"
              className="px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl text-sm border border-slate-800 transition-all flex items-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>محادثة الإدارة عبر واتساب</span>
            </a>

            <button
              onClick={handleSharePage}
              className="px-5 py-3.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold rounded-2xl text-sm border border-slate-800 transition-all flex items-center gap-2"
            >
              <Share2 className="w-4 h-4 text-sky-400" />
              <span>{copiedLink ? 'تم نسخ الرابط!' : 'مشاركة الرابط'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Why Choose Our School Highlights */}
      <section className="py-16 px-4 max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-black text-sky-400 uppercase tracking-widest">مميزات فرعنا المدرسي</span>
          <h2 className="text-2xl sm:text-3xl font-black text-white">لماذا يفضل أولياء الأمور والطلاب مدرستنا؟</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(school.features || []).map((feat: any, idx: number) => (
            <div key={idx} className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-3xl space-y-2 hover:border-sky-500/30 transition-all">
              <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-white">{feat.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed font-medium">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Distinguished Faculty Section */}
      {school.faculty && school.faculty.length > 0 && (
        <section className="py-12 px-4 max-w-5xl mx-auto space-y-8 border-t border-slate-900">
          <div className="text-center space-y-2">
            <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">كادرنا التعليمي المعتمد</span>
            <h2 className="text-2xl sm:text-3xl font-black text-white">نخبة من خيرة معلمي ومعلمات اليمن 👨‍🏫</h2>
            <p className="text-xs text-slate-400 max-w-lg mx-auto">
              معلمون معتمدون يتميزون بالخبرة في تدريس المنهج الوطني واستثمار تقنيات التعليم الرقمي الذكي
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {school.faculty.map((teacher: any) => (
              <div
                key={teacher.id}
                className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 text-center space-y-3 hover:border-emerald-500/40 transition-all shadow-sm"
              >
                <div className="relative mx-auto w-20 h-20">
                  <img
                    src={teacher.avatar_url}
                    alt={teacher.name}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500/30 shadow-md"
                  />
                  <div className="absolute -bottom-1 -right-1 p-1 bg-emerald-500 text-slate-950 rounded-lg shadow-sm">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-950" />
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-white">{teacher.name}</h3>
                  <div className="text-xs font-bold text-emerald-400 mt-0.5">{teacher.subject}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{teacher.grades}</div>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300">
                    {teacher.badge}
                  </span>
                  <div className="flex items-center gap-1 font-bold text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{teacher.rating}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Curriculum & STEM Virtual Labs Section */}
      {school.curriculumGrades && school.curriculumGrades.length > 0 && (
        <section className="py-12 px-4 max-w-5xl mx-auto space-y-8 border-t border-slate-900">
          <div className="text-center space-y-2">
            <span className="text-xs font-black text-sky-400 uppercase tracking-widest">المراحل والمنهج المحوسب</span>
            <h2 className="text-2xl sm:text-3xl font-black text-white">الصفوف الدراسية والمعامل الافتراضية الذكية 🔬</h2>
            <p className="text-xs text-slate-400 max-w-lg mx-auto">
              تغطية تفاعلية شاملة لصفوف المرحلتين الأساسية والثانوية مع بنوك الأسئلة الوزارية المؤتمتة
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {school.curriculumGrades.map((cg: any, idx: number) => (
              <div
                key={idx}
                className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 space-y-3 hover:border-sky-500/40 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="text-2xl p-2 bg-slate-800 rounded-2xl">{cg.icon}</div>
                  {cg.ministerialExams && (
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      أتمتة وزارية شاملة 🏆
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-black text-white">{cg.title}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {cg.subjectsCount} مقررات تفاعلية ومحوسبة
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span className="text-sky-400 font-bold">معامل تجارب PhET</span>
                  <span className="text-emerald-400 font-bold">✓ مفعلة ومتاحة</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Online Admission Application Modal */}
      <AnimatePresence>
        {isApplyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <Send className="w-4 h-4 text-sky-400" />
                    <span>طلب التحاق وتسجيل إلكتروني</span>
                  </h3>
                  <div className="text-[11px] text-slate-400">{school.name}</div>
                </div>
                <button onClick={() => setIsApplyModalOpen(false)} className="text-slate-400 hover:text-white text-xs font-bold">إلغاء</button>
              </div>

              {inquirySuccess ? (
                <div className="p-6 text-center space-y-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-black text-white">تم استلام طلبكم بنجاح!</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    شكراً لتواصلكم مع إدارة المدرسة. تم تدوين طلب القيد للطالب ({studentName}). يمكنك أيضاً تأكيد الطلب مباشرة عبر رسالة واتساب لإدارة المدرسة:
                  </p>

                  <a
                    href={schoolAdminService.getWhatsAppChatUrl(
                      school.manager_whatsapp || school.whatsapp || school.manager_phone || '',
                      `مرحباً إدارة ${school.name}، قمت بتقديم طلب تسجيل إلكتروني عبر المنصة للطالب (${studentName}) في الصف (${grade}). أود تأكيد الطلب ومتابعة القيد.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-600/25"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>متابعة الطلب عبر واتساب الإدارة</span>
                  </a>

                  <button
                    onClick={() => {
                      setInquirySuccess(false);
                      setIsApplyModalOpen(false);
                    }}
                    className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all"
                  >
                    إغلاق النافذة
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم الطالب الرباعي *</label>
                    <input
                      type="text"
                      required
                      value={studentName}
                      onChange={e => setStudentName(e.target.value)}
                      placeholder="مثال: يوسف خالد الحميري"
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">الصف المطلوب *</label>
                      <select
                        value={grade}
                        onChange={e => setGrade(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                      >
                        <option value="7">السابع الأساسي</option>
                        <option value="8">الثامن الأساسي</option>
                        <option value="9">التاسع الأساسي</option>
                        <option value="10">الأول الثانوي</option>
                        <option value="11">الثاني الثانوي</option>
                        <option value="12">الثالث الثانوي</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">اسم ولي الأمر</label>
                      <input
                        type="text"
                        value={parentName}
                        onChange={e => setParentName(e.target.value)}
                        placeholder="خالد الحميري"
                        className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم هاتف ولي الأمر (واتساب) *</label>
                    <input
                      type="text"
                      required
                      value={parentPhone}
                      onChange={e => setParentPhone(e.target.value)}
                      placeholder="771234567"
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-sky-500 dir-ltr text-right"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات إضافية أو استفسارات</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="أي معلومات ترغب في إحاطة إدارة المدرسة بها..."
                      className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingInquiry}
                    className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black shadow-lg shadow-sky-600/25 flex items-center justify-center gap-2 transition-all"
                  >
                    {submittingInquiry ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>إرسال طلب التسجيل لإدارة المدرسة</span>
                  </button>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
