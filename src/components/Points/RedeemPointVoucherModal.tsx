import React, { useState } from 'react';
import { Gem, CheckCircle2, AlertCircle, X, ArrowRight, Sparkles } from 'lucide-react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';

interface RedeemPointVoucherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  redeemPointVoucher: (code: string) => Promise<{ success: boolean; amount?: number; newBalance?: number; error?: string }>;
}

export const RedeemPointVoucherModal: React.FC<RedeemPointVoucherModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  redeemPointVoucher
}) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rewardAmount, setRewardAmount] = useState<number | null>(null);

  const [mounted, setMounted] = useState(false);
  React.useEffect(() => setMounted(true), []);

  if (!isOpen || !mounted) return null;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await redeemPointVoucher(code.trim());
      if (res.success && res.amount) {
        setRewardAmount(res.amount);
        confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } });
        onSuccess();
        setTimeout(() => {
          onClose();
          setRewardAmount(null);
          setCode('');
        }, 1500);
      } else {
        setError(res.error || 'كود النقاط غير صالح أو تم استخدامه مسبقاً');
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء الشحن');
    } finally {
      setLoading(false);
    }
  };

  return ReactDOM.createPortal(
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
          className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-7 shadow-2xl overflow-y-auto max-h-[95vh] text-right"
        >
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {rewardAmount ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-white">مبروك! تم شحن الرصيد 🎉</h3>
              <p className="text-sm font-black text-amber-400">+{rewardAmount} نقطة إنجاز أضيفت لمحفظتك!</p>
            </div>
          ) : (
            <form onSubmit={handleRedeem} className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
                  <Gem className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">شحن كرت أو كود نقاط 💎</h3>
                  <p className="text-xs text-slate-400">أدخل الكود المستلم من زميلك أو مشترياتك</p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="مثال: VOUCHER-ABCD"
                  className="w-full text-center tracking-widest font-mono font-black text-sm px-4 py-3 bg-slate-950 border border-white/10 rounded-2xl focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none text-white transition-all uppercase"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !code.trim()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-lg shadow-cyan-500/25"
              >
                {loading ? (
                  <span className="animate-pulse">جاري التحقق...</span>
                ) : (
                  <>
                    <span>شحن الرصيد الآن</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
