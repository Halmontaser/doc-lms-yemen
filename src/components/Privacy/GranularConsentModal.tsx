import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Activity, BellRing, AlertCircle, X, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { consentManager, CURRENT_POLICY_VERSION } from '../../lib/consentManager';

interface GranularConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConsentAccepted: (consents: { essential: boolean; analytics: boolean; guidance: boolean }) => void;
  userId?: string;
  token?: string;
}

export const GranularConsentModal: React.FC<GranularConsentModalProps> = ({
  isOpen,
  onClose,
  onConsentAccepted,
  userId,
  token,
}) => {
  // Yemen MoE Requirement: Optional checkboxes must be UNCHECKED by default
  const [essential, setEssential] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [guidance, setGuidance] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!essential) {
      setErrorMessage('يجب الموافقة على الشروط الأساسية وميثاق حماية بيانات وزارة التربية والتعليم لمتابعة استخدام المنصة.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await consentManager.setAllConsents(
        { essential, analytics, guidance },
        { userId, token }
      );
      onConsentAccepted({ essential, analytics, guidance });
      onClose();
    } catch (e: any) {
      setErrorMessage('تعذر حفظ خيارات الخصوصية. يرجى إعادة المحاولة.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" dir="rtl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  ميثاق الخصوصية وحماية بيانات الطلاب
                </h2>
                <p className="text-xs text-slate-400">
                  وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪 | إصدار {CURRENT_POLICY_VERSION}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content Body */}
          <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-sm text-slate-300">
            <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-800/40 text-cyan-200 text-xs leading-relaxed">
              وفقاً للوائح التربوية لوزارة التربية والتعليم بالجمهورية اليمنية، نلتزم بحماية خصوصية بيانات الطلاب والمعلمين وحظر أي استغلال إعلاني أو تجاري للبيانات. الخيارات غير الأساسية ملغاة افتراضياً ويمكنك تعديلها بحرية في أي وقت.
            </div>

            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Consent Item 1: Essential */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={essential}
                  onChange={e => setEssential(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-700 text-cyan-600 focus:ring-cyan-500 bg-slate-800"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white flex items-center gap-2">
                      <Lock className="w-4 h-4 text-emerald-400" />
                      الخدمات الأساسية والتوثيق التعليمي
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      إلزامي للتشغيل
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    ضروري لتسجيل الدخول، حفظ التقدم الدراسي، وتأمين الجلسات التعليمية بموجب معايير حماية البيانات التربوية.
                  </p>
                  <a
                    href="/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 mt-1.5"
                  >
                    <span>قراءة ميثاق الخصوصية وحماية بيانات الطلاب كاملاً</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </label>
            </div>

            {/* Consent Item 2: Analytics & Performance (UNCHECKED BY DEFAULT) */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={e => setAnalytics(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-700 text-cyan-600 focus:ring-cyan-500 bg-slate-800"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-cyan-400" />
                      تحسين الأداء وتشخيص الأعطال البرمجية
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      اختياري (غير محدد افتراضياً)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    يساعدنا في قياس سرعة تحميل الدروس وتشخيص المشاكل التقنية في المناطق ذات الاتصال الضعيف بالإنترنت.
                  </p>
                </div>
              </label>
            </div>

            {/* Consent Item 3: Guidance & Direct Notifications (UNCHECKED BY DEFAULT) */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guidance}
                  onChange={e => setGuidance(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-700 text-cyan-600 focus:ring-cyan-500 bg-slate-800"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-amber-400" />
                      الإرشادات والتنبيهات الدراسية المباشرة
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      اختياري (غير محدد افتراضياً)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    استلام تنبيهات حول جداول الحصص التفاعلية، نماذج الاختبارات الوزارية، والتحديثات التربوية عبر الإشعارات أو الواتساب.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end gap-3">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-sm transition-colors shadow-lg shadow-cyan-600/20 disabled:opacity-50"
            >
              {isSubmitting ? 'جاري الحفظ...' : 'حفظ خيارات الخصوصية والمتابعة'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
