import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { featureConfigSyncClient } from './featureConfigSync';
import type { FeatureAccessState, FeatureDecision, FeatureId, FeatureStateSource } from './types';
import type {
  FeatureConfigSyncSnapshot,
  UiSettingKey,
  UiSettingsCore,
  UserUiMetadataPayload,
} from './uiSettings.types';
import { useFeatureAccess, useFeaturesMap } from './useFeatureAccess';

export interface UseDynamicFeatureResult {
  featureId: FeatureId;
  state: FeatureAccessState;
  isEnabled: boolean;
  isLocked: boolean;
  isHidden: boolean;
  isVisible: boolean;
  canInteract: boolean;
  isCore: boolean;
  unlockCost: number;
  requiresSubscription: boolean;
  canUnlockWithPoints: boolean;
  needsSubscriptionUpgrade: boolean;
  reasonAr: string;
  source?: FeatureStateSource;
  loading: boolean;
  gemsBalance: number;
  unlock: (targetId?: string) => Promise<{ success: boolean; remainingGems?: number; error?: string }>;
  refresh: () => Promise<void>;
}

/**
 * Ergonomic dynamic feature hook exposing complete visibility, interaction, pricing, and unlock helpers.
 */
export function useDynamicFeature(featureId: FeatureId): UseDynamicFeatureResult {
  const access = useFeatureAccess(featureId);

  const reasonAr = useMemo(() => {
    if (access.isHidden) return 'هذه الميزة غير متاحة حالياً من إدارة المنصة.';
    if (access.isLocked) {
      if (access.unlockCost > 0 && access.needsSubscriptionUpgrade) {
        return `افتح الميزة بـ ${access.unlockCost} نقطة إنجاز أو عبر الاشتراك المميز.`;
      }
      if (access.unlockCost > 0) {
        return `مقفلة — تتطلب ${access.unlockCost} نقطة إنجاز للفتح.`;
      }
      return 'مقفلة — تتطلب ترقية الباقة للوصول.';
    }
    return '';
  }, [access.isHidden, access.isLocked, access.unlockCost, access.needsSubscriptionUpgrade]);

  const refresh = useCallback(async () => {
    await Promise.all([access.refresh(), featureConfigSyncClient.syncNow({ force: true })]);
  }, [access]);

  return useMemo(
    () => ({
      featureId,
      state: access.state,
      isEnabled: access.isEnabled,
      isLocked: access.isLocked,
      isHidden: access.isHidden,
      isVisible: !access.isHidden,
      canInteract: access.isEnabled,
      isCore: access.feature.isCore,
      unlockCost: access.unlockCost,
      requiresSubscription: access.feature.requiresSubscription,
      canUnlockWithPoints: access.canUnlockWithPoints,
      needsSubscriptionUpgrade: access.needsSubscriptionUpgrade,
      reasonAr,
      source: access.stateSource,
      loading: access.loading,
      gemsBalance: access.gemsBalance,
      unlock: access.redeem,
      refresh,
    }),
    [featureId, access, reasonAr, refresh]
  );
}

/**
 * Multi-feature batch hook to control dashboards and toolbars without repeated boilerplate.
 */
export function useDynamicFeatures<T extends readonly FeatureId[]>(featureIds: T) {
  const { evaluate, refresh: refreshFeatures, loading } = useFeaturesMap();

  const decisions = useMemo(() => {
    const record = {} as Record<T[number], FeatureDecision>;
    for (const id of featureIds) {
      record[id as T[number]] = evaluate(id);
    }
    return record;
  }, [evaluate, featureIds]);

  const visibleIds = useMemo(
    () => featureIds.filter((id) => !decisions[id as T[number]]?.isHidden),
    [featureIds, decisions]
  );

  const isEnabled = useCallback((id: T[number]) => Boolean(decisions[id]?.isEnabled), [decisions]);
  const isLocked = useCallback((id: T[number]) => Boolean(decisions[id]?.isLocked), [decisions]);
  const isHidden = useCallback((id: T[number]) => Boolean(decisions[id]?.isHidden), [decisions]);

  const refresh = useCallback(async () => {
    await Promise.all([refreshFeatures(), featureConfigSyncClient.syncNow({ force: true })]);
  }, [refreshFeatures]);

  return {
    decisions,
    visibleIds,
    isEnabled,
    isLocked,
    isHidden,
    loading,
    refresh,
  };
}

export function useFeatureSyncSnapshot(): FeatureConfigSyncSnapshot {
  return useSyncExternalStore(
    featureConfigSyncClient.subscribe,
    featureConfigSyncClient.getSnapshot,
    featureConfigSyncClient.getSnapshot
  );
}

/**
 * Reactive global + role + per-user merged UI settings hook backed by FrontendFeatureConfigSyncClient.
 */
export function useUiSettings() {
  const snapshot = useFeatureSyncSnapshot();
  const refresh = useCallback(async () => {
    return featureConfigSyncClient.syncNow({ force: true });
  }, []);

  return useMemo(
    () => ({
      settings: snapshot.uiSettings,
      globalSettings: snapshot.globalUiSettings,
      userMetadata: snapshot.userMetadata,
      version: snapshot.version,
      updatedAt: snapshot.updatedAt,
      source: snapshot.source,
      refresh,
    }),
    [snapshot, refresh]
  );
}

/**
 * Fine-grained selector hook returning a single effective UI setting key cleanly.
 */
export function useUiSetting<K extends UiSettingKey>(
  key: K,
  fallback?: UiSettingsCore[K]
): UiSettingsCore[K] {
  const value = useSyncExternalStore(
    featureConfigSyncClient.subscribe,
    () => featureConfigSyncClient.getUiSettingValue(key, fallback),
    () => featureConfigSyncClient.getUiSettingValue(key, fallback)
  );
  return value;
}

/**
 * Per-user UI preference metadata controller (persists via user_learning_preferences + compact user_metadata).
 */
export function useUserUiMetadata() {
  const snapshot = useFeatureSyncSnapshot();
  const [saving, setSaving] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [localOnly, setLocalOnly] = useState(false);

  const updateMetadata = useCallback(async (patch: UserUiMetadataPayload) => {
    setSaving(true);
    setLastError(null);
    try {
      const res = await featureConfigSyncClient.updateUserMetadata(patch, { reset: false });
      setLocalOnly(res.localOnly);
      if (!res.success && res.error) {
        setLastError(res.error);
      }
      return res;
    } finally {
      setSaving(false);
    }
  }, []);

  const resetMetadata = useCallback(async () => {
    setSaving(true);
    setLastError(null);
    try {
      const res = await featureConfigSyncClient.updateUserMetadata({}, { reset: true });
      setLocalOnly(res.localOnly);
      if (!res.success && res.error) {
        setLastError(res.error);
      }
      return res;
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    metadata: snapshot.userMetadata,
    effectiveSettings: snapshot.uiSettings,
    saving,
    localOnly,
    error: lastError,
    updateMetadata,
    resetMetadata,
  };
}

/**
 * Combined controller pairing Feature Manager permission state with a dynamic UI setting key.
 */
export function useFeatureControlledUi<K extends UiSettingKey>(
  featureId: FeatureId,
  settingKey?: K
) {
  const feature = useDynamicFeature(featureId);
  const uiValue = useUiSetting(
    (settingKey || 'animationsMode') as K,
    undefined
  ) as K extends UiSettingKey ? UiSettingsCore[K] : undefined;

  return useMemo(
    () => ({
      shouldRender: feature.isVisible,
      isInteractive: feature.isEnabled,
      isLocked: feature.isLocked,
      feature,
      uiValue: settingKey ? uiValue : undefined,
      lockBadgeText: feature.isLocked
        ? feature.unlockCost > 0
          ? `${feature.unlockCost} نقطة`
          : 'مميز'
        : null,
    }),
    [feature, settingKey, uiValue]
  );
}
