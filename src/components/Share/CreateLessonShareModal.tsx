import React, { useState } from 'react';
import { Share2, Clock, Copy, Check, Send, Sparkles, X, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { subscriptionService } from '../../services/subscriptionService';
import { copyTextToClipboard } from '../../lib/clipboard';

interface CreateLessonShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessonId: string;
  lessonTitle: string;
  unitCode?: string;
  courseSlug?: string;
}

export const CreateLessonShareModal: React.FC<CreateLessonShareModalProps> = ({
  isOpen,
  onClose,
  lessonId,
  lessonTitle,
  unitCode,
  courseSlug
}) => {
  const [durationHours, setDurationHours] = useState<number>(24);
  const [loading, setLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await subscriptionService.createPublicSharedLesson(
        lessonId,
        unitCode,
        courseSlug,
        durationHours
      );
      if (res.success && res.shareUrl) {
        setShareUrl(res.shareUrl);
      } else {
        setError(res.error || 'فشل إنشاء الرابط المشفر');
      }
    } catch (e: any) {
      setError(e.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    copyTextToClipboard(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppShare = () => {
    if (!shareUrl) return;
    const text = encodeURIComponent(
      `سلام يا أبطال 👋\nشاهدوا هذا الدرس التفاعلي الرائع مجاناً بالكامل في منصة LMS Yemen قبل انتهاء صلاحية رابط المعاينة!\n\nدرس: ${lessonTitle}\nرابط المعاينة المؤقت: ${shareUrl}\n(سجلوا الآن واحصلوا على اشتراك سنوي مجاني ضمن أول 5,000 طالب! 🎁)`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" dir="rtl">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden text-right"
        >
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
                <Share2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">مشاركة ترويجية مشفرة للدرس 🔗</h3>
                <p className="text-xs text-slate-400 line-clamp-1">{lessonTitle}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              أنشئ رابط معاينة عاماً مشفراً وآمناً بالكامل يتيح لأي شخص فتح الدرس وتجربته بدون تسجيل دخول، مع عداد تنازلي وبانر يدعوهم للانضمام عبر كودك!
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {shareUrl ? (
              <div className="bg-slate-950 p-4 rounded-2xl border border-cyan-500/30 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">الرابط المشفر جاهز (صالح لـ {durationHours} ساعة):</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    محدد زمنياً
                  </span>
                </div>
                <div className="p-2.5 bg-slate-900 rounded-xl border border-white/5 font-mono text-xs text-cyan-300 break-all select-all">
                  {shareUrl}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleCopy}
                    className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'تم النسخ!' : 'نسخ الرابط'}</span>
                  </button>
                  <button
                    onClick={handleWhatsAppShare}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>مشاركة عبر واتساب</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    تحديد مدة صلاحية الرابط:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: '24 ساعة', hours: 24 },
                      { label: '3 أيام', hours: 72 },
                      { label: '7 أيام', hours: 168 }
                    ].map((d) => (
                      <button
                        key={d.hours}
                        type="button"
                        onClick={() => setDurationHours(d.hours)}
                        className={`py-2 rounded-xl text-xs font-black border transition-all ${
                          durationHours === d.hours
                            ? 'bg-cyan-500/30 border-cyan-500 text-cyan-300'
                            : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <span className="animate-pulse">جارٍ توليد الرابط المشفر...</span> : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>توليد الرابط الترويجي المشفر</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
