import { DEFAULT_RESOLVED_FEATURES } from './features.config';
import {
  createScopedTtlCache,
  evaluateFeatureAccess,
  normalizeResolvedFeatures,
} from './resolver';
import {
  FeatureAccessState,
  FeatureDecision,
  FeatureEngine,
  FeatureEvaluationContext,
  FeatureId,
  FeatureResolutionRequestContext,
  FeatureStorageAdapter,
  FeatureTransportAdapter,
  ResolvedFeaturesMap,
} from './types';

export interface CreateFeatureEngineOptions {
  transport: FeatureTransportAdapter;
  storage?: FeatureStorageAdapter;
  cacheKey?: string;
  ttlMs?: number;
  now?: () => number;
}

interface PersistedScopePayload {
  timestamp: number;
  scopeKey: string;
  data: ResolvedFeaturesMap;
}

export function createFeatureEngine(options: CreateFeatureEngineOptions): FeatureEngine {
  const ttlMs = options.ttlMs ?? 5 * 60 * 1000;
  const now = options.now ?? (() => Date.now());
  const cacheKey = options.cacheKey ?? 'lms_resolved_features';
  const cache = createScopedTtlCache<ResolvedFeaturesMap>(ttlMs, now);
  let lastActiveScopeKey: string | null = null;

  const buildScopeKey = (ctx: FeatureResolutionRequestContext): string => {
    const uid = ctx.userId || 'anon';
    const role = String(ctx.userRole || 'student').toLowerCase();
    const tid = ctx.tenantId || 'none';
    const pid = ctx.planId || 'free';
    return `${uid}:${role}:${tid}:${pid}`;
  };

  const readPersisted = (scopeKey?: string, allowStale: boolean = false): ResolvedFeaturesMap | null => {
    if (!options.storage) return null;
    try {
      const raw = options.storage.get(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PersistedScopePayload;
      if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
      if (scopeKey && parsed.scopeKey && parsed.scopeKey !== scopeKey) return null;
      if (!allowStale && now() - (parsed.timestamp || 0) > ttlMs) return null;
      return normalizeResolvedFeatures(parsed.data);
    } catch {
      return null;
    }
  };

  const writePersisted = (scopeKey: string, data: ResolvedFeaturesMap): void => {
    if (!options.storage) return;
    try {
      const payload: PersistedScopePayload = {
        timestamp: now(),
        scopeKey,
        data,
      };
      options.storage.set(cacheKey, JSON.stringify(payload));
    } catch {
      // Ignore quota / read-only storage failures
    }
  };

  const getCached = (scopeKey?: string): ResolvedFeaturesMap => {
    const key = scopeKey || lastActiveScopeKey;
    if (key) {
      const mem = cache.get(key, false);
      if (mem) return mem;
    }
    const persisted = readPersisted(key || undefined, false);
    if (persisted) return persisted;
    return DEFAULT_RESOLVED_FEATURES;
  };

  const getActiveCached = (): ResolvedFeaturesMap | null => {
    if (lastActiveScopeKey) {
      const mem = cache.get(lastActiveScopeKey, false);
      if (mem) return mem;
    }
    return readPersisted(lastActiveScopeKey || undefined, false);
  };

  const resolveAll = async (
    ctx: FeatureResolutionRequestContext,
    force: boolean = false
  ): Promise<ResolvedFeaturesMap> => {
    const scopeKey = buildScopeKey(ctx);
    lastActiveScopeKey = scopeKey;

    if (!force) {
      const mem = cache.get(scopeKey, false);
      if (mem) return mem;

      const freshPersisted = readPersisted(scopeKey, false);
      if (freshPersisted) {
        cache.set(scopeKey, freshPersisted);
        return freshPersisted;
      }
    }

    try {
      const resolved = await cache.getOrFetch(
        scopeKey,
        async () => {
          const rawMap = await options.transport.fetchResolved(ctx, force);
          return normalizeResolvedFeatures(rawMap);
        },
        force
      );
      writePersisted(scopeKey, resolved);
      return resolved;
    } catch {
      const staleMem = cache.get(scopeKey, true);
      if (staleMem) return staleMem;

      const stalePersisted = readPersisted(scopeKey, true);
      if (stalePersisted) return stalePersisted;

      return DEFAULT_RESOLVED_FEATURES;
    }
  };

  const evaluate = (
    featureId: FeatureId,
    features: ResolvedFeaturesMap,
    ctx: FeatureEvaluationContext,
    devOverride?: FeatureAccessState | null
  ): FeatureDecision => {
    return evaluateFeatureAccess(featureId, features, ctx, devOverride);
  };

  const safeRemovePersisted = () => {
    try {
      options.storage?.remove(cacheKey);
    } catch {
      // Ignore quota / security errors on restricted storage
    }
  };

  const invalidate = (scopeKey?: string): void => {
    if (scopeKey) {
      cache.delete(scopeKey);
      if (lastActiveScopeKey === scopeKey) {
        lastActiveScopeKey = null;
        safeRemovePersisted();
      }
      return;
    }
    cache.clear();
    lastActiveScopeKey = null;
    safeRemovePersisted();
  };

  return {
    buildScopeKey,
    resolveAll,
    evaluate,
    getCached,
    getActiveCached,
    invalidate,
  };
}
