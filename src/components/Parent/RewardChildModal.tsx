import React, { useState } from 'react';
import { Gift, Award, Gem, Send, CheckCircle2, AlertCircle, X, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { subscriptionService } from '../../services/subscriptionService';

interface RewardChildModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  parentGems: number;
  onSuccess: () => void;
}

export const RewardChildModal: React.FC<RewardChildModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  parentGems,
  onSuccess
}) => {
  const [points, setPoints] = useState<number>(50);
  const [message, setMessage] = useState('فخور بك يا بطل على تفوقك في المذاكرة! استمر ✨');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  const handleSendReward = async () => {
    if (points <= 0 || points > parentGems) {
      setError('رصيد نقاطك غير كافٍ لمكافأة الابن');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await subscriptionService.parentRewardChild(studentId, points, message);
      if (res.success) {
        setSent(true);
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
        onSuccess();
        setTimeout(() => {
          onClose();
          setSent(false);
        }, 1500);
      } else {
        setError(res.error || 'فشلت عملية إرسال المكافأة');
      }
    } catch (e: any) {
      setError(e.message || 'حدث خطأ');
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

          {sent ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto animate-bounce">
                <Heart className="w-8 h-8 fill-emerald-400" />
              </div>
              <h3 className="text-xl font-black text-white">تم إرسال المكافأة للابن بنجاح! 💖</h3>
              <p className="text-sm text-slate-300">أضيفت {points} نقطة لحساب {studentName} مع رسالتك التشجيعية.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">مكافأة فخر واعتزاز بالابن 🎁</h3>
                  <p className="text-xs text-slate-400">
                    المستلم: <strong className="text-white">{studentName}</strong> | رصيدك المتوفر: <strong className="text-amber-400">{parentGems} نقطة</strong>
                  </p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Point Select */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">عدد نقاط المكافأة:</label>
                <div className="grid grid-cols-4 gap-2">
                  {[25, 50, 100, 200].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setPoints(amt)}
                      className={`py-2.5 rounded-xl text-xs font-black border transition-all ${
                        points === amt
                          ? 'bg-amber-500/30 border-amber-500 text-amber-300'
                          : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {amt} نقطة
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">رسالة تحفيزية تظهر في حساب الابن:</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <button
                onClick={handleSendReward}
                disabled={loading || points > parentGems}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 text-white font-black text-xs shadow-lg shadow-amber-500/30 transition-all flex items-center justify-center gap-2"
              >
                {loading ? <span className="animate-pulse">جارٍ إرسال المكافأة...</span> : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال {points} نقطة لـ {studentName} الآن 🎁</span>
                  </>
                )}
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
