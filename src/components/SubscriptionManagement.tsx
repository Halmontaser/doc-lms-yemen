import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../hooks/useSubscription';
import { PioneerBanner } from './Subscription/PioneerBanner';
import { GracePeriodBanner } from './Subscription/GracePeriodBanner';
import { YemenPaymentGuideCard } from './Subscription/YemenPaymentGuideCard';
import { ReferralRewardsCard } from './Subscription/ReferralRewardsCard';
import { SuperadminPlansStudio } from './Subscription/SuperadminPlansStudio';
import AiBillingAdmin from './Billing/AiBillingAdmin';
import { PointsGiftModal } from './Points/PointsGiftModal';
import { RedeemPointVoucherModal } from './Points/RedeemPointVoucherModal';
import {
  CreditCard, CheckCircle2, Clock, AlertCircle, Loader2, Plus, X,
  Gem, Gift, Sparkles, Send, ShieldCheck, Zap, ArrowRight, BookOpen,
  Award, Trophy, Check, Sliders, Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { isMobileApp } from '../lib/mobileBridge';
import confetti from 'canvas-confetti';

export const SubscriptionManagement: React.FC = () => {
  const { user, activeTenant } = useAuth();
  const {
    entitlements,
    plans,
    loading,
    isSubscribed,
    isPioneer,
    isSchoolSubscriber,
    gemsBalance,
    trafficPriority,
    isEnforcementActive,
    isGracePeriodActive,
    gracePeriodRemainingDays,
    toggleEnforcement,
    giftPoints,
    exportVoucher,
    redeemPointVoucher,
    redeemSubVoucher,
    refresh
  } = useSubscription();

  const [billingCycle, setBillingCycle] = useState<'term' | 'annual'>('term');
  const [currency, setCurrency] = useState<'YER' | 'USD'>('YER');
  const [subVoucherCode, setSubVoucherCode] = useState('');
  const [subVoucherLoading, setSubVoucherLoading] = useState(false);
  const [subVoucherMsg, setSubVoucherMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [isRedeemPointsModalOpen, setIsRedeemPointsModalOpen] = useState(false);

  // Superadmin view mode toggle
  const isSuperAdmin = user?.role === 'super_admin' || (activeTenant as any)?.role === 'super_admin' || (typeof localStorage !== 'undefined' && localStorage.getItem('lms_dev_superadmin') === 'true');
  const [viewMode, setViewMode] = useState<'user' | 'admin'>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('tab=admin')) {
      return 'admin';
    }
    return 'user';
  });

  const handleRedeemSubscriptionCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subVoucherCode.trim()) return;

    setSubVoucherLoading(true);
    setSubVoucherMsg(null);
    try {
      const res = await redeemSubVoucher(subVoucherCode.trim());
      if (res.success) {
        setSubVoucherMsg({ type: 'success', text: `تم تفعيل ${res.planName} بنجاح حتى ${new Date(res.expiresAt || '').toLocaleDateString('ar-YE')}! 🎉` });
        confetti({ particleCount: 70, spread: 80 });
        setSubVoucherCode('');
        refresh();
      } else {
        setSubVoucherMsg({ type: 'error', text: res.error || 'كود الاشتراك غير صالح أو تم استخدامه' });
      }
    } catch (err: any) {
      setSubVoucherMsg({ type: 'error', text: err.message || 'حدث خطأ أثناء التفعيل' });
    } finally {
      setSubVoucherLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center" dir="rtl">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-400 font-bold">جارٍ تحميل بيانات الاشتراك ومحفظة النقاط...</p>
      </div>
    );
  }

  // If superadmin in admin mode, show the full configuration studio
  if (viewMode === 'admin' && isSuperAdmin) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
        <SuperadminPlansStudio onBackToUserView={() => setViewMode('user')} />
        <AiBillingAdmin />
      </div>
    );
  }

  // Filter plans based on cycle toggle (free, term, annual, school)
  const displayPlans = plans.filter(p => {
    if (p.id === 'pioneer_annual') return false; // Show in dedicated banner
    if (p.billing_cycle === 'free') return true;
    if (p.billing_cycle === billingCycle) return true;
    if (p.is_school_plan) return true;
    return false;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
      {/* 0. Superadmin Switch Bar */}
      {isSuperAdmin && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-indigo-950/70 border border-indigo-500/30 rounded-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-white text-sm">لوحة تحكم المدير العام (Superadmin Controls)</h4>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-black px-2 py-0.5 rounded-full border border-indigo-500/30">
                  Admin
                </span>
              </div>
              <p className="text-xs text-slate-400">
                يمكنك التبديل إلى استوديو إعداد وتخصيص باقات الاشتراك، أسعار الريال/الدولار، ومصفوفة النقاط.
              </p>
            </div>
          </div>

          <button
            onClick={() => setViewMode('admin')}
            className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-2xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>فتح استوديو إدارة الخطط والنقاط ⚙️</span>
          </button>
        </div>
      )}

      {/* 1. Header & Quick Overview */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>باقات التفوق والاشتراكات التعليمية</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">إدارة الاشتراكات ومحفظة النقاط</h1>
        </div>

        {/* Currency Toggle (Web only — mobile store apps operate Free/Points/School access per Apple 3.1.1) */}
        {!isMobileApp() && (
          <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-white/10 rounded-2xl">
            <button
              onClick={() => setCurrency('YER')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                currency === 'YER' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              ريال يمني (YER)
            </button>
            <button
              onClick={() => setCurrency('USD')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                currency === 'USD' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              دولار (USD)
            </button>
          </div>
        )}
      </div>

      {/* 2. Promotional Grace Period Banner (First 4 Months) */}
      <GracePeriodBanner
        isGracePeriod={isGracePeriodActive}
        remainingDays={gracePeriodRemainingDays}
        isEnforced={isEnforcementActive}
        onToggleEnforcement={toggleEnforcement}
      />

      {/* 3. Pioneer 5000 Early Adopter Banner */}
      <PioneerBanner
        isPioneer={isPioneer}
        pioneerNumber={entitlements?.pioneerNumber}
        onExplorePlans={() => {
          document.getElementById('plans-comparison-grid')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* 3. Active Subscription Card & Points Wallet */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Plan Card */}
        <div className="lg:col-span-2 bg-slate-900 rounded-3xl border border-white/10 p-6 relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-bold">الخطة المفعلة حالياً:</span>
                  <h3 className="text-xl font-black text-white">{entitlements?.planName}</h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {trafficPriority === 'vip' && (
                  <span className="px-3 py-1 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-400" />
                    مسار إنترنت VIP فائق
                  </span>
                )}
                {trafficPriority === 'high' && (
                  <span className="px-3 py-1 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-emerald-400" />
                    مسار إنترنت ذو أولوية
                  </span>
                )}
                <span className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                  isSubscribed ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-slate-800 text-slate-400 border border-slate-700"
                )}>
                  {isSubscribed ? 'نشط ومفعل' : 'مجاني'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/5 text-xs text-slate-300">
              {isSchoolSubscriber && (
                <p className="text-cyan-300 font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  مشمول باشتراك مدرستك المعتمدة: {entitlements?.schoolName || 'مدرستك'}
                </p>
              )}
              {entitlements?.endDate && (
                <p className="flex items-center gap-1.5 text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  صلاحية الاشتراك سارية حتى: <strong className="text-white">{new Date(entitlements.endDate).toLocaleDateString('ar-YE')}</strong>
                </p>
              )}
              <p className="text-slate-400 leading-relaxed">
                {isSubscribed
                  ? 'تتمتع بحق الوصول الكامل والشامل لكافة المناهج الدراسية، الفصول الافتراضية، بنك اختبارات المتأهب، وحلول كتب الوزارة.'
                  : 'يمكنك فتح الدروس اللاحقة والاختبارات المتقدمة إما عبر باقات الترم والسنوي، أو مجاناً باستبدال نقاط المذاكرة!'}
              </p>
            </div>
          </div>

          <div className="pt-5 mt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>الدروس المفتوحة بالنقاط:</span>
              <span className="font-bold text-emerald-400">{entitlements?.unlockedLessons?.length || 0} درساً</span>
            </div>
            {!isSubscribed && !isMobileApp() && (
              <button
                onClick={() => document.getElementById('plans-comparison-grid')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all shadow-md shadow-emerald-600/20"
              >
                ترقية الاشتراك الآن 🚀
              </button>
            )}
          </div>
        </div>

        {/* Points Wallet & P2P Trading */}
        <div className="bg-slate-900 rounded-3xl border border-white/10 p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                <Gem className="w-5 h-5 text-cyan-400" />
              </div>
              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                محفظة الإنجاز
              </span>
            </div>

            <span className="text-xs text-slate-400 font-bold block">رصيد نقاطك وجواهرك:</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl sm:text-4xl font-black text-amber-400">{gemsBalance.toLocaleString()}</span>
              <span className="text-xs text-slate-400 font-bold">نقطة إنجاز 💎</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              تكتسب النقاط من حل التمارين وإتمام الدروس لفتح الأنشطة الإضافية مجاناً، أو مشاركتها مع الزملاء.
            </p>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/5">
            <button
              onClick={() => setIsGiftModalOpen(true)}
              className="w-full py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Gift className="w-4 h-4" />
              <span>{isMobileApp() ? 'إهداء نقاط لزميل' : 'إهداء نقاط أو توليد كرت شحن'}</span>
            </button>
            <button
              onClick={() => setIsRedeemPointsModalOpen(true)}
              className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Gem className="w-4 h-4 text-cyan-400" />
              <span>{isMobileApp() ? 'تفعيل رمز نقاط مجاني' : 'شحن كرت أو كود نقاط'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Referral Rewards Card (+100 / +50 Win-Win) */}
      <ReferralRewardsCard referralCode={entitlements?.referralCode} />

      {/* 5. School / Institutional Code Activation */}
      <div className="bg-slate-900 rounded-3xl border border-white/10 p-6 shadow-xl text-right space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white">
              {isMobileApp() ? 'هل لديك رمز وصول من مدرستك؟' : 'هل اشتريت كرت شحن اشتراك من مكتبتك أو مدرستك؟'}
            </h3>
            <p className="text-xs text-slate-400">
              {isMobileApp() ? 'أدخل رمز التفويض المدرسي لربط حسابك بمزايا مدرستك المعتمدة' : 'أدخل كود كرت الاشتراك لتفعيل باقة الترم أو السنوية فورياً'}
            </p>
          </div>
        </div>

        {subVoucherMsg && (
          <div className={`p-3.5 rounded-xl text-xs font-bold border flex items-center gap-2 ${
            subVoucherMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}>
            {subVoucherMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{subVoucherMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleRedeemSubscriptionCode} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={subVoucherCode}
            onChange={(e) => setSubVoucherCode(e.target.value.toUpperCase())}
            placeholder="مثال: SUB-TERM-8924 أو كود البطاقة"
            className="flex-1 font-mono tracking-wider text-center text-sm font-black px-4 py-3 rounded-2xl bg-slate-950 border border-white/10 text-emerald-400 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 uppercase"
          />
          <button
            type="submit"
            disabled={subVoucherLoading || !subVoucherCode.trim()}
            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs transition-all shrink-0 flex items-center justify-center gap-2"
          >
            {subVoucherLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
              <>
                <Check className="w-4 h-4" />
                <span>تفعيل كرت الاشتراك</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* 6. Subscription Plans Comparison Grid & 7. Bank Transfer Guide (Web only per Apple 3.1.1 & Play Billing) */}
      {!isMobileApp() && (
        <>
          <div id="plans-comparison-grid" className="space-y-6 pt-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white">اختر الباقة المناسبة لمسيرتك التعليمية</h2>
                <p className="text-xs text-slate-400 mt-1">توفير شامل، أستاذك الخصوصي ومعملك المتكامل في بيتك</p>
              </div>

              {/* Billing Cycle Switcher */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-white/10 rounded-2xl">
                <button
                  onClick={() => setBillingCycle('term')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                    billingCycle === 'term' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  فصلي (ترم كامل)
                </button>
                <button
                  onClick={() => setBillingCycle('annual')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                    billingCycle === 'annual' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  سنوي (عام دراسي كامل - وفر 35%)
                </button>
              </div>
            </div>

            {/* Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {displayPlans.map((plan) => {
                const isCurrent = entitlements?.planId === plan.id;
                const priceDisplay = currency === 'YER'
                  ? `${plan.price_yer.toLocaleString()} ريال`
                  : `$${plan.price_usd}`;

                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "bg-slate-900/90 rounded-3xl border-2 p-6 flex flex-col justify-between transition-all relative overflow-hidden",
                      plan.id === 'annual_pro'
                        ? "border-amber-500/80 bg-slate-900"
                        : plan.id === 'term_pass'
                        ? "border-indigo-500/80 shadow-xl shadow-indigo-500/10"
                        : "border-white/10 hover:border-white/20"
                    )}
                  >
                    {plan.badge_text && (
                      <div className="absolute top-4 left-4 px-3 py-1 rounded-full text-[10px] font-black bg-white/10 text-white border border-white/10">
                        {plan.badge_text}
                      </div>
                    )}

                    <div>
                      <h4 className="text-lg font-black text-white mt-1 mb-2">{plan.name_ar}</h4>
                      <div className="flex items-baseline gap-1.5 mb-5">
                        <span className="text-2xl sm:text-3xl font-black text-white">{priceDisplay}</span>
                        <span className="text-xs text-slate-400 font-bold">
                          {plan.billing_cycle === 'term' ? '/ فصل دراسي' : plan.billing_cycle === 'annual' ? '/ عام كامل' : 'دائماً'}
                        </span>
                      </div>

                      {/* Features List */}
                      <ul className="space-y-3 mb-8 border-t border-white/5 pt-4 text-right">
                        {(plan.features || []).map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-white/5">
                      {isCurrent ? (
                        <div className="w-full py-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-black text-center flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>باقتك الحالية المفعلة</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            document.getElementById('yemen-payment-guide')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className={cn(
                            "w-full py-3.5 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2",
                            plan.id === 'annual_pro'
                              ? "bg-amber-500 hover:bg-amber-400 text-white"
                              : plan.id === 'term_pass'
                              ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                              : "bg-white/10 hover:bg-white/15 text-white"
                          )}
                        >
                          <span>الاشتراك عبر التحويل البنكي 🇾🇪</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7. Yemen Payment Guide Card */}
          <div id="yemen-payment-guide">
            <YemenPaymentGuideCard />
          </div>
        </>
      )}

      {/* Modals */}
      <PointsGiftModal
        isOpen={isGiftModalOpen}
        onClose={() => setIsGiftModalOpen(false)}
        currentGems={gemsBalance}
        onGiftSuccess={refresh}
        giftPoints={giftPoints}
        exportVoucher={exportVoucher}
      />

      <RedeemPointVoucherModal
        isOpen={isRedeemPointsModalOpen}
        onClose={() => setIsRedeemPointsModalOpen(false)}
        onSuccess={refresh}
        redeemPointVoucher={redeemPointVoucher}
      />
    </div>
  );
};
