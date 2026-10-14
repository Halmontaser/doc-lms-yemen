import React, { useState } from 'react';
import { Lock, Unlock, Sparkles, Gem, ArrowRight, X, AlertCircle, CheckCircle2, Gift } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';

interface LessonUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessonId: string;
  lessonTitle: string;
  unitName?: string;
  lessonIndex: number;
  cost?: number;
  currentGems: number;
  onUnlockSuccess: () => void;
  onOpenGiftModal?: () => void;
  onExplorePlans?: () => void;
  redeemFeature: (type: 'lesson', targetId: string, cost: number) => Promise<{ success: boolean; error?: string }>;
}

export const LessonUnlockModal: React.FC<LessonUnlockModalProps> = ({
  isOpen,
  onClose,
  lessonId,
  lessonTitle,
  unitName,
  lessonIndex,
  cost = 25,
  currentGems,
  onUnlockSuccess,
  onOpenGiftModal,
  onExplorePlans,
  redeemFeature
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  if (!isOpen) return null;

  const hasEnoughPoints = currentGems >= cost;

  const handleUnlock = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await redeemFeature('lesson', lessonId, cost);
      if (res.success) {
        setUnlocked(true);
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 }
        });
        setTimeout(() => {
          onUnlockSuccess();
          onClose();
        }, 1200);
      } else {
        setError(res.error || 'تعذر فتح الدرس، يرجى المحاولة لاحقاً');
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء فتح الدرس');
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
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {unlocked ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-white">تم فتح الدرس بنجاح! 🎉</h3>
              <p className="text-xs text-slate-300">جارٍ نقلك لمحتوى الدرس وأنشطته التفاعلية...</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-700 text-white flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                    الدرس {lessonIndex + 1} • {unitName || 'الوحدة'}
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-white mt-1 line-clamp-1">
                    {lessonTitle}
                  </h3>
                </div>
              </div>

              {/* Point balance and cost */}
              <div className="bg-slate-950/80 rounded-2xl p-4 border border-white/5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">تكلفة فتح الدرس:</span>
                  <span className="font-black text-amber-400 flex items-center gap-1 text-sm">
                    <Gem className="w-4 h-4 text-cyan-400" />
                    {cost} نقطة إنجاز
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-t border-white/5 pt-2">
                  <span className="text-slate-400">رصيدك الحالي:</span>
                  <span className={`font-black flex items-center gap-1 ${hasEnoughPoints ? 'text-emerald-400' : 'text-rose-400'}`}>
                    <Gem className="w-4 h-4 text-cyan-400" />
                    {currentGems} نقطة
                  </span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Actions */}
              <div className="space-y-2.5 pt-2">
                {hasEnoughPoints ? (
                  <button
                    onClick={handleUnlock}
                    disabled={loading}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <span className="animate-pulse">جارٍ فتح الدرس...</span>
                    ) : (
                      <>
                        <Unlock className="w-4 h-4" />
                        <span>فتح هذا الدرس الآن بـ {cost} نقطة</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                      ينقصك {cost - currentGems} نقطة لفتح الدرس. أكمل قراءة وحل تمارين الدرس السابق لكسب النقاط!
                    </div>
                    {onOpenGiftModal && (
                      <button
                        onClick={() => { onClose(); onOpenGiftModal(); }}
                        className="w-full py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all flex items-center justify-center gap-2"
                      >
                        <Gift className="w-4 h-4" />
                        <span>طلب أو شحن كود نقاط من زميل</span>
                      </button>
                    )}
                  </div>
                )}

                {onExplorePlans && (
                  <button
                    onClick={() => { onClose(); onExplorePlans(); }}
                    className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>أو اشترك في باقة الترم لفتح جميع الدروس فوراً</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
