import React, { useState } from 'react';
import { X, Send, Star, CheckCircle2, AlertCircle, Smartphone } from 'lucide-react';
import { useSupportContact } from '../../lib/supportContact';
import { WhatsAppIcon } from '../ui';
import { toApiUrl } from '../../lib/apiConfig';

interface TesterFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  appVersion?: string;
}

const CATEGORIES: Array<{ id: 'offline' | 'performance' | 'ui_rtl' | 'bug' | 'suggestion'; label: string }> = [
  { id: 'offline', label: 'التصفح بدون نت' },
  { id: 'performance', label: 'السرعة والشبكة' },
  { id: 'ui_rtl', label: 'الخط والواجهة العربية' },
  { id: 'bug', label: 'مشكلة تقنية' },
  { id: 'suggestion', label: 'اقتراح تحسين' },
];

export const TesterFeedbackModal: React.FC<TesterFeedbackModalProps> = ({
  isOpen,
  onClose,
  appVersion = '1.0.5',
}) => {
  const { getWhatsappUrl } = useSupportContact();
  const [ratingOffline, setRatingOffline] = useState(5);
  const [ratingSpeed, setRatingSpeed] = useState(5);
  const [ratingArabicUi, setRatingArabicUi] = useState(5);
  const [category, setCategory] = useState<'offline' | 'performance' | 'ui_rtl' | 'bug' | 'suggestion'>('offline');
  const [deviceModel, setDeviceModel] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!message.trim() || message.trim().length < 3) {
      setErrorMsg('يرجى كتابة ملاحظتك أو تقييمك حول التجربة.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(toApiUrl('/api/v1/play-testing/feedback'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratingOffline,
          ratingSpeed,
          ratingArabicUi,
          category,
          message: message.trim(),
          deviceMeta: {
            deviceModel: deviceModel.trim() || navigator.userAgent,
            appVersion,
            platform: 'web_or_android_portal',
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'تعذر إرسال الملاحظة حالياً، يمكنك استخدام واتساب أدناه.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم حالياً، يمكنك إرسال الملاحظة عبر واتساب الدعم.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderRatingRow = (label: string, value: number, onChange: (n: number) => void) => (
    <div className="flex items-center justify-between gap-2 bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800">
      <span className="text-xs font-bold text-slate-200">{label}</span>
      <div className="flex items-center gap-1" dir="ltr">
        {[1, 2, 3, 4, 5].map(num => (
          <button
            key={num}
            type="button"
            onClick={() => onChange(num)}
            className="p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={`${label} ${num}`}
          >
            <Star
              className={`w-4 h-4 ${num <= value ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`}
            />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      dir="rtl"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-5 relative">
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setErrorMsg(null);
            onClose();
          }}
          className="absolute left-4 top-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white">تقييم وملاحظات النسخة التجريبية</h3>
            <p className="text-xs text-slate-400">ملاحظاتك تصل مباشرة لفريق التطوير وتحسّن التطبيق للجميع (v{appVersion})</p>
          </div>
        </div>

        {submitted ? (
          <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h4 className="text-base font-black text-white">شكراً لمساهمتك القيمة!</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              تم حفظ تقييمك بنجاح وسنأخذه بعين الاعتبار في التحديث القادم على متجر Google Play.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setMessage('');
                onClose();
              }}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              {renderRatingRow('تصفح الدروس أوفلاين بدون نت', ratingOffline, setRatingOffline)}
              {renderRatingRow('السرعة على شبكة الهاتف 3G/4G', ratingSpeed, setRatingSpeed)}
              {renderRatingRow('وضوح الخطوط والواجهة العربية', ratingArabicUi, setRatingArabicUi)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-2">نوع الملاحظة</label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      category === c.id
                        ? 'bg-sky-600 border-sky-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">نوع الهاتف وإصدار أندرويد (اختياري)</label>
              <input
                type="text"
                value={deviceModel}
                onChange={e => setDeviceModel(e.target.value)}
                placeholder="مثال: Samsung A14 - Android 14"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">ملاحظتك أو اقتراحك *</label>
              <textarea
                rows={3}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="اكتب ما أعجبك أو أي مشكلة واجهتك أثناء تنزيل الدروس أو حل الاختبارات..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500 resize-none"
                required
              />
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري الإرسال...' : 'إرسال الملاحظة الآن'}</span>
              </button>

              <a
                href={getWhatsappUrl(`ملاحظات اختبار أندرويد v${appVersion}: ${message || 'لدي ملاحظة حول التطبيق'}`)}
                target="_blank"
                rel="noreferrer"
                className="py-3 px-4 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-600/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span>أو عبر واتساب</span>
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
