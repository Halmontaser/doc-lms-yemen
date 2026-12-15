import React, { useState } from 'react';
import { UserPlus, Search, CheckCircle2, AlertCircle, X, Link as LinkIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../../lib/supabase';
import { toApiUrl } from '../../lib/apiConfig';

interface LinkChildModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string;
  onSuccess: (linkedStudentId?: string) => void;
}

export const LinkChildModal: React.FC<LinkChildModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  onSuccess
}) => {
  const [studentUsername, setStudentUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentUsername.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const cleanIdentifier = studentUsername.trim();
      const res = await fetch(toApiUrl('/api/link-student'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({
          studentUsername: cleanIdentifier,
          studentCode: cleanIdentifier,
          studentIdentifier: cleanIdentifier,
          ...(tenantId ? { tenantId } : {})
        })
      });

      const json = await res.json();
      if (json.success) {
        setSuccess(true);
        onSuccess(json.student?.id);
        setTimeout(() => {
          onClose();
          setSuccess(false);
          setStudentUsername('');
        }, 1500);
      } else {
        setError(json.error || 'لم يتم العثور على الطالب بهذا الاسم أو المعرف');
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء الربط');
    } finally {
      setLoading(false);
    }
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

          {success ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-white">تم ربط حساب الابن بنجاح! 🔗</h3>
              <p className="text-xs text-slate-300">يمكنك الآن متابعة تقدمه ومكافأته بالنقاط وإرسال تقارير الواتساب.</p>
            </div>
          ) : (
            <form onSubmit={handleLink} className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">ربط حساب ابن جديد 👨‍👧‍👦</h3>
                  <p className="text-xs text-slate-400">أدخل اسم المستخدم أو المعرف الخاص بالابن</p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">اسم المستخدم أو الرمز الأكاديمي للطالب (Username / Student Code):</label>
                <input
                  type="text"
                  value={studentUsername}
                  onChange={(e) => setStudentUsername(e.target.value)}
                  placeholder="مثال: ahmed2026 أو رمز الطالب STU-102"
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !studentUsername.trim()}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                {loading ? <span className="animate-pulse">جارٍ التحقق والربط...</span> : (
                  <>
                    <LinkIcon className="w-4 h-4" />
                    <span>تأكيد ربط الابن بحسابك</span>
                  </>
                )}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
