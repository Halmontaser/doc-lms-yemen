import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Trash2, Lock, X, Loader2, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { consentManager } from '../../lib/consentManager';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../lib/apiOrigin';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleted, setIsDeleted] = useState(false);

  if (!isOpen) return null;

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhrase = confirmationPhrase.trim();
    const phraseMatches = cleanPhrase === 'تأكيد الحذف' || cleanPhrase.toUpperCase() === 'DELETE_MY_ACCOUNT';
    
    if (!phraseMatches && !password.trim()) {
      setError('يرجى إدخال كلمة المرور الحالية أو كتابة عبارة "تأكيد الحذف" بدقة.');
      return;
    }

    setLoading(true);

    try {
      const session = (await supabase.auth.getSession())?.data?.session;
      const token = session?.access_token;

      const res = await fetch(resolveApiUrl('/api/v1/user/account'), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          password: password.trim() || undefined,
          confirmation: phraseMatches ? 'تأكيد الحذف' : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'فشل في حذف الحساب. يرجى التحقق من كلمة المرور.');
      }

      setIsDeleted(true);
      consentManager.reset();

      setTimeout(async () => {
        try {
          await signOut();
        } catch {}
        navigate('/auth', { replace: true });
      }, 2200);
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء معالجة طلب حذف الحساب.');
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" dir="rtl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-slate-900 border border-rose-900/50 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 border-b border-rose-950/80 bg-rose-950/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">حذف الحساب والبيانات نهائياً</h3>
                <p className="text-xs text-rose-400/80">حق المحو والإتلاف النهائي بموجب اللوائح التربوية</p>
              </div>
            </div>
            {!isDeleted && (
              <button
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Body */}
          <div className="p-5 space-y-4">
            {isDeleted ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-white">تم مسح بياناتك الشخصية بنجاح</h4>
                <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                  تم محو هويتك، أرقام التواصل، وسجلاتك بصورة نهائية لا رجعة فيها، وإلغاء كافة الجلسات النشطة. جاري تحويلك...
                </p>
              </div>
            ) : (
              <form onSubmit={handleDelete} className="space-y-4 text-xs text-slate-300">
                <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-800/40 text-rose-200 leading-relaxed">
                  <strong>تنبيه تربوي وأمني هام:</strong> سيؤدي تنفيذ هذا الطلب إلى:
                  <ul className="list-disc list-inside mt-1.5 space-y-1 text-[11px] text-rose-300">
                    <li>المحو الفوري والدائم للاسم، البريد، أرقام الهاتف، وموقعك الجغرافي من الخوادم.</li>
                    <li>إلغاء وإتلاف كافة الرموز المميزة وجلسات تسجيل الدخول النشطة فوراً.</li>
                    <li>إلغاء كافة موافقات معالجة البيانات المسجلة في سجل التدقيق.</li>
                    <li>هذا الإجراء نهائي ولا يمكن التراجع عنه أو استعادة الحساب لاحقاً.</li>
                  </ul>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-200 mb-1.5">
                    تأكيد بكلمة المرور الحالية (لإثبات الهوية):
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="أدخل كلمة مرور حسابك"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs focus:border-rose-500 focus:outline-none pr-10"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-200 mb-1.5">
                    أو اكتب عبارة <span className="font-bold text-rose-400">"تأكيد الحذف"</span> في المربع أدناه:
                  </label>
                  <input
                    type="text"
                    value={confirmationPhrase}
                    onChange={e => setConfirmationPhrase(e.target.value)}
                    placeholder="تأكيد الحذف"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs focus:border-rose-500 focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={loading}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-lg shadow-rose-600/20 disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري المحو الأمني...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>تأكيد حذف الحساب نهائياً</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
