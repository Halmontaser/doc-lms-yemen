import { toApiUrl } from '../../lib/apiConfig';
import { supabase } from '../../lib/supabase';
import { createFeatureEngine } from './engine';
import { DEFAULT_RESOLVED_FEATURES } from './features.config';
import {
  isValidFeatureState,
  normalizeResolvedFeatures,
  normalizeUuid,
} from './resolver';
import type {
  FeatureAccessState,
  FeatureId,
  FeatureStorageAdapter,
  ResolvedFeaturesMap,
} from './types';

export const CACHE_KEY = 'lms_resolved_features';
export const CACHE_TTL_MS = 5 * 60 * 1000;
export const FEATURES_UPDATED_EVENT = 'lms_features_updated';

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // Restricted browser / SSR context
  }
  return null;
}

const browserStorageAdapter: FeatureStorageAdapter = {
  get: (key) => {
    const ls = getBrowserStorage();
    return ls ? ls.getItem(key) : null;
  },
  set: (key, value) => {
    const ls = getBrowserStorage();
    if (ls) ls.setItem(key, value);
  },
  remove: (key) => {
    const ls = getBrowserStorage();
    if (ls) ls.removeItem(key);
  },
};

export function extractValidApiFeatures(json: any): ResolvedFeaturesMap | null {
  if (!json || typeof json !== 'object' || json.fallback === true) {
    return null;
  }
  if (!json.features || typeof json.features !== 'object') {
    return null;
  }
  return normalizeResolvedFeatures(json.features);
}

export const clientFeatureEngine = createFeatureEngine({
  ttlMs: CACHE_TTL_MS,
  storage: browserStorageAdapter,
  cacheKey: CACHE_KEY,
  transport: {
    async fetchResolved(ctx, force) {
      // 1. Primary path: Unified backend endpoint (/api/features/resolved)
      if (typeof fetch === 'function') {
        try {
          const params = new URLSearchParams();
          if (ctx.tenantId) params.set('tenantId', ctx.tenantId);
          if (force) params.set('force', 'true');
          const qs = params.toString();
          const url = toApiUrl(`/api/features/resolved${qs ? `?${qs}` : ''}`);

          const headers: Record<string, string> = {};
          try {
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData?.session?.access_token;
            if (token) {
              headers['Authorization'] = `Bearer ${token}`;
            }
          } catch {
            // Guest / no auth session
          }

          const res = await fetch(url, { headers });
          if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
            const json = await res.json();
            const parsed = extractValidApiFeatures(json);
            if (parsed) {
              return parsed;
            }
          }
        } catch {
          // Fall through to direct Supabase RPC
        }
      }

      // 2. Fallback path: Direct Supabase tamper-safe RPC (sanitize non-UUIDs such as guest-student-session)
      const { data, error } = await supabase.rpc('resolve_user_features', {
        p_user_id: normalizeUuid(ctx.userId),
        p_user_role: ctx.userRole || 'student',
        p_tenant_id: normalizeUuid(ctx.tenantId),
        p_plan_id: ctx.planId || 'free',
      });

      if (error) {
        throw new Error(error.message || 'Failed to resolve features');
      }

      return normalizeResolvedFeatures(data);
    },
  },
});

export function notifyFeaturesUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      const evt =
        typeof CustomEvent !== 'undefined'
          ? new CustomEvent(FEATURES_UPDATED_EVENT)
          : ({ type: FEATURES_UPDATED_EVENT } as any);
      window.dispatchEvent(evt);
    } catch {
      // Ignore in non-DOM test mocks
    }
  }
}

export function readDevFeatureOverride(featureId: FeatureId): FeatureAccessState | null {
  const ls = getBrowserStorage();
  if (!ls) return null;
  try {
    const stored = ls.getItem(`lms_feature_${featureId}`);
    if (stored === null) return null;
    if (stored === 'true') return 'enabled';
    if (stored === 'false') return 'hidden';
    if (isValidFeatureState(stored)) return stored;
  } catch {
    // ignore
  }
  return null;
}

export function getCachedFeatures(scopeKey?: string): ResolvedFeaturesMap {
  return clientFeatureEngine.getCached(scopeKey);
}

export function getActiveCachedFeatures(): ResolvedFeaturesMap | null {
  return clientFeatureEngine.getActiveCached();
}

export async function fetchResolvedFeatures(
  userId?: string | null,
  userRole: string = 'student',
  tenantId?: string | null,
  planId: string = 'free',
  force: boolean = false
): Promise<ResolvedFeaturesMap> {
  return clientFeatureEngine.resolveAll(
    { userId, userRole, tenantId, planId },
    force
  );
}

export function resolveFeatureState(
  featureId: FeatureId,
  features: ResolvedFeaturesMap = DEFAULT_RESOLVED_FEATURES
): FeatureAccessState {
  const devOverride = readDevFeatureOverride(featureId);
  if (devOverride) return devOverride;

  const mappedId = featureId === 'contacts' && !features['contacts'] ? 'chat' : featureId;
  return features[mappedId]?.state ?? DEFAULT_RESOLVED_FEATURES[mappedId]?.state ?? 'enabled';
}

export function clearFeatureCache(): void {
  clientFeatureEngine.invalidate();
  notifyFeaturesUpdated();
}

export async function forceRefreshFeatures(
  userId?: string | null,
  userRole: string = 'student',
  tenantId?: string | null,
  planId: string = 'free'
): Promise<ResolvedFeaturesMap> {
  clientFeatureEngine.invalidate();
  const refreshed = await fetchResolvedFeatures(userId, userRole, tenantId, planId, true);
  notifyFeaturesUpdated();
  return refreshed;
}
