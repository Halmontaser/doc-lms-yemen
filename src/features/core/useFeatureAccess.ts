import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import {
  FEATURES_UPDATED_EVENT,
  fetchResolvedFeatures,
  forceRefreshFeatures,
  getCachedFeatures,
  readDevFeatureOverride,
} from './featureController';
import { setFeatureEnabled, subscribeToFeatureChanges } from './featureManager';
import { evaluateFeatureAccess } from './resolver';
import type {
  FeatureAccessState,
  FeatureDecision,
  FeatureId,
  RedeemFeatureType,
  ResolvedFeature,
  ResolvedFeaturesMap,
} from './types';

function isFeatureRedeemedViaPoints(
  featureId: FeatureId,
  unlockedFeatures?: {
    classrooms?: string[];
    almotahib?: string[];
    bookAnswers?: string[];
    deeptutorUnits?: string[];
  }
): boolean {
  if (!unlockedFeatures) return false;
  const id = String(featureId);
  switch (id) {
    case 'deeptutor':
      return Boolean(unlockedFeatures.deeptutorUnits?.includes('deeptutor') || unlockedFeatures.deeptutorUnits?.includes('*'));
    case 'classroom':
      return Boolean(unlockedFeatures.classrooms?.includes('classroom') || unlockedFeatures.classrooms?.includes('*'));
    case 'almotahib':
      return Boolean(unlockedFeatures.almotahib?.includes('almotahib') || unlockedFeatures.almotahib?.includes('*'));
    case 'book-solutions':
      return Boolean(unlockedFeatures.bookAnswers?.includes('book-solutions') || unlockedFeatures.bookAnswers?.includes('*'));
    default:
      return false;
  }
}

export interface UseFeaturesMapReturn {
  features: ResolvedFeaturesMap;
  evaluate: (featureId: FeatureId) => FeatureDecision;
  loading: boolean;
  refresh: () => Promise<ResolvedFeaturesMap>;
}

export function useFeaturesMap(): UseFeaturesMapReturn {
  const auth = useOptionalAuth();
  const sub = useSubscription();

  const user = auth?.user ?? null;
  const profile = auth?.profile ?? null;
  const activeTenant = auth?.activeTenant ?? null;

  const userRole = String(
    profile?.role || user?.user_metadata?.role || (user as any)?.role || 'student'
  ).toLowerCase();
  const planId = sub.entitlements?.planId || (sub.isPioneer ? 'pioneer_annual' : 'free');
  const scopeKey = `${user?.id || 'anon'}:${userRole}:${activeTenant?.id || 'none'}:${planId}`;

  const [features, setFeatures] = useState<ResolvedFeaturesMap>(() => getCachedFeatures(scopeKey));
  const [loading, setLoading] = useState<boolean>(true);
  const [rev, setRev] = useState<number>(0);

  const loadFeatures = useCallback(
    async (force: boolean = false) => {
      try {
        const resolved = force
          ? await forceRefreshFeatures(user?.id, userRole, activeTenant?.id, planId)
          : await fetchResolvedFeatures(user?.id, userRole, activeTenant?.id, planId);
        setFeatures(resolved);
        return resolved;
      } finally {
        setLoading(false);
      }
    },
    [user?.id, userRole, activeTenant?.id, planId]
  );

  useEffect(() => {
    setFeatures(getCachedFeatures(scopeKey));
    void loadFeatures(false);
  }, [scopeKey, loadFeatures]);

  useEffect(() => {
    const unsubChanges = subscribeToFeatureChanges(() => {
      setRev((r) => r + 1);
    });

    const onUpdated = () => {
      setFeatures(getCachedFeatures(scopeKey));
      setRev((r) => r + 1);
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener(FEATURES_UPDATED_EVENT, onUpdated);
      return () => {
        unsubChanges();
        window.removeEventListener(FEATURES_UPDATED_EVENT, onUpdated);
      };
    }

    return unsubChanges;
  }, [scopeKey]);

  const evaluate = useCallback(
    (featureId: FeatureId): FeatureDecision => {
      void rev;
      const devOverride = readDevFeatureOverride(featureId);
      const base = evaluateFeatureAccess(
        featureId,
        features,
        {
          userRole,
          isPioneer: sub.isPioneer,
          isSubscribed: sub.isSubscribed,
          isGracePeriodActive: sub.isGracePeriodActive,
        },
        devOverride
      );

      if (
        base.state === 'locked' &&
        isFeatureRedeemedViaPoints(featureId, sub.entitlements?.unlockedFeatures)
      ) {
        return {
          ...base,
          state: 'enabled',
          isEnabled: true,
          isLocked: false,
          isHidden: false,
          source: 'subscription',
        };
      }

      return base;
    },
    [
      features,
      userRole,
      sub.isPioneer,
      sub.isSubscribed,
      sub.isGracePeriodActive,
      sub.entitlements?.unlockedFeatures,
      rev,
    ]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    const [resolved] = await Promise.all([loadFeatures(true), sub.refresh()]);
    return resolved;
  }, [loadFeatures, sub]);

  return {
    features,
    evaluate,
    loading,
    refresh,
  };
}

export interface UseFeatureAccessReturn {
  state: FeatureAccessState;
  isEnabled: boolean;
  isLocked: boolean;
  isHidden: boolean;
  feature: ResolvedFeature;
  unlockCost: number;
  canUnlockWithPoints: boolean;
  needsSubscriptionUpgrade: boolean;
  redeemFeatureType?: RedeemFeatureType;
  isGracePeriodActive: boolean;
  gemsBalance: number;
  redeem: (targetId?: string) => Promise<{ success: boolean; remainingGems?: number; error?: string }>;
  setEnabled: (enabled: boolean) => void;
  allFeatures: ResolvedFeaturesMap;
  loading: boolean;
  refresh: () => Promise<ResolvedFeaturesMap>;
}

export function useFeatureAccess(featureId: FeatureId): UseFeatureAccessReturn {
  const { features, evaluate, loading, refresh } = useFeaturesMap();
  const sub = useSubscription();

  const decision = useMemo(() => evaluate(featureId), [evaluate, featureId]);

  const canUnlockWithPoints =
    decision.isLocked &&
    decision.unlockCost > 0 &&
    Boolean(decision.redeemFeatureType) &&
    sub.gemsBalance >= decision.unlockCost;

  const needsSubscriptionUpgrade =
    decision.isLocked && decision.requiresSubscription && !sub.isSubscribed;

  const redeem = useCallback(
    async (targetId?: string) => {
      if (!decision.redeemFeatureType || decision.unlockCost <= 0) {
        return { success: false, error: 'هذه الميزة لا تدعم الفتح بالنقاط حالياً' };
      }
      const res = await sub.redeemFeature(
        decision.redeemFeatureType,
        targetId || String(featureId),
        decision.unlockCost
      );
      if (res.success) {
        await refresh();
      }
      return res;
    },
    [decision.redeemFeatureType, decision.unlockCost, featureId, sub, refresh]
  );

  const setEnabled = useCallback(
    (enabled: boolean) => {
      setFeatureEnabled(featureId, enabled);
    },
    [featureId]
  );

  return {
    state: decision.state,
    isEnabled: decision.isEnabled,
    isLocked: decision.isLocked,
    isHidden: decision.isHidden,
    feature: decision.feature,
    unlockCost: decision.unlockCost,
    canUnlockWithPoints,
    needsSubscriptionUpgrade,
    redeemFeatureType: decision.redeemFeatureType,
    isGracePeriodActive: sub.isGracePeriodActive,
    gemsBalance: sub.gemsBalance,
    redeem,
    setEnabled,
    allFeatures: features,
    loading,
    refresh,
  };
}
