import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Activity, 
  BellRing, 
  Download, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  FileText
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { consentManager, ConsentState, CURRENT_POLICY_VERSION } from '../../lib/consentManager';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../lib/apiOrigin';
import { DeleteAccountModal } from './DeleteAccountModal';

export const PrivacySettingsTab: React.FC = () => {
  const { user } = useAuth();
  const [consentState, setConsentState] = useState<ConsentState>(consentManager.getConsentState());
  const [isUpdating, setIsUpdating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = consentManager.subscribe(newState => {
      setConsentState(newState);
    });
    return () => unsubscribe();
  }, []);

  const handleToggleConsent = async (type: 'analytics' | 'guidance', nextVal: boolean) => {
    setIsUpdating(true);
    setFeedback(null);

    try {
      const session = (await supabase.auth.getSession())?.data?.session;
      const token = session?.access_token;

      await consentManager.setConsent(type, nextVal, {
        userId: user?.id,
        token,
      });

      setFeedback({
        type: 'success',
        message: nextVal
          ? 'تم حفظ الإذن وتسجيل الموافقة في سجل التدقيق المعتمد.'
          : 'تم إيقاف المعالجة وسحب الإذن فوراً وإيقاف أدوات التتبع.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: 'تعذر تحديث إعدادات الخصوصية. يرجى إعادة المحاولة.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleExportData = async () => {
    setIsExporting(true);
    setFeedback(null);

    try {
      const session = (await supabase.auth.getSession())?.data?.session;
      const token = session?.access_token;

      const res = await fetch(resolveApiUrl('/api/v1/user/export'), {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (!res.ok) {
        throw new Error('فشل تصدير البيانات من الخادم.');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lms_yemen_data_export_${user?.id || 'me'}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setFeedback({
        type: 'success',
        message: 'تم تصدير وتحميل حزمة بياناتك المدرسية (JSON) بنجاح.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'حدث خطأ أثناء تصدير البيانات.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Overview Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-cyan-950/20 to-slate-900 border border-slate-800 flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-white">الخصوصية والتحكم في البيانات</h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
              منصة تعليمية مستقلة غير حكومية 🇾🇪
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            تمتثل المنصة للوائح حماية بيانات الطلاب ومعايير Google Play وApple App Store، مع حظر الإعلانات التجارية والتتبع السلوكي تماماً وإتاحة تحميل البيانات أو حذف الحساب نهائياً في أي وقت.
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <Link
              to="/privacy-policy"
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-emerald-300 border border-white/10 transition-colors"
            >
              سياسة الخصوصية (Privacy Policy)
            </Link>
            <Link
              to="/terms"
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10 transition-colors"
            >
              شروط الاستخدام وميثاق السلوك (EULA)
            </Link>
            <Link
              to="/account-deletion"
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-rose-300 border border-white/10 transition-colors"
            >
              بوابة حذف الحساب العامة
            </Link>
          </div>
        </div>
      </div>

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
              : 'bg-rose-950/40 border-rose-800 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          )}
          <span>{feedback.message}</span>
        </motion.div>
      )}

      {/* Permissions & Consent Toggles */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          أذونات المعالجة وسجل التدقيق التربوي
        </h4>

        {/* 1. Essential (Locked) */}
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">الخدمات الأساسية والتوثيق التعليمي</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  إلزامي للتشغيل
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                تتضمن إدارة الجلسة الآمنة، حفظ التقدم الدراسي، وربط حساب الطالب بولي أمره أو مدرسته.
              </p>
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-500 shrink-0">
            مفعّل دائماً
          </div>
        </div>

        {/* 2. Analytics Toggle */}
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">تحسين الأداء وتشخيص الأعطال البرمجية</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                  اختياري
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                يساعدنا في فحص سرعة استجابة السيرفرات في المحافظات اليمنية وتشخيص بطء تحميل الدروس.
              </p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={consentState.analytics}
              onChange={e => handleToggleConsent('analytics', e.target.checked)}
              disabled={isUpdating}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
          </label>
        </div>

        {/* 3. Guidance Toggle */}
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">الإرشادات والتنبيهات الدراسية المباشرة</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                  اختياري
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                استقبال إشعارات بمواعيد الاختبارات الوزارية وجداول الفصول التفاعلية والمراجعات المنهجية.
              </p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={consentState.guidance}
              onChange={e => handleToggleConsent('guidance', e.target.checked)}
              disabled={isUpdating}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
          </label>
        </div>
      </div>

      {/* Data Subject Access Rights Actions */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          حقوق الطالب والمعلم في البيانات
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Export Data */}
          <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/30 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <h5 className="text-xs font-bold text-white">تصدير وتحميل نسختك من البيانات</h5>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                الحصول على نسخة إلكترونية كاملة (JSON) من ملفك الأكاديمي وسجل نشاطاتك وموافقاتك المسجلة.
              </p>
            </div>
            <button
              onClick={handleExportData}
              disabled={isExporting}
              className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري تجهيز الحزمة...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>تحميل بياناتي المدرسية (JSON)</span>
                </>
              )}
            </button>
          </div>

          {/* Delete Account */}
          <div className="p-4 rounded-xl border border-rose-950/60 bg-rose-950/10 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <h5 className="text-xs font-bold text-rose-200">حق الإتلاف ومحو الحساب نهائياً</h5>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                حذف هويتك وكافة سجلاتك وبياناتك بصورة نهائية لا رجعة فيها من قواعد البيانات والخوادم.
              </p>
            </div>
            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-full py-2 px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-700/50 text-rose-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>طلب حذف الحساب والبيانات نهائياً</span>
            </button>
          </div>
        </div>
      </div>

      {/* Delete Account Modal */}
      <DeleteAccountModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};
