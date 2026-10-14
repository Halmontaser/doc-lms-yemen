import React from 'react';
import { Sparkles, Clock, ShieldCheck, Zap, SlidersHorizontal, Gift, Award } from 'lucide-react';
import { motion } from 'motion/react';

interface GracePeriodBannerProps {
  isGracePeriod: boolean;
  remainingDays: number;
  isEnforced: boolean;
  onToggleEnforcement?: () => void;
}

export const GracePeriodBanner: React.FC<GracePeriodBannerProps> = ({
  isGracePeriod,
  remainingDays,
  isEnforced,
  onToggleEnforcement
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border border-emerald-500/30 p-5 sm:p-6 shadow-xl text-right"
      dir="rtl"
    >
      {/* Background ambient glow */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20 font-black">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-xs flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                فترة الإطلاق الترويجي (أول 4 أشهر مجاناً)
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold text-[11px] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                وصول كامل ومفتوح
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-white mt-1.5 leading-snug">
              {isGracePeriod ? (
                <>
                  جميع الدروس، الفصول التفاعلية، والحلول مفتوحة مجاناً!{' '}
                  <span className="text-emerald-400">متبقي {remainingDays} يوماً</span>
                </>
              ) : (
                <span className="text-amber-400">
                  تم تفعيل نظام النقاط والباقات (وضع الإلزام الفعلي نشط)
                </span>
              )}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              خلال فترة الإطلاق التجريبي (أول 4 أشهر)، لا يتم حظر أي طالب. يمكنك استكشاف جميع المواد وحل التمارين وجمع النقاط وتصديرها ككوبونات للأصدقاء بحرية تامة!
            </p>
          </div>
        </div>

        {onToggleEnforcement && (
          <div className="self-end md:self-center shrink-0">
            <button
              onClick={onToggleEnforcement}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border shadow-sm active:scale-95 ${
                isEnforced
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/30'
                  : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 border-white/10'
              }`}
              title="تغيير وضع التطبيق للمعاينة والاختبار"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isEnforced ? 'إيقاف الإلزام (العودة للترويجي)' : 'اختبار وضع الإلزام بالنقاط'}</span>
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};
