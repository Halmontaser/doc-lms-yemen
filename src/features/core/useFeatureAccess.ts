import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import {
  FEATURES_UPDATED_EVENT,
  fetchResolvedFeatures,
  forceRefreshFeatures,
  getCachedFeatures,
  readDevFeatureOverride,
} from './featureController';
import { featureConfigSyncClient } from './featureConfigSync';
import { setFeatureEnabled, subscribeToFeatureChanges } from './featureManager';
import { evaluateFeatureAccess } from './resolver';
import type {
  FeatureAccessState,
  FeatureDecision,
  FeatureId,
  FeatureStateSource,
  RedeemFeatureType,
  ResolvedFeature,
  ResolvedFeaturesMap,
} from './types';

function collectPointUnlockedFeatures(unlockedFeatures?: {
  classrooms?: string[];
  almotahib?: string[];
  bookAnswers?: string[];
  deeptutorUnits?: string[];
}): string[] {
  if (!unlockedFeatures) return [];
  const ids: string[] = [];
  if (unlockedFeatures.deeptutorUnits?.some((v) => v === 'deeptutor' || v === '*')) {
    ids.push('deeptutor');
  }
  if (unlockedFeatures.classrooms?.some((v) => v === 'classroom' || v === '*')) {
    ids.push('classroom');
  }
  if (unlockedFeatures.almotahib?.some((v) => v === 'almotahib' || v === '*')) {
    ids.push('almotahib');
  }
  if (unlockedFeatures.bookAnswers?.some((v) => v === 'book-solutions' || v === '*')) {
    ids.push('book-solutions');
  }
  return ids;
}

export interface UseFeaturesMapReturn {
  features: ResolvedFeaturesMap;
  evaluate: (featureId: FeatureId) => FeatureDecision;
  loading: boolean;
  refresh: () => Promise<ResolvedFeaturesMap>;
  subscription: ReturnType<typeof useSubscription>;
}

function useFeaturesMapInternal(enabled: boolean = true): UseFeaturesMapReturn {
  const auth = useOptionalAuth();
  const sub = useSubscription();

  const user = auth?.user ?? null;
  const profile = auth?.profile ?? null;
  const memberships = auth?.memberships ?? [];
  const activeTenant = auth?.activeTenant ?? null;

  const isMultiRoleSuperAdmin =
    String(profile?.role || '').toLowerCase() === 'super_admin' ||
    memberships.some((m) => String(m?.role || '').toLowerCase() === 'super_admin');

  const activeMembershipRole = activeTenant
    ? memberships.find((m) => m.tenant_id === activeTenant.id)?.role
    : memberships[0]?.role;

  // Never trust mutable user.user_metadata.role for authorization/feature checks
  const rawUserRole = isMultiRoleSuperAdmin
    ? 'super_admin'
    : String(activeMembershipRole || profile?.role || 'student').toLowerCase();
  const userRole = !rawUserRole || rawUserRole === 'authenticated' ? 'student' : rawUserRole;

  const planId = sub.entitlements?.planId || (sub.isPioneer ? 'pioneer_annual' : 'free');
  const isGuest = Boolean((auth as any)?.isGuest || user?.id === 'guest-student-session');
  const scopeKey = `${user?.id || 'anon'}:${userRole}:${activeTenant?.id || 'none'}:${planId}`;

  useEffect(() => {
    if (!enabled) return undefined;
    featureConfigSyncClient.setContext({
      userId: user?.id || null,
      userRole,
      tenantId: activeTenant?.id || null,
      planId,
      isGuest,
    });
    const stop = featureConfigSyncClient.start();
    return () => {
      stop();
    };
  }, [enabled, user?.id, userRole, activeTenant?.id, planId, isGuest]);

  const [features, setFeatures] = useState<ResolvedFeaturesMap>(() => getCachedFeatures(scopeKey));
  const [loading, setLoading] = useState<boolean>(enabled);
  const [rev, setRev] = useState<number>(0);

  const loadFeatures = useCallback(
    async (force: boolean = false) => {
      try {
        return force
          ? await forceRefreshFeatures(user?.id, userRole, activeTenant?.id, planId)
          : await fetchResolvedFeatures(user?.id, userRole, activeTenant?.id, planId);
      } catch {
        return getCachedFeatures(scopeKey);
      }
    },
    [user?.id, userRole, activeTenant?.id, planId, scopeKey]
  );

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    setFeatures(getCachedFeatures(scopeKey));

    void (async () => {
      const resolved = await loadFeatures(false);
      if (!cancelled) {
        setFeatures(resolved);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, scopeKey, loadFeatures]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const unsubChanges = subscribeToFeatureChanges(() => {
      setRev((r) => r + 1);
    });

    const onUpdated = () => {
      const scoped = getCachedFeatures(scopeKey);
      setFeatures(scoped);
      void (async () => {
        const resolved = await loadFeatures(false);
        if (!cancelled) {
          setFeatures(resolved);
          setRev((r) => r + 1);
        }
      })();
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener(FEATURES_UPDATED_EVENT, onUpdated);
      return () => {
        cancelled = true;
        unsubChanges();
        window.removeEventListener(FEATURES_UPDATED_EVENT, onUpdated);
      };
    }

    return () => {
      cancelled = true;
      unsubChanges();
    };
  }, [enabled, scopeKey, loadFeatures]);

  const pointUnlockedFeatureIds = useMemo(
    () => collectPointUnlockedFeatures(sub.entitlements?.unlockedFeatures),
    [sub.entitlements?.unlockedFeatures]
  );

  const evaluate = useCallback(
    (featureId: FeatureId): FeatureDecision => {
      void rev;
      const devOverride = readDevFeatureOverride(featureId);
      return evaluateFeatureAccess(
        featureId,
        features,
        {
          userRole,
          isPioneer: sub.isPioneer,
          isSubscribed: sub.isSubscribed,
          isGracePeriodActive: sub.isGracePeriodActive,
          pointUnlockedFeatureIds,
        },
        devOverride
      );
    },
    [
      features,
      userRole,
      sub.isPioneer,
      sub.isSubscribed,
      sub.isGracePeriodActive,
      pointUnlockedFeatureIds,
      rev,
    ]
  );

  const { refresh: refreshSubscription, redeemFeature: redeemSubscriptionFeature } = sub;

  const refresh = useCallback(async () => {
    setLoading(true);
    const [resolved] = await Promise.all([
      loadFeatures(true),
      refreshSubscription(),
      featureConfigSyncClient.syncNow({ force: true }),
    ]);
    setFeatures(resolved);
    setLoading(false);
    return resolved;
  }, [loadFeatures, refreshSubscription]);

  return useMemo(
    () => ({
      features,
      evaluate,
      loading,
      refresh,
      subscription: sub,
    }),
    [features, evaluate, loading, refresh, sub]
  );
}

const FeaturesContext = createContext<UseFeaturesMapReturn | null>(null);

export const FeaturesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useFeaturesMapInternal(true);
  return React.createElement(FeaturesContext.Provider, { value }, children);
};

export function useFeaturesMap(): UseFeaturesMapReturn {
  const shared = useContext(FeaturesContext);
  const standalone = useFeaturesMapInternal(shared === null);
  return shared ?? standalone;
}

export interface UseFeatureAccessReturn {
  state: FeatureAccessState;
  stateSource?: FeatureStateSource;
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
  const { features, evaluate, loading, refresh, subscription: sub } = useFeaturesMap();
  const { redeemFeature: redeemSubscriptionFeature } = sub;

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
      const res = await redeemSubscriptionFeature(
        decision.redeemFeatureType,
        targetId || String(featureId),
        decision.unlockCost
      );
      if (res.success) {
        await refresh();
      }
      return res;
    },
    [decision.redeemFeatureType, decision.unlockCost, featureId, redeemSubscriptionFeature, refresh]
  );

  const setEnabled = useCallback(
    (enabled: boolean) => {
      setFeatureEnabled(featureId, enabled);
    },
    [featureId]
  );

  return {
    state: decision.state,
    stateSource: decision.stateSource,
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
