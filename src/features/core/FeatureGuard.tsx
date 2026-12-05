import React, { useContext, useState } from 'react';
import { UNSAFE_NavigationContext } from 'react-router-dom';
import {
  ShieldAlert,
  ArrowRight,
  LayoutDashboard,
  Lock,
  Sparkles,
  Crown,
  Loader2,
} from 'lucide-react';
import { FeatureId } from './types';
import { useFeatureAccess } from './useFeatureAccess';
import { getFeatureManifest } from './featureManager';

interface FeatureGuardProps {
  feature?: FeatureId;
  featureId?: FeatureId;
  children?: React.ReactNode;
  fallback?: React.ReactNode;
  lockedFallback?: React.ReactNode;
  showDisabledNotice?: boolean;
  mode?: 'page' | 'inline';
}

export const FeatureGuard: React.FC<FeatureGuardProps> = ({
  feature,
  featureId,
  children,
  fallback,
  lockedFallback,
  showDisabledNotice = true,
  mode = 'page',
}) => {
  const targetId = feature || featureId || 'study-party';
  const {
    state,
    feature: resolvedFeature,
    unlockCost,
    canUnlockWithPoints,
    needsSubscriptionUpgrade,
    redeemFeatureType,
    gemsBalance,
    redeem,
  } = useFeatureAccess(targetId);

  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Safe navigation without conditional/try-catch hook calls; degrades gracefully outside Router context
  const navigationContext = useContext(UNSAFE_NavigationContext);
  const navigate = (to: any) => {
    const navigator = navigationContext?.navigator;
    if (navigator) {
      if (typeof to === 'number') {
        navigator.go(to);
      } else {
        navigator.push(to);
      }
      return;
    }
    if (typeof window !== 'undefined') {
      if (typeof to === 'number') {
        window.history?.go(to);
      } else if (window.location?.protocol === 'file:') {
        window.location.hash = String(to);
      } else if (window.location) {
        window.location.href = String(to);
      }
    }
  };

  if (state === 'enabled') {
    return <>{children}</>;
  }

  const manifest = getFeatureManifest(targetId);
  const featureName = resolvedFeature?.nameAr || manifest?.nameAr || manifest?.name || String(targetId);
  const featureDescription =
    resolvedFeature?.descriptionAr ||
    manifest?.descriptionAr ||
    'قم بترقية باقتك أو استخدم نقاط المذاكرة لفتح هذه الميزة والاستفادة منها.';

  if (state === 'hidden') {
    if (fallback) {
      return <>{fallback}</>;
    }
    if (!showDisabledNotice) {
      return null;
    }

    return (
      <div
        className={
          mode === 'inline'
            ? 'flex items-center justify-center p-4 text-right'
            : 'min-h-[60vh] flex items-center justify-center p-6 text-right'
        }
        dir="rtl"
      >
        <div className="max-w-md w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-8 text-center shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h3 className="text-xl font-black text-slate-900 dark:text-white">الميزة غير مفعّلة حالياً</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              تم تعطيل ميزة{' '}
              <strong className="text-amber-700 dark:text-amber-300 font-bold">"{featureName}"</strong> في هذا الإعداد أو عبر سياسات المنصة.
            </p>
          </div>

          {mode !== 'inline' && (
            <div className="flex gap-3 justify-center pt-2">
              <button
                onClick={() => navigate(-1)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الرجوع للصفحة السابقة</span>
              </button>
              <button
                onClick={() => navigate('/')}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>لوحة التحكم الرئيسية</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // state === 'locked'
  if (lockedFallback) {
    return <>{lockedFallback}</>;
  }
  if (fallback) {
    return <>{fallback}</>;
  }
  if (!showDisabledNotice) {
    return null;
  }

  const handlePointsUnlock = async () => {
    if (!canUnlockWithPoints || unlocking) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await redeem();
      if (!res.success) {
        setUnlockError(res.error || 'تعذر فتح الميزة بالنقاط حالياً');
      }
    } catch (err: any) {
      setUnlockError(err?.message || 'حدث خطأ أثناء استبدال النقاط');
    } finally {
      setUnlocking(false);
    }
  };

  const showPointsAction = unlockCost > 0 && Boolean(redeemFeatureType);
  const showUpgradeAction = needsSubscriptionUpgrade || Boolean(resolvedFeature?.requiresSubscription);

  return (
    <div
      className={
        mode === 'inline'
          ? 'flex items-center justify-center p-4 text-right'
          : 'min-h-[60vh] flex items-center justify-center p-6 text-right'
      }
      dir="rtl"
    >
      <div className="max-w-lg w-full bg-white dark:bg-slate-900/95 border border-amber-500/30 rounded-3xl p-8 text-center shadow-2xl space-y-6 relative overflow-hidden">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold">
            <span>🔒 ميزة مميزة مقفلة</span>
          </div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">{featureName}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{featureDescription}</p>
        </div>

        {unlockError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold">
            {unlockError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
          {showPointsAction && (
            <button
              onClick={handlePointsUnlock}
              disabled={!canUnlockWithPoints || unlocking}
              className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:!text-slate-600 dark:disabled:!text-slate-400 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {unlocking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {canUnlockWithPoints
                  ? `فتح بـ ${unlockCost} 💎`
                  : `تحتاج ${unlockCost} 💎 (رصيدك ${gemsBalance})`}
              </span>
            </button>
          )}

          {showUpgradeAction && (
            <button
              onClick={() => navigate('/subscriptions')}
              className="px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>ترقية الاشتراك</span>
            </button>
          )}

          {!showPointsAction && !showUpgradeAction && (
            <div className="w-full p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-xs font-bold text-slate-700 dark:text-slate-300">
              هذه الميزة مقفلة حالياً من إدارة المنصة. تواصل مع إدارة مدرستك أو الدعم لتفعيلها.
            </div>
          )}
        </div>

        {mode !== 'inline' && (
          <div className="flex gap-3 justify-center pt-2 border-t border-slate-200 dark:border-slate-800/80">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الرجوع</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>لوحة التحكم</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
