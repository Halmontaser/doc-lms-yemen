import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, Gift, Sparkles, Share2, Copy, Check, ArrowRight, ChevronDown, Ticket, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { useSubscription } from '../../hooks/useSubscription';
import { PointsGiftModal } from './PointsGiftModal';
import { RedeemPointVoucherModal } from './RedeemPointVoucherModal';
import { ReferralInviteModal } from './ReferralInviteModal';
import { getAppOrigin } from '../../lib/apiConfig';
import { copyTextToClipboard } from '../../lib/clipboard';

export const PointsHeaderWidget: React.FC = () => {
  const navigate = useNavigate();
  const {
    gemsBalance,
    isSubscribed,
    isPioneer,
    isGracePeriodActive,
    gracePeriodRemainingDays,
    entitlements,
    giftPoints,
    exportVoucher,
    redeemPointVoucher,
    refresh
  } = useSubscription();

  const [isOpen, setIsOpen] = useState(false);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [isRedeemModalOpen, setIsRedeemModalOpen] = useState(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [copiedReferral, setCopiedReferral] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const referralCode = entitlements?.referralCode || 'LMS-HERO';
  const referralUrl = `${getAppOrigin()}/auth?ref=${encodeURIComponent(referralCode)}`;

  const handleCopyReferral = (e: React.MouseEvent) => {
    e.stopPropagation();
    copyTextToClipboard(referralUrl);
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2000);
  };

  const handleWhatsAppReferral = (e: React.MouseEvent) => {
    e.stopPropagation();
    const message = `انضم معي إلى منصة مناهج اليمن التفاعلية 🇾🇪 واستمتع بـ 4 أشهر مجانية + 500 نقطة إنجاز هدية عند التسجيل بكودي: ${referralCode}\n${referralUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  return (
    <>
      <div className="relative" dir="rtl">
        {/* Floating Pill Trigger */}
        <motion.button
          ref={triggerRef}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setIsOpen(!isOpen)}
          className="relative flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-2xl bg-slate-900/90 border border-amber-500/30 hover:border-amber-400/50 text-white transition-all backdrop-blur-xl group cursor-pointer"
          title="محفظة النقاط والمميزات"
        >
          {/* Pulsing jewel glow */}
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-cyan-400 opacity-50" />
            <Gem className="w-4 h-4 text-cyan-400 shrink-0 group-hover:rotate-12 transition-transform" />
          </div>

          <span className="text-xs sm:text-sm font-black tracking-tight text-amber-300">
            {gemsBalance.toLocaleString('ar-EG')}
          </span>

          {/* Grace period or status tag */}
          {isGracePeriodActive ? (
            <span className="hidden sm:inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              مجاني (4 أشهر)
            </span>
          ) : isPioneer ? (
            <span className="hidden sm:inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
              🌟 رائد
            </span>
          ) : isSubscribed ? (
            <span className="hidden sm:inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
              👑 مميز
            </span>
          ) : null}

          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </motion.button>

        {/* Popover Card */}
        <AnimatePresence>
          {isOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
              <motion.div
                ref={popoverRef}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[300px] sm:w-88 bg-slate-900/95 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl z-50 overflow-hidden text-right p-5 space-y-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black">
                      <Gem className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">محفظة نقاط الإنجاز</h4>
                      <p className="text-[10px] text-slate-400 font-bold">تُستخدم لفتح الدروس والأنشطة</p>
                    </div>
                  </div>

                  <div className="text-left">
                    <span className="text-lg font-black text-amber-400 block leading-tight">
                      {gemsBalance}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400">نقطة متاحة</span>
                  </div>
                </div>

                {/* Grace period reminder banner */}
                {isGracePeriodActive && (
                  <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 text-emerald-400 animate-pulse" />
                    <span className="leading-snug">
                      أول 4 أشهر مجاناً بالكامل (متبقي {gracePeriodRemainingDays} يوماً)! النقاط التي تكسبها تظل محفوظة لك دائماً.
                    </span>
                  </div>
                )}

                {/* Quick Actions Grid */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setIsGiftModalOpen(true);
                    }}
                    className="p-3 rounded-2xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 font-black text-xs transition-all flex flex-col items-center text-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    <Gift className="w-5 h-5 text-purple-400" />
                    <span>إهداء صديق</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setIsRedeemModalOpen(true);
                    }}
                    className="p-3 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-black text-xs transition-all flex flex-col items-center text-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    <Ticket className="w-5 h-5 text-cyan-400" />
                    <span>شحن كود نقاط</span>
                  </button>
                </div>

                {/* Referral Card */}
                <div 
                  onClick={() => {
                    setIsOpen(false);
                    setIsReferralModalOpen(true);
                  }}
                  className="bg-slate-950/80 hover:bg-slate-950 rounded-2xl p-3.5 border border-amber-500/20 hover:border-amber-500/40 transition-all cursor-pointer group space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1 group-hover:text-amber-300 transition-colors">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      دعوة الأصدقاء (+100 نقطة)
                    </span>
                    <span className="font-black text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-lg border border-amber-500/30 text-[10px]">
                      {referralCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={handleCopyReferral}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedReferral ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copiedReferral ? 'تم النسخ' : 'نسخ الرابط'}</span>
                    </button>
                    <button
                      onClick={handleWhatsAppReferral}
                      className="py-1.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      title="مشاركة عبر واتساب"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>واتساب</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 text-center font-medium pt-0.5">
                    انقر هنا لمتابعة إحصائيات الإحالات ووسام السفير 🌟
                  </p>
                </div>

                {/* Subscriptions Hub Link */}
                <button
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/subscriptions');
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-300" />
                    <span>إدارة الاشتراكات والرواد الأوائل</span>
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Modals */}
      {isGiftModalOpen && (
        <PointsGiftModal
          isOpen={isGiftModalOpen}
          onClose={() => setIsGiftModalOpen(false)}
          currentGems={gemsBalance}
          onGiftSuccess={() => refresh()}
          giftPoints={giftPoints}
          exportVoucher={exportVoucher}
        />
      )}

      {isRedeemModalOpen && (
        <RedeemPointVoucherModal
          isOpen={isRedeemModalOpen}
          onClose={() => setIsRedeemModalOpen(false)}
          onSuccess={() => refresh()}
          redeemPointVoucher={redeemPointVoucher}
        />
      )}

      {isReferralModalOpen && (
        <ReferralInviteModal
          isOpen={isReferralModalOpen}
          onClose={() => setIsReferralModalOpen(false)}
          referralCode={referralCode}
          currentGems={gemsBalance}
        />
      )}
    </>
  );
};
