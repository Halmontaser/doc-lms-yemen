import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  HeartHandshake,
  Info,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/apiOrigin';
import {
  DEFAULT_SUPPORT_EMAIL,
  NON_AFFILIATION_DISCLAIMER_AR,
  NON_AFFILIATION_DISCLAIMER_EN,
  OFFICIAL_DOCS_URL,
  OFFICIAL_MOE_ELEARNING_URL,
  OFFICIAL_MOE_INFO_URL,
  OFFICIAL_MOE_PORTAL_URL,
  OFFICIAL_WEBSITE_URL,
  PLAY_STORE_URL,
  STUDENT_OVERVIEW_VIDEO_URL,
  TEACHER_OVERVIEW_VIDEO_URL,
  getVisibleSocialLinks,
  useSocialLinks,
  useSupportContact,
  type SocialLinksConfig,
} from '../../lib/supportContact';
import { WhatsAppIcon } from '../ui';
import { useModalBackHandler } from '../../lib/modalBackStack';

export interface DynamicSocialIconsProps {
  links?: SocialLinksConfig | null;
  size?: 'sm' | 'md';
  showLabels?: boolean;
  className?: string;
}

export const DynamicSocialIcons: React.FC<DynamicSocialIconsProps> = ({
  links,
  size = 'md',
  showLabels = false,
  className = '',
}) => {
  const { socialLinks: liveSocialLinks } = useSocialLinks();
  const visible = getVisibleSocialLinks(links ?? liveSocialLinks);

  if (visible.length === 0) {
    return null;
  }

  const iconDims = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const btnPadding = showLabels
    ? size === 'sm'
      ? 'px-2.5 py-1.5 text-[11px]'
      : 'px-3 py-2 text-xs'
    : size === 'sm'
      ? 'w-8 h-8'
      : 'w-9 h-9';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} dir="rtl">
      {visible.map((item) => (
        <a
          key={item.key}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border bg-white/80 dark:bg-slate-900/80 font-bold transition-all ${btnPadding} ${item.badgeClass}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className={`${iconDims} shrink-0`}
            aria-hidden="true"
          >
            <path d={item.svgPath} />
          </svg>
          {showLabels && <span>{item.label}</span>}
        </a>
      ))}
    </div>
  );
};

export interface AboutUsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  socialLinks?: SocialLinksConfig | null;
}

export const AboutUsDialog: React.FC<AboutUsDialogProps> = ({
  isOpen,
  onClose,
  socialLinks,
}) => {
  useModalBackHandler(isOpen, onClose, 'about-us-dialog');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-us-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6 shadow-2xl space-y-5 relative text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute left-4 top-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/20 shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h3 id="about-us-dialog-title" className="text-lg font-black text-slate-900 dark:text-white">
              عن المدرسة الرقمية الذكية 🇾🇪
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              منصة تعليمية يمنية مستقلة للمناهج الدراسية من الصف 1 إلى 12
            </p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          تهدف <strong>المدرسة الرقمية الذكية</strong> إلى تمكين الطلاب والمعلمين وأولياء الأمور في مختلف المحافظات اليمنية من الوصول السلس إلى المناهج الدراسية، والدروس التفاعلية، والتدريبات الامتحانية، مع دعم الدراسة دون اتصال بالإنترنت وبأقل استهلاك للبيانات.
        </p>

        {/* Clear Non-Government Entity Disclaimer + Verified Original Curriculum Sources (Play Compliance) */}
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-[11px] leading-relaxed">
          <p className="font-bold text-amber-900 dark:text-amber-200">
            {NON_AFFILIATION_DISCLAIMER_AR}
          </p>
          <p className="text-[10px] text-amber-800/90 dark:text-amber-300/90" dir="ltr">
            {NON_AFFILIATION_DISCLAIMER_EN}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-slate-700 dark:text-slate-300">
            <span className="font-black text-slate-800 dark:text-slate-100">مصادر المواد الدراسية:</span>
            <a
              href={OFFICIAL_MOE_ELEARNING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-bold text-sky-700 dark:text-sky-300 hover:text-sky-500"
            >
              <span>بوابة التعليم الإلكتروني (e-learning-moe.edu.ye — نطاق اليمن)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span>•</span>
            <a
              href={OFFICIAL_MOE_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-bold text-sky-700 dark:text-sky-300 hover:text-sky-500"
            >
              <span>وزارة التربية والتعليم (moe-ye.net)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span>•</span>
            <a
              href={OFFICIAL_MOE_INFO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-bold text-sky-700 dark:text-sky-300 hover:text-sky-500"
            >
              <span>بوابة المعلومات التربوية (moe-ye.org)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5 flex flex-col justify-between">
            <div className="space-y-1">
              <BookOpen className="w-4 h-4 text-sky-500" />
              <div className="font-black text-slate-900 dark:text-white">للطلاب (1–12)</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">دروس تفاعلية وتدريبات وتعلّم أوفلاين.</p>
            </div>
            <a
              href={STUDENT_OVERVIEW_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-black text-rose-600 dark:text-rose-400 hover:underline pt-1"
            >
              <span>▶ شاهد جولة الطالب</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5 flex flex-col justify-between">
            <div className="space-y-1">
              <Users className="w-4 h-4 text-emerald-500" />
              <div className="font-black text-slate-900 dark:text-white">للمعلمين</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">استوديو الدروس والاختبارات وحصص التدريس.</p>
            </div>
            <a
              href={TEACHER_OVERVIEW_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-black text-rose-600 dark:text-rose-400 hover:underline pt-1"
            >
              <span>▶ شاهد جولة المعلم</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
            <ShieldCheck className="w-4 h-4 text-indigo-500" />
            <div className="font-black text-slate-900 dark:text-white">لأولياء الأمور</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">متابعة لحظية لتقدم الأبناء وأدائهم الدراسي.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a
            href={OFFICIAL_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-black transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>دليل المنصة الرسمي</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={OFFICIAL_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black transition-colors"
          >
            <Globe className="w-4 h-4" />
            <span>الموقع الرسمي</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            قنواتنا الرسمية:
          </span>
          <DynamicSocialIcons links={socialLinks} size="sm" showLabels />
        </div>
      </div>
    </div>
  );
};

export interface RateUsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialRating?: number;
}

export const RateUsDialog: React.FC<RateUsDialogProps> = ({
  isOpen,
  onClose,
  initialRating = 5,
}) => {
  const [rating, setRating] = useState<number>(() =>
    Math.min(5, Math.max(1, Math.round(initialRating || 5)))
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    setSubmitted(false);
    setErrorMsg(null);
    onClose();
  };

  useModalBackHandler(isOpen, handleClose, 'rate-us-dialog');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const feedbackMessage = note.trim() || `تقييم تجربة المستخدم: ${rating} من 5 نجوم`;
      const res = await fetch(resolveApiUrl('/api/v1/play-testing/feedback'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratingOffline: rating,
          ratingSpeed: rating,
          ratingArabicUi: rating,
          category: 'suggestion',
          message: feedbackMessage,
          deviceMeta: {
            source: 'platform_info_hub_rate_us',
            starRating: rating,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'تعذر حفظ الملاحظة حالياً، يمكنك التقييم مباشرة عبر Google Play.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم حالياً، يمكنك التقييم مباشرة عبر Google Play.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-us-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6 shadow-2xl space-y-5 relative text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setErrorMsg(null);
            onClose();
          }}
          aria-label="إغلاق"
          className="absolute left-4 top-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
          </div>
          <div>
            <h3 id="rate-us-dialog-title" className="text-base font-black text-slate-900 dark:text-white">
              قيّم تجربتك في المدرسة الرقمية
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ملاحظاتك تساعدنا في تحسين جودة التعليم الرقمي للجميع
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 p-5 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white">شكراً لمشاركتك رأيك معنا!</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              تم تسجيل تقييمك وملاحظاتك بنجاح.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setNote('');
                onClose();
              }}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5" dir="ltr">
                {[1, 2, 3, 4, 5].map((starValue) => (
                  <button
                    key={starValue}
                    type="button"
                    onClick={() => setRating(starValue)}
                    aria-label={`تقييم ${starValue} من 5`}
                    aria-pressed={rating === starValue}
                    className="p-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        starValue <= rating
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                تقييمك المختار: {rating} من 5 نجوم
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                ملاحظة أو اقتراح (اختياري)
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="شاركنا انطباعك عن الدروس، التصفح، أو أي ميزة تود تحسينها..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-500 resize-none"
              />
            </div>

            {errorMsg && (
              <div className="text-xs text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 p-3 rounded-xl">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'جاري الإرسال...' : 'إرسال التقييم والملاحظات'}</span>
            </button>
          </form>
        )}

        {/* Google Play compliant neutral external link — always shown regardless of star count */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <span>تقييم التطبيق على Google Play ⭐</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export interface ContactUsCardProps {
  socialLinks?: SocialLinksConfig | null;
  className?: string;
}

export const ContactUsCard: React.FC<ContactUsCardProps> = ({
  socialLinks,
  className = '',
}) => {
  const { whatsappDisplay, supportEmail, getWhatsappUrl } = useSupportContact();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);

  const emailToShow = supportEmail || DEFAULT_SUPPORT_EMAIL;

  return (
    <>
      <section
        dir="rtl"
        className={`rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm space-y-5 text-right ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                تواصل معنا والدعم الفني
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                فريق المدرسة الرقمية الذكية جاهز لخدمة الطلاب والمعلمين وأولياء الأمور
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-sky-500" />
              <span>عن المنصة</span>
            </button>
            <button
              type="button"
              onClick={() => setRateOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              <span>قيّم التطبيق (5 نجوم)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href={getWhatsappUrl('مرحباً فريق الدعم الفني، أحتاج مساعدة في منصة المدرسة الرقمية الذكية')}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 hover:border-emerald-400 transition-colors flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <WhatsAppIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-white">واتساب الدعم المباشر</div>
              <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 truncate" dir="ltr">
                {whatsappDisplay}
              </div>
            </div>
          </a>

          <a
            href={`mailto:${emailToShow}`}
            className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-500/30 hover:border-sky-400 transition-colors flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-white">البريد الرسمي</div>
              <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 truncate" dir="ltr">
                {emailToShow}
              </div>
            </div>
          </a>

          <a
            href={OFFICIAL_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 hover:border-amber-400 transition-colors flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-white">دليل الاستخدام والتوثيق</div>
              <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300 truncate" dir="ltr">
                docs.lms-yemen.com
              </div>
            </div>
          </a>
        </div>

        <DynamicSocialIcons links={socialLinks} showLabels />
      </section>

      <AboutUsDialog isOpen={aboutOpen} onClose={() => setAboutOpen(false)} socialLinks={socialLinks} />
      <RateUsDialog isOpen={rateOpen} onClose={() => setRateOpen(false)} />
    </>
  );
};

export interface PlatformInfoStripProps {
  socialLinks?: SocialLinksConfig | null;
  className?: string;
}

export const PlatformInfoStrip: React.FC<PlatformInfoStripProps> = ({
  socialLinks,
  className = '',
}) => {
  const { getWhatsappUrl, supportEmail } = useSupportContact();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);

  return (
    <>
      <div
        dir="rtl"
        className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-500" />
            <span>عن المنصة</span>
          </button>

          <button
            type="button"
            onClick={() => setRateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-bold transition-colors cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <span>قيّم التطبيق</span>
          </button>

          <a
            href={getWhatsappUrl('مرحباً، أرغب في التواصل مع فريق المدرسة الرقمية الذكية')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>تواصل معنا</span>
          </a>

          <a
            href={OFFICIAL_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-sky-700 dark:text-sky-300 font-bold transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>دليل المنصة</span>
          </a>

          <a
            href={`mailto:${supportEmail || DEFAULT_SUPPORT_EMAIL}`}
            className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-sky-500 px-2"
            dir="ltr"
          >
            <Mail className="w-3 h-3" />
            <span>{supportEmail || DEFAULT_SUPPORT_EMAIL}</span>
          </a>
        </div>

        <DynamicSocialIcons links={socialLinks} size="sm" />
      </div>

      <AboutUsDialog isOpen={aboutOpen} onClose={() => setAboutOpen(false)} socialLinks={socialLinks} />
      <RateUsDialog isOpen={rateOpen} onClose={() => setRateOpen(false)} />
    </>
  );
};
