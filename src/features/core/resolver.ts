import { DEFAULT_RESOLVED_FEATURES, FEATURES_CONFIG } from './features.config';
import {
  FeatureAccessState,
  FeatureCategory,
  FeatureDecision,
  FeatureDecisionSource,
  FeatureEvaluationContext,
  FeatureId,
  FeatureStateSource,
  RedeemFeatureType,
  ResolvedFeature,
  ResolvedFeaturesMap,
} from './types';

export const FEATURE_REDEEM_TYPE_MAP: Partial<Record<FeatureId, RedeemFeatureType>> = Object.values(
  FEATURES_CONFIG
).reduce((acc, cfg) => {
  if (cfg.redeemFeatureType) {
    acc[cfg.id] = cfg.redeemFeatureType;
  }
  return acc;
}, {} as Partial<Record<FeatureId, RedeemFeatureType>>);

const VALID_STATES = new Set<FeatureAccessState>(['enabled', 'locked', 'hidden']);
const VALID_CATEGORIES = new Set<FeatureCategory>([
  'social',
  'ai',
  'content',
  'collaboration',
  'gamification',
  'analytics',
]);
const VALID_STATE_SOURCES = new Set<FeatureStateSource>([
  'super_admin',
  'override',
  'plan',
  'global',
  'point_unlock',
  'default',
]);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

export function normalizeUuid(val: unknown): string | null {
  return isUuid(val) ? val.trim() : null;
}

export function isValidFeatureState(val: unknown): val is FeatureAccessState {
  return typeof val === 'string' && VALID_STATES.has(val as FeatureAccessState);
}

export function validateFeatureUpdates(updates: {
  global_state?: unknown;
  unlock_cost_gems?: unknown;
  plan_access_map?: unknown;
}): { ok: true; error?: never } | { ok: false; error: string } {
  if (updates.global_state !== undefined && !isValidFeatureState(updates.global_state)) {
    return { ok: false, error: 'حالة غير صالحة للميزة' };
  }
  if (updates.unlock_cost_gems !== undefined) {
    const cost = Number(updates.unlock_cost_gems);
    if (!Number.isFinite(cost) || cost < 0) {
      return { ok: false, error: 'تكلفة الفتح بالنقاط غير صالحة' };
    }
  }
  if (updates.plan_access_map !== undefined) {
    if (
      updates.plan_access_map === null ||
      typeof updates.plan_access_map !== 'object' ||
      Array.isArray(updates.plan_access_map)
    ) {
      return { ok: false, error: 'صيغة مصفوفة الباقات (plan_access_map) غير صالحة' };
    }
    for (const [planKey, planVal] of Object.entries(updates.plan_access_map)) {
      if (!planKey || !isValidFeatureState(planVal)) {
        return { ok: false, error: `قيمة صلاحية غير صالحة للخطة ${planKey}` };
      }
    }
  }
  return { ok: true };
}

/**
 * Normalizes raw JSONB output from `resolve_user_features` RPC or cached payloads
 * into a strongly typed `ResolvedFeaturesMap`, always preserving defaults for missing keys.
 */
export function normalizeResolvedFeatures(raw: unknown): ResolvedFeaturesMap {
  const result: ResolvedFeaturesMap = {};
  for (const [id, def] of Object.entries(DEFAULT_RESOLVED_FEATURES)) {
    result[id] = { ...def };
  }

  if (!raw || typeof raw !== 'object') {
    return result;
  }

  for (const [id, entry] of Object.entries(raw as Record<string, any>)) {
    if (!entry || typeof entry !== 'object') continue;
    const base = result[id] || DEFAULT_RESOLVED_FEATURES[id];
    const cfg = FEATURES_CONFIG[id];

    const state: FeatureAccessState = isValidFeatureState(entry.state)
      ? entry.state
      : base?.state ?? 'enabled';

    const rawCategory = entry.category ?? base?.category ?? cfg?.category ?? 'content';
    const category: FeatureCategory = VALID_CATEGORIES.has(rawCategory)
      ? rawCategory
      : 'content';

    const rawSource = entry.stateSource ?? entry.source ?? base?.stateSource ?? 'default';
    const stateSource: FeatureStateSource = VALID_STATE_SOURCES.has(rawSource)
      ? rawSource
      : 'default';

    result[id] = {
      id,
      state,
      stateSource,
      nameAr: String(entry.nameAr ?? entry.name_ar ?? base?.nameAr ?? cfg?.nameAr ?? id),
      nameEn: String(entry.nameEn ?? entry.name_en ?? base?.nameEn ?? cfg?.name ?? id),
      descriptionAr: String(
        entry.descriptionAr ?? entry.description_ar ?? base?.descriptionAr ?? cfg?.descriptionAr ?? ''
      ),
      descriptionEn: String(
        entry.descriptionEn ?? entry.description_en ?? base?.descriptionEn ?? cfg?.description ?? ''
      ),
      icon: String(entry.icon ?? base?.icon ?? cfg?.icon ?? 'Sparkles'),
      category,
      unlockCost: Number(entry.unlockCost ?? entry.unlock_cost ?? base?.unlockCost ?? cfg?.unlockCost ?? 0) || 0,
      requiresSubscription: Boolean(
        entry.requiresSubscription ??
          entry.requires_subscription ??
          base?.requiresSubscription ??
          cfg?.requiresSubscription ??
          false
      ),
      isCore: Boolean(entry.isCore ?? entry.is_core ?? base?.isCore ?? cfg?.isCore ?? false),
      sortOrder: Number(entry.sortOrder ?? entry.sort_order ?? base?.sortOrder ?? cfg?.sortOrder ?? 99) || 0,
    };
  }

  return result;
}

/**
 * Applies role, grace-period, pioneer, and subscription bypass rules on top of a server state.
 * Note:
 * - `super_admin` always resolves to `'enabled'`.
 * - `hidden` is NEVER unhidden except for `super_admin`.
 * - Explicit `override` (`user`/`tenant`/`role`) locks hold against grace period, pioneer, and subscription.
 * - Explicit `plan` locks hold against pioneer and subscription (grace period still unlocks free-tier locks).
 */
export function computeEffectiveState(
  serverState: FeatureAccessState,
  opts: FeatureEvaluationContext & { requiresSubscription?: boolean }
): FeatureAccessState {
  const role = String(opts.userRole || '').toLowerCase();
  if (role === 'super_admin') {
    return 'enabled';
  }

  if (serverState === 'hidden') {
    return 'hidden';
  }

  if (serverState === 'locked') {
    if (opts.stateSource === 'override') {
      return 'locked';
    }
    if (opts.stateSource === 'point_unlock') {
      return 'enabled';
    }
    if (opts.stateSource === 'plan') {
      return opts.isGracePeriodActive ? 'enabled' : 'locked';
    }
    if (opts.isGracePeriodActive) return 'enabled';
    if (opts.isPioneer) return 'enabled';
    if (opts.isSubscribed && opts.requiresSubscription) return 'enabled';
    return 'locked';
  }

  return 'enabled';
}

function getFallbackFeature(featureId: FeatureId): ResolvedFeature {
  const cfg = FEATURES_CONFIG[featureId];
  return (
    DEFAULT_RESOLVED_FEATURES[featureId] || {
      id: featureId,
      state: cfg?.defaultState ?? 'enabled',
      stateSource: 'default',
      nameAr: cfg?.nameAr ?? String(featureId),
      nameEn: cfg?.name ?? String(featureId),
      descriptionAr: cfg?.descriptionAr ?? '',
      descriptionEn: cfg?.description ?? '',
      icon: cfg?.icon ?? 'Sparkles',
      category: cfg?.category ?? 'content',
      unlockCost: cfg?.unlockCost ?? 0,
      requiresSubscription: cfg?.requiresSubscription ?? false,
      isCore: cfg?.isCore ?? false,
      sortOrder: cfg?.sortOrder ?? 99,
    }
  );
}

/**
 * Pure, deterministic evaluation shared across backend middleware and frontend hooks.
 */
export function evaluateFeatureAccess(
  featureId: FeatureId,
  featuresMap: ResolvedFeaturesMap,
  ctx: FeatureEvaluationContext,
  devOverride?: FeatureAccessState | null
): FeatureDecision {
  const mappedId = featureId === 'contacts' && !featuresMap['contacts'] ? 'chat' : featureId;
  const feature = featuresMap[mappedId] || getFallbackFeature(featureId);
  const serverState: FeatureAccessState = isValidFeatureState(feature.state) ? feature.state : 'enabled';

  if (devOverride && isValidFeatureState(devOverride)) {
    return {
      featureId,
      state: devOverride,
      serverState,
      stateSource: feature.stateSource,
      isEnabled: devOverride === 'enabled',
      isLocked: devOverride === 'locked',
      isHidden: devOverride === 'hidden',
      feature,
      unlockCost: feature.unlockCost,
      requiresSubscription: feature.requiresSubscription,
      redeemFeatureType: FEATURE_REDEEM_TYPE_MAP[featureId],
      source: 'dev_override',
    };
  }

  let effectiveState = computeEffectiveState(serverState, {
    ...ctx,
    requiresSubscription: feature.requiresSubscription,
    stateSource: ctx.stateSource ?? feature.stateSource,
  });

  const unlockedViaPoints =
    effectiveState === 'locked' &&
    Boolean(ctx.pointUnlockedFeatureIds?.includes(String(featureId)));
  if (unlockedViaPoints) {
    effectiveState = 'enabled';
  }

  let source: FeatureDecisionSource = featuresMap[mappedId] ? 'server' : 'default';
  const role = String(ctx.userRole || '').toLowerCase();
  if (role === 'super_admin' && serverState !== 'enabled') {
    source = 'super_admin';
  } else if (unlockedViaPoints || feature.stateSource === 'point_unlock') {
    source = 'subscription';
  } else if (serverState === 'locked' && effectiveState === 'enabled') {
    if (ctx.isGracePeriodActive) source = 'grace_period';
    else if (ctx.isPioneer) source = 'pioneer';
    else if (ctx.isSubscribed && feature.requiresSubscription) source = 'subscription';
  }

  return {
    featureId,
    state: effectiveState,
    serverState,
    stateSource: unlockedViaPoints ? 'point_unlock' : feature.stateSource,
    isEnabled: effectiveState === 'enabled',
    isLocked: effectiveState === 'locked',
    isHidden: effectiveState === 'hidden',
    feature,
    unlockCost: feature.unlockCost,
    requiresSubscription: feature.requiresSubscription,
    redeemFeatureType: FEATURE_REDEEM_TYPE_MAP[featureId],
    source,
  };
}

export interface ScopedTtlCache<T> {
  get(key: string, allowStale?: boolean): T | null;
  set(key: string, value: T): void;
  delete(key: string): void;
  clear(): void;
  getOrFetch(key: string, fetcher: () => Promise<T>, force?: boolean): Promise<T>;
}

/**
 * Reusable TTL + in-flight request deduplication cache shared by backend and frontend engines.
 */
export function createScopedTtlCache<T>(
  ttlMs: number = 5 * 60 * 1000,
  now: () => number = () => Date.now()
): ScopedTtlCache<T> {
  const entries = new Map<string, { value: T; timestamp: number }>();
  const inFlight = new Map<string, Promise<T>>();

  const get = (key: string, allowStale: boolean = false): T | null => {
    const entry = entries.get(key);
    if (!entry) return null;
    if (!allowStale && now() - entry.timestamp > ttlMs) {
      return null;
    }
    return entry.value;
  };

  const set = (key: string, value: T): void => {
    entries.set(key, { value, timestamp: now() });
  };

  const del = (key: string): void => {
    entries.delete(key);
    inFlight.delete(key);
  };

  const clear = (): void => {
    entries.clear();
    inFlight.clear();
  };

  const getOrFetch = async (
    key: string,
    fetcher: () => Promise<T>,
    force: boolean = false
  ): Promise<T> => {
    if (!force) {
      const cached = get(key, false);
      if (cached !== null) return cached;
    }

    const existing = inFlight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const result = await fetcher();
        set(key, result);
        return result;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, promise);
    return promise;
  };

  return { get, set, delete: del, clear, getOrFetch };
}
