import test from 'node:test';
import assert from 'node:assert';

import { DEFAULT_RESOLVED_FEATURES, FEATURES_CONFIG } from '../src/features/core/features.config';
import {
  PLATFORM_LAUNCH_DATE,
  PROMOTIONAL_GRACE_MONTHS,
  GRACE_PERIOD_EXPIRY_MS,
  isWithinGracePeriod,
  getGracePeriodStatus,
} from '../src/features/core/gracePeriod';
import {
  normalizeResolvedFeatures,
  computeEffectiveState,
  evaluateFeatureAccess,
  createScopedTtlCache,
  FEATURE_REDEEM_TYPE_MAP,
} from '../src/features/core/resolver';
import { createFeatureEngine } from '../src/features/core/engine';
import type { FeatureStorageAdapter, ResolvedFeaturesMap } from '../src/features/core/types';

function createMemoryStorage(): FeatureStorageAdapter {
  const map = new Map<string, string>();
  return {
    get: (k: string) => (map.has(k) ? map.get(k)! : null),
    set: (k: string, v: string) => { map.set(k, v); },
    remove: (k: string) => { map.delete(k); },
  };
}

test('Task 2: Canonical registry contains all 8 platform features + contacts alias', () => {
  const expectedIds = [
    'social-hub',
    'chat',
    'study-party',
    'deeptutor',
    'classroom',
    'almotahib',
    'book-solutions',
    'flashcards',
  ];
  for (const id of expectedIds) {
    assert.ok(DEFAULT_RESOLVED_FEATURES[id], `DEFAULT_RESOLVED_FEATURES missing ${id}`);
    assert.ok(FEATURES_CONFIG[id], `FEATURES_CONFIG missing ${id}`);
  }
  assert.strictEqual(DEFAULT_RESOLVED_FEATURES['deeptutor'].unlockCost, 40);
  assert.strictEqual(DEFAULT_RESOLVED_FEATURES['deeptutor'].requiresSubscription, true);
  assert.strictEqual(FEATURE_REDEEM_TYPE_MAP['deeptutor'], 'deeptutor_unit');
  assert.strictEqual(FEATURE_REDEEM_TYPE_MAP['book-solutions'], 'book_answers');
});

test('Task 2: gracePeriod is single source of truth for 4-month launch window', () => {
  assert.strictEqual(PROMOTIONAL_GRACE_MONTHS, 4);
  assert.strictEqual(
    GRACE_PERIOD_EXPIRY_MS,
    PLATFORM_LAUNCH_DATE.getTime() + 4 * 30 * 24 * 60 * 60 * 1000
  );
  assert.strictEqual(isWithinGracePeriod(Date.parse('2026-10-15T00:00:00Z')), true);
  assert.strictEqual(isWithinGracePeriod(Date.parse('2027-02-01T00:00:00Z')), false);
  const status = getGracePeriodStatus(Date.parse('2026-12-01T00:00:00Z'), false);
  assert.strictEqual(status.isGracePeriod, true);
  assert.ok(status.remainingDays > 0);
});

test('Task 2: computeEffectiveState enforces super_admin, gracePeriod, pioneer, subscription, and hidden boundaries', () => {
  // super_admin always enabled even if hidden
  assert.strictEqual(
    computeEffectiveState('hidden', { userRole: 'super_admin', isGracePeriodActive: false }),
    'enabled'
  );
  // grace period unlocks locked, NEVER unhides hidden
  assert.strictEqual(
    computeEffectiveState('locked', { userRole: 'student', isGracePeriodActive: true }),
    'enabled'
  );
  assert.strictEqual(
    computeEffectiveState('hidden', { userRole: 'student', isGracePeriodActive: true }),
    'hidden'
  );
  // pioneer unlocks locked, NEVER unhides hidden
  assert.strictEqual(
    computeEffectiveState('locked', { userRole: 'student', isPioneer: true, isGracePeriodActive: false }),
    'enabled'
  );
  assert.strictEqual(
    computeEffectiveState('hidden', { userRole: 'student', isPioneer: true, isGracePeriodActive: false }),
    'hidden'
  );
  // subscriber unlocks subscription-gated locked features
  assert.strictEqual(
    computeEffectiveState('locked', {
      userRole: 'student',
      isSubscribed: true,
      requiresSubscription: true,
      isGracePeriodActive: false,
    }),
    'enabled'
  );
  // free user stays locked when grace period inactive
  assert.strictEqual(
    computeEffectiveState('locked', {
      userRole: 'student',
      isSubscribed: false,
      requiresSubscription: true,
      isGracePeriodActive: false,
    }),
    'locked'
  );
});

test('Task 2: evaluateFeatureAccess applies devOverride and builds complete FeatureDecision', () => {
  const normalized = normalizeResolvedFeatures({
    deeptutor: {
      state: 'locked',
      name_ar: 'المعلم الذكي DeepTutor',
      name_en: 'DeepTutor AI',
      unlock_cost: 40,
      requires_subscription: true,
      is_core: false,
      sort_order: 4,
    },
  });

  const lockedDecision = evaluateFeatureAccess('deeptutor', normalized, {
    userRole: 'student',
    isSubscribed: false,
    isGracePeriodActive: false,
  });
  assert.strictEqual(lockedDecision.state, 'locked');
  assert.strictEqual(lockedDecision.isLocked, true);
  assert.strictEqual(lockedDecision.unlockCost, 40);
  assert.strictEqual(lockedDecision.redeemFeatureType, 'deeptutor_unit');

  const overridden = evaluateFeatureAccess(
    'deeptutor',
    normalized,
    { userRole: 'student', isSubscribed: false, isGracePeriodActive: false },
    'hidden'
  );
  assert.strictEqual(overridden.state, 'hidden');
  assert.strictEqual(overridden.isHidden, true);
  assert.strictEqual(overridden.source, 'dev_override');
});

test('Task 2: createScopedTtlCache and createFeatureEngine deduplicate fetches and handle stale fallback', async () => {
  let nowMs = 1_000_000;
  const cache = createScopedTtlCache<string>(5 * 60 * 1000, () => nowMs);
  let loads = 0;
  const loader = async () => {
    loads += 1;
    await new Promise((r) => setTimeout(r, 10));
    return 'v1';
  };
  const [a, b] = await Promise.all([cache.getOrFetch('k', loader), cache.getOrFetch('k', loader)]);
  assert.strictEqual(a, 'v1');
  assert.strictEqual(b, 'v1');
  assert.strictEqual(loads, 1);

  nowMs += 6 * 60 * 1000;
  assert.strictEqual(cache.get('k'), null);
  assert.strictEqual(cache.get('k', true), 'v1');

  // Engine test with transport failure fallback to persisted storage
  const storage = createMemoryStorage();
  let shouldFail = false;
  let transportCalls = 0;
  const engine = createFeatureEngine({
    ttlMs: 5 * 60 * 1000,
    now: () => nowMs,
    storage,
    cacheKey: 'test_features_cache',
    transport: {
      async fetchResolved(): Promise<ResolvedFeaturesMap> {
        transportCalls += 1;
        if (shouldFail) throw new Error('network down');
        return normalizeResolvedFeatures({
          'social-hub': { state: 'hidden' },
        });
      },
    },
  });

  const first = await engine.resolveAll({ userId: 'u1', userRole: 'student', planId: 'free' });
  assert.strictEqual(first['social-hub'].state, 'hidden');
  assert.strictEqual(transportCalls, 1);

  // Advance past TTL and simulate outage — engine must fall back to persisted cache instead of failing
  nowMs += 6 * 60 * 1000;
  shouldFail = true;
  const fallback = await engine.resolveAll({ userId: 'u1', userRole: 'student', planId: 'free' });
  assert.strictEqual(fallback['social-hub'].state, 'hidden');
  assert.strictEqual(transportCalls, 2);

  // Invalidate clears fresh + persisted state when followed by fresh fetch
  shouldFail = false;
  engine.invalidate();
  assert.strictEqual(engine.getActiveCached(), null);
});

import express from 'express';
import http from 'node:http';
import {
  createFeatureGate,
  registerFeatureControllerRoutes,
} from '../api/_lib/feature_controller_router';
import { registerSocialHubRoutes } from '../src/features/social-hub/server/router';
import { registerStudyPartyRoutes } from '../src/features/study-party/server/router';

const TEST_ADMIN_UUID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TEST_STUDENT_2_UUID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function createMockBackendDb(initialNowMs: number) {
  const featuresTable: Record<string, any> = {
    'social-hub': {
      id: 'social-hub',
      name_ar: 'ملتقى الطلاب',
      name_en: 'Social Hub',
      description_ar: 'مجتمع طلابي',
      description_en: 'Social feed',
      icon: 'MessagesSquare',
      category: 'social',
      global_state: 'enabled',
      unlock_cost_gems: 0,
      requires_subscription: false,
      plan_access_map: {},
      sort_order: 1,
      is_core: false,
    },
    'deeptutor': {
      id: 'deeptutor',
      name_ar: 'المعلم الذكي DeepTutor',
      name_en: 'DeepTutor AI',
      description_ar: 'مساعد ذكي',
      description_en: 'AI Tutor',
      icon: 'Bot',
      category: 'ai',
      global_state: 'enabled',
      unlock_cost_gems: 40,
      requires_subscription: true,
      plan_access_map: { free: 'locked', term_pass: 'enabled' },
      sort_order: 4,
      is_core: false,
    },
    'core-lessons': {
      id: 'core-lessons',
      name_ar: 'الدروس الأساسية',
      name_en: 'Core Lessons',
      description_ar: 'الدروس',
      description_en: 'Core lessons',
      icon: 'BookOpen',
      category: 'content',
      global_state: 'enabled',
      unlock_cost_gems: 0,
      requires_subscription: false,
      plan_access_map: {},
      sort_order: 9,
      is_core: true,
    },
  };
  const overridesTable: any[] = [];
  const auditLogs: any[] = [];
  let rpcCalls = 0;

  const db: any = {
    get rpcCalls() {
      return rpcCalls;
    },
    featuresTable,
    overridesTable,
    auditLogs,
    rpc: async (fnName: string, params: any = {}) => {
      if (fnName !== 'resolve_user_features') return { data: null, error: { message: 'unknown rpc' } };
      rpcCalls += 1;
      const role = String(params.p_user_role || 'student').toLowerCase();
      const planId = String(params.p_plan_id || 'free');
      const userId = params.p_user_id || null;
      const out: Record<string, any> = {};
      for (const f of Object.values(featuresTable)) {
        let state = f.global_state;
        if (role === 'super_admin') {
          state = 'enabled';
        } else {
          const userOv = userId
            ? overridesTable.find((o) => o.feature_id === f.id && o.user_id === userId)
            : null;
          if (userOv) {
            state = userOv.state;
          } else if (f.global_state !== 'hidden') {
            state = f.plan_access_map?.[planId] || f.global_state;
          }
        }
        out[f.id] = {
          state,
          name_ar: f.name_ar,
          name_en: f.name_en,
          description_ar: f.description_ar,
          description_en: f.description_en,
          icon: f.icon,
          category: f.category,
          unlock_cost: f.unlock_cost_gems,
          requires_subscription: f.requires_subscription,
          is_core: f.is_core,
          sort_order: f.sort_order,
        };
      }
      return { data: out, error: null };
    },
    from: (table: string) => {
      const filters: Record<string, any> = {};
      let pendingInsert: any = null;
      let pendingUpdate: any = null;
      let isDelete = false;
      const execute = async () => {
        if (table === 'platform_features') {
          if (pendingUpdate) {
            const row = featuresTable[filters.id];
            if (!row) return { data: null, error: { message: 'Not found' } };
            Object.assign(row, pendingUpdate);
            return { data: [row], error: null };
          }
          if (filters.id) {
            const row = featuresTable[filters.id] || null;
            return { data: row ? [row] : [], error: null };
          }
          return {
            data: Object.values(featuresTable).sort((a, b) => a.sort_order - b.sort_order),
            error: null,
          };
        }
        if (table === 'feature_overrides') {
          if (pendingInsert) {
            const item = { id: `ov-${overridesTable.length + 1}`, created_at: new Date(initialNowMs).toISOString(), ...pendingInsert };
            overridesTable.push(item);
            return { data: [item], error: null };
          }
          if (isDelete) {
            const idx = overridesTable.findIndex((o) => o.id === filters.id);
            const removed = idx >= 0 ? overridesTable.splice(idx, 1) : [];
            return { data: removed, error: null };
          }
          const rows = filters.feature_id
            ? overridesTable.filter((o) => o.feature_id === filters.feature_id)
            : [...overridesTable];
          return { data: rows, error: null };
        }
        if (table === 'feature_audit_log') {
          if (pendingInsert) {
            const row = { id: `aud-${auditLogs.length + 1}`, created_at: new Date(initialNowMs).toISOString(), ...pendingInsert };
            auditLogs.unshift(row);
            return { data: [row], error: null };
          }
          return { data: [...auditLogs], error: null };
        }
        if (table === 'profiles') {
          if (filters.id === TEST_ADMIN_UUID) {
            return { data: [{ id: TEST_ADMIN_UUID, role: 'super_admin', is_pioneer: false }], error: null };
          }
          if (filters.id) {
            return { data: [{ id: filters.id, role: 'student', is_pioneer: false }], error: null };
          }
          return { data: [], error: null };
        }
        if (table === 'memberships') {
          if (filters.user_id === TEST_ADMIN_UUID) {
            return { data: [{ user_id: TEST_ADMIN_UUID, tenant_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', role: 'super_admin' }], error: null };
          }
          return { data: [], error: null };
        }
        return { data: [], error: null };
      };

      const chain: any = {
        select: () => chain,
        order: () => chain,
        limit: () => chain,
        eq: (k: string, v: any) => {
          filters[k] = v;
          return chain;
        },
        insert: (payload: any) => {
          pendingInsert = Array.isArray(payload) ? payload[0] : payload;
          return chain;
        },
        update: (payload: any) => {
          pendingUpdate = payload;
          return chain;
        },
        upsert: (payload: any) => {
          pendingInsert = Array.isArray(payload) ? payload[0] : payload;
          return chain;
        },
        delete: () => {
          isDelete = true;
          return chain;
        },
        maybeSingle: async () => {
          const res = await execute();
          return { data: Array.isArray(res.data) ? res.data[0] || null : res.data, error: res.error };
        },
        single: async () => {
          const res = await execute();
          const row = Array.isArray(res.data) ? res.data[0] || null : res.data;
          return { data: row, error: row ? res.error : { message: 'Not found' } };
        },
        then: (resolve: any, reject: any) => execute().then(resolve, reject),
      };
      return chain;
    },
  };
  return db;
}

async function withFeatureBackendApp(
  db: any,
  nowMs: number,
  fn: (baseUrl: string, gate: ReturnType<typeof createFeatureGate>) => Promise<void>
) {
  const app = express();
  app.use(express.json());
  const mockAuth = (req: any, res: any, next: any) => {
    const uid = req.headers['x-test-user'];
    if (!uid) return res.status(401).json({ error: 'Unauthorized' });
    const role = String(req.headers['x-test-role'] || 'student');
    req.user = { id: String(uid), role, user_metadata: { role } };
    next();
  };
  const requireSuperAdmin = (req: any, res: any, next: any) => {
    if (req.user?.user_metadata?.role !== 'super_admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };

  const gate = createFeatureGate(() => db, { now: () => nowMs });
  registerFeatureControllerRoutes(app, () => db, mockAuth, requireSuperAdmin, gate);
  registerSocialHubRoutes(app, { featureMiddleware: gate.require('social-hub') });
  registerStudyPartyRoutes(app, { featureMiddleware: gate.require('study-party') });
  app.get('/api/test/deeptutor-check', mockAuth, gate.require('deeptutor'), (_req, res) => {
    res.json({ ok: true });
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl, gate);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('Task 3: GET /api/features/resolved works for anonymous users and caches within TTL', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const db = createMockBackendDb(expiredGraceNow);
  await withFeatureBackendApp(db, expiredGraceNow, async (baseUrl) => {
    const res1 = await fetch(`${baseUrl}/api/features/resolved`);
    assert.strictEqual(res1.status, 200);
    const json1: any = await res1.json();
    assert.strictEqual(json1.success, true);
    assert.strictEqual(json1.features['deeptutor'].state, 'locked');
    assert.strictEqual(json1.features['social-hub'].state, 'enabled');

    const res2 = await fetch(`${baseUrl}/api/features/resolved`);
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(db.rpcCalls, 1, 'Second request within TTL must hit server cache');
  });
});

test('Task 3: gate.require enforces locked (403 FEATURE_LOCKED), hidden (503 FEATURE_DISABLED), and super_admin bypass', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const db = createMockBackendDb(expiredGraceNow);
  await withFeatureBackendApp(db, expiredGraceNow, async (baseUrl) => {
    const lockedRes = await fetch(`${baseUrl}/api/test/deeptutor-check`, {
      headers: { 'x-test-user': 'student-1', 'x-test-role': 'student' },
    });
    assert.strictEqual(lockedRes.status, 403);
    const lockedJson: any = await lockedRes.json();
    assert.strictEqual(lockedJson.code, 'FEATURE_LOCKED');
    assert.strictEqual(lockedJson.unlockCost, 40);

    const adminRes = await fetch(`${baseUrl}/api/test/deeptutor-check`, {
      headers: { 'x-test-user': TEST_ADMIN_UUID, 'x-test-role': 'super_admin' },
    });
    assert.strictEqual(adminRes.status, 200);

    // Admin hides social-hub -> cache invalidates immediately -> /api/social/status returns 503
    const activeSocial = await fetch(`${baseUrl}/api/social/status`);
    assert.strictEqual(activeSocial.status, 200);

    const patchRes = await fetch(`${baseUrl}/api/admin/features/social-hub`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-test-user': TEST_ADMIN_UUID,
        'x-test-role': 'super_admin',
      },
      body: JSON.stringify({ global_state: 'hidden' }),
    });
    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual(db.auditLogs.length, 1);
    assert.strictEqual(db.auditLogs[0].new_state, 'hidden');

    const hiddenSocial = await fetch(`${baseUrl}/api/social/status`);
    assert.strictEqual(hiddenSocial.status, 503);
    const hiddenJson: any = await hiddenSocial.json();
    assert.strictEqual(hiddenJson.code, 'FEATURE_DISABLED');
  });
});

test('Task 3: PATCH /api/admin/features rejects hiding is_core feature and overrides invalidate gate cache', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const db = createMockBackendDb(expiredGraceNow);
  await withFeatureBackendApp(db, expiredGraceNow, async (baseUrl) => {
    const corePatch = await fetch(`${baseUrl}/api/admin/features/core-lessons`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-test-user': 'admin-1',
        'x-test-role': 'super_admin',
      },
      body: JSON.stringify({ global_state: 'hidden' }),
    });
    assert.strictEqual(corePatch.status, 400);

    // Create per-user override unlocking deeptutor for student-2
    const createOv = await fetch(`${baseUrl}/api/admin/feature-overrides`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-test-user': 'admin-1',
        'x-test-role': 'super_admin',
      },
      body: JSON.stringify({
        feature_id: 'deeptutor',
        user_id: TEST_STUDENT_2_UUID,
        state: 'enabled',
        reason: 'Reward student',
      }),
    });
    assert.strictEqual(createOv.status, 200);
    const createdOvJson: any = await createOv.json();

    const unlockedRes = await fetch(`${baseUrl}/api/test/deeptutor-check`, {
      headers: { 'x-test-user': TEST_STUDENT_2_UUID, 'x-test-role': 'student' },
    });
    assert.strictEqual(unlockedRes.status, 200);

    const delOv = await fetch(`${baseUrl}/api/admin/feature-overrides/${createdOvJson.override.id}`, {
      method: 'DELETE',
      headers: { 'x-test-user': 'admin-1', 'x-test-role': 'super_admin' },
    });
    assert.strictEqual(delOv.status, 200);

    const relockedRes = await fetch(`${baseUrl}/api/test/deeptutor-check`, {
      headers: { 'x-test-user': TEST_STUDENT_2_UUID, 'x-test-role': 'student' },
    });
    assert.strictEqual(relockedRes.status, 403);
  });
});

import {
  CACHE_KEY,
  getCachedFeatures,
  getActiveCachedFeatures,
  resolveFeatureState,
  clearFeatureCache,
  readDevFeatureOverride,
} from '../src/features/core/featureController';
import {
  isFeatureEnabled,
  setFeatureEnabled,
  resetFeatureOverride,
} from '../src/features/core/featureManager';

function withMockBrowserStorage(fn: (store: Record<string, string>) => void) {
  const store: Record<string, string> = {};
  const prevWin = (globalThis as any).window;
  const prevLs = (globalThis as any).localStorage;
  const mockLs = {
    getItem: (k: string) => (store[k] !== undefined ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  };
  (globalThis as any).window = {
    localStorage: mockLs,
    location: { protocol: 'https:', origin: 'https://lms-yemen.com' },
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  (globalThis as any).localStorage = mockLs;
  try {
    fn(store);
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).localStorage = prevLs;
  }
}

test('Task 4: featureController cache respects 5-minute TTL and falls back to defaults', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    assert.strictEqual(getActiveCachedFeatures(), null);

    const defaults = getCachedFeatures();
    assert.strictEqual(defaults['social-hub'].state, 'enabled');

    // Fresh cache
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'u1:student:none:free',
      data: {
        ...defaults,
        'social-hub': { ...defaults['social-hub'], state: 'hidden' },
      },
    });
    const fresh = getCachedFeatures('u1:student:none:free');
    assert.strictEqual(fresh['social-hub'].state, 'hidden');

    // Expired cache (> 5 min)
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now() - 6 * 60 * 1000,
      scopeKey: 'u1:student:none:free',
      data: {
        ...defaults,
        'social-hub': { ...defaults['social-hub'], state: 'hidden' },
      },
    });
    const expired = getCachedFeatures('u1:student:none:free');
    assert.strictEqual(expired['social-hub'].state, 'enabled');
  });
});

test('Task 4: isFeatureEnabled and resolveFeatureState honor dev override over cached state', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        'chat': { ...defaults['chat'], state: 'hidden' },
      },
    });

    // Cached hidden -> isFeatureEnabled returns false
    resetFeatureOverride('chat');
    assert.strictEqual(isFeatureEnabled('chat'), false);
    assert.strictEqual(resolveFeatureState('chat', getCachedFeatures()), 'hidden');

    // Dev override true -> wins over cached hidden
    setFeatureEnabled('chat', true);
    assert.strictEqual(readDevFeatureOverride('chat'), 'enabled');
    assert.strictEqual(isFeatureEnabled('chat'), true);
    assert.strictEqual(resolveFeatureState('chat', getCachedFeatures()), 'enabled');

    resetFeatureOverride('chat');
    clearFeatureCache();
  });
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useFeatureAccess, useFeaturesMap } from '../src/features/core/useFeatureAccess';

test('Task 5: useFeatureAccess and useFeaturesMap render safely in SSR without AuthProvider', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        deeptutor: { ...defaults.deeptutor, state: 'locked', unlockCost: 40, requiresSubscription: true },
        'social-hub': { ...defaults['social-hub'], state: 'hidden' },
      },
    });

    const Probe: React.FC = () => {
      const { evaluate } = useFeaturesMap();
      const dt = useFeatureAccess('deeptutor');
      const sh = evaluate('social-hub');
      return React.createElement(
        'div',
        null,
        `dt:${dt.state}:${dt.unlockCost}|sh:${sh.state}:${sh.isHidden}`
      );
    };

    const html = renderToStaticMarkup(React.createElement(Probe));
    assert.ok(html.includes('dt:locked:40'), `Expected locked deeptutor in SSR, got: ${html}`);
    assert.ok(html.includes('sh:hidden:true'), `Expected hidden social-hub in SSR, got: ${html}`);

    clearFeatureCache();
  });
});

import { MemoryRouter } from 'react-router-dom';
import { FeatureGuard } from '../src/features/core/FeatureGuard';

test('Task 6: FeatureGuard renders tri-state UI (enabled children, hidden notice, and locked points/upgrade modal)', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        deeptutor: {
          ...defaults.deeptutor,
          state: 'locked',
          unlockCost: 40,
          requiresSubscription: true,
        },
      },
    });

    // 1. Locked -> renders lock modal with Arabic title, upgrade button, and 40 gems cost
    const lockedMarkup = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          FeatureGuard,
          { feature: 'deeptutor' },
          React.createElement('div', { id: 'secret-deeptutor' }, 'DeepTutor Content')
        )
      )
    );
    assert.strictEqual(lockedMarkup.includes('secret-deeptutor'), false);
    assert.ok(lockedMarkup.includes('المعلم الذكي'), `Expected Arabic feature name in lock modal, got: ${lockedMarkup}`);
    assert.ok(lockedMarkup.includes('ترقية الاشتراك'), `Expected upgrade button in lock modal, got: ${lockedMarkup}`);
    assert.ok(lockedMarkup.includes('40'), `Expected unlockCost 40 in lock modal, got: ${lockedMarkup}`);
    assert.ok(lockedMarkup.includes('💎'), `Expected gems icon in lock modal, got: ${lockedMarkup}`);

    // 2. Hidden with showDisabledNotice: false -> empty output
    setFeatureEnabled('study-party', false);
    const hiddenSilent = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          FeatureGuard,
          { feature: 'study-party', showDisabledNotice: false },
          React.createElement('div', { id: 'secret-sp' }, 'SP')
        )
      )
    );
    assert.strictEqual(hiddenSilent, '');

    resetFeatureOverride('study-party');
    clearFeatureCache();
  });
});

import { FeatureAdminService } from '../src/services/featureAdminService';

test('Task 7: FeatureAdminService falls back to defaults/cache offline and blocks hiding is_core features', async () => {
  const store: Record<string, string> = {};
  const prevWin = (globalThis as any).window;
  const prevLs = (globalThis as any).localStorage;
  const mockLs = {
    getItem: (k: string) => (store[k] !== undefined ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  };
  (globalThis as any).window = {
    localStorage: mockLs,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  (globalThis as any).localStorage = mockLs;

  try {
    // Seed admin cache with a core feature and verify getAllFeatures reads cache offline
    store['lms_admin_features_cache'] = JSON.stringify([
      {
        id: 'core-lessons',
        name_ar: 'الدروس الأساسية',
        name_en: 'Core Lessons',
        description_ar: 'الدروس',
        description_en: 'Lessons',
        icon: 'BookOpen',
        category: 'content',
        global_state: 'enabled',
        unlock_cost_gems: 0,
        requires_subscription: false,
        plan_access_map: {},
        sort_order: 1,
        is_core: true,
      },
    ]);

    const cachedList = await FeatureAdminService.getAllFeatures({ skipRemote: true });
    assert.strictEqual(cachedList.length, 1);
    assert.strictEqual(cachedList[0].id, 'core-lessons');

    await assert.rejects(
      () => FeatureAdminService.updateFeature('core-lessons', { global_state: 'hidden' }),
      /أساسية|core/i
    );
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).localStorage = prevLs;
  }
});

import { createRequireSuperAdmin } from '../api/_lib/super_admin_router';
import { checkDeepTutorLessonAccess } from '../api/_lib/deeptutor_router';
import { isGracePeriodActive } from '../src/features/core/gracePeriod';
import { AuthContext } from '../src/context/AuthContext';

test('Fix RED-1: extractContext strips unverified/non-UUID tenantId, rejects user_metadata spoofing, and never leaks across server scopes', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const db = createMockBackendDb(expiredGraceNow);
    db.featuresTable['social-hub'].global_state = 'hidden';

    // Simulate non-member student trying to spoof user_metadata.role=super_admin and ?tenantId=not-a-uuid
    db.rpc = async (_fn: string, params: any) => {
      if (params.p_tenant_id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.p_tenant_id)) {
        return { data: null, error: { message: 'invalid input syntax for type uuid' } };
      }
      if (params.p_user_role === 'super_admin') {
        return {
          data: {
            'social-hub': { state: 'enabled', name_ar: 'ملتقى الطلاب', name_en: 'Social Hub' },
          },
          error: null,
        };
      }
      return {
        data: {
          'social-hub': { state: 'hidden', name_ar: 'ملتقى الطلاب', name_en: 'Social Hub' },
        },
        error: null,
      };
    };

    const app = express();
    app.use(express.json());
    const authUser = (req: any, _res: any, next: any) => {
      req.user = {
        id: '11111111-1111-4111-8111-111111111111',
        role: 'authenticated',
        user_metadata: { role: 'super_admin' },
      };
      next();
    };
    const gate = createFeatureGate(() => db, { now: () => expiredGraceNow });
    app.get('/api/test/social', authUser, gate.require('social-hub'), (_req, res) => res.json({ ok: true }));
    app.get('/api/test/anon-bad-tenant', gate.require('social-hub'), (_req, res) => res.json({ ok: true }));

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as any).port;
    try {
      const spoofedRes = await fetch(`http://127.0.0.1:${port}/api/test/social?tenantId=22222222-2222-4222-8222-222222222222`);
      assert.strictEqual(spoofedRes.status, 503, 'Student with user_metadata.role=super_admin must not bypass hidden social-hub');

      const badUuidRes = await fetch(`http://127.0.0.1:${port}/api/test/anon-bad-tenant?tenantId=not-a-uuid`);
      assert.strictEqual(badUuidRes.status, 503, 'Invalid tenantId UUID must be ignored instead of triggering 22P02 fail-open');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('Fix RED-2: Points redemption (feature_point_unlocks) unlocks backend FeatureGate & DeepTutor, and multi-role super_admin works across memberships/profiles', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const uidStudent = '33333333-3333-4333-8333-333333333333';
    const uidMultiAdmin = '44444444-4444-4444-8444-444444444444';
    const baseDb = createMockBackendDb(expiredGraceNow);
    const customDb: any = {
      ...baseDb,
      from: (table: string) => {
        if (table === 'feature_point_unlocks') {
          return {
            select: () => ({
              eq: async (_k: string, uid: string) => ({
                data:
                  uid === uidStudent
                    ? [{ feature_type: 'deeptutor_unit', target_id: 'deeptutor' }]
                    : [],
                error: null,
              }),
            }),
          };
        }
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: (_k: string, uid: string) => ({
                maybeSingle: async () => ({
                  data:
                    uid === uidMultiAdmin
                      ? { role: 'teacher', is_pioneer: false }
                      : { role: 'student', is_pioneer: false },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'memberships') {
          const rowsFor = (uid: string) =>
            uid === uidMultiAdmin
              ? [{ tenant_id: '55555555-5555-4555-8555-555555555555', role: 'super_admin' }]
              : [];
          const memChain: any = {
            _uid: '',
            select: () => memChain,
            eq: (col: string, val: any) => {
              if (col === 'user_id') memChain._uid = val;
              return memChain;
            },
            maybeSingle: async () => {
              const r = rowsFor(memChain._uid);
              return { data: r[0] || null, error: null };
            },
            then: (resolve: any, reject: any) =>
              Promise.resolve({ data: rowsFor(memChain._uid), error: null }).then(resolve, reject),
          };
          return memChain;
        }
        return baseDb.from(table);
      },
    };

    const gate = createFeatureGate(() => customDb, { now: () => expiredGraceNow });
    const reqStudent: any = { user: { id: uidStudent, role: 'authenticated' }, query: {}, headers: {} };
    const decision = await gate.canAccess(reqStudent, 'deeptutor');
    assert.strictEqual(decision.isEnabled, true, 'Point-redeemed deeptutor must unlock backend FeatureGate');

    const dtAccess = await checkDeepTutorLessonAccess(
      customDb,
      { id: uidStudent, role: 'student' },
      { lessonCode: 'u1_l1' },
      null,
      { nowMs: expiredGraceNow, enforceSubscription: true }
    );
    assert.strictEqual(dtAccess.allowed, true, 'Point-redeemed deeptutor must allow DeepTutor lesson access');

    // Multi-role super_admin check in createRequireSuperAdmin (even on non-general tenant & teacher profile)
    const requireSA = createRequireSuperAdmin(() => customDb);
    let passed = false;
    await requireSA(
      { user: { id: uidMultiAdmin, user_metadata: { role: 'teacher' } } },
      { status: () => ({ json: () => {} }) },
      () => { passed = true; }
    );
    assert.strictEqual(passed, true, 'Multi-role user with super_admin membership must pass createRequireSuperAdmin');

    // Spoofed user_metadata.role=super_admin must NOT pass in production
    let spoofStatus = 0;
    await requireSA(
      { user: { id: uidStudent, user_metadata: { role: 'super_admin' } } },
      { status: (c: number) => { spoofStatus = c; return { json: () => {} }; } },
      () => {}
    );
    assert.strictEqual(spoofStatus, 403, 'Spoofed user_metadata.role=super_admin must be rejected with 403 in production');
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('Fix RED-3: Multi-role super_admin in AuthContext memberships unlocks hidden features in useFeatureAccess, and FeatureGuard locked non-redeemable renders status message', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'multi-1:super_admin:none:free',
      data: {
        ...defaults,
        'social-hub': { ...defaults['social-hub'], state: 'hidden' },
      },
    });

    const authValue: any = {
      user: { id: 'multi-1', user_metadata: { role: 'teacher' } },
      session: null,
      profile: { id: 'multi-1', role: 'teacher', full_name: 'أستاذ مشرف' },
      memberships: [{ id: 'm1', user_id: 'multi-1', tenant_id: 't1', role: 'super_admin' }],
      activeTenant: null,
      setActiveTenant: () => {},
      enrollments: {},
      setEnrollments: () => {},
      progress: {},
      setProgress: () => {},
      loading: false,
      isGuest: false,
      loginAsGuest: () => {},
      exitGuestMode: () => {},
      signOut: async () => {},
      refreshData: async () => {},
      fetchEnrollments: async () => {},
    };

    const html = renderToStaticMarkup(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            FeatureGuard,
            { feature: 'social-hub' },
            React.createElement('div', { id: 'multi-superadmin-ok' }, 'Allowed')
          )
        )
      )
    );
    assert.ok(html.includes('multi-superadmin-ok'), `Multi-role super_admin must bypass hidden feature, got: ${html}`);

    // Test non-redeemable feature ('social-hub') when locked for student renders guidance message
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        'social-hub': { ...defaults['social-hub'], state: 'locked', unlockCost: 0, requiresSubscription: false },
      },
    });
    const lockedSocialHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          FeatureGuard,
          { feature: 'social-hub' },
          React.createElement('div', null, 'Social')
        )
      )
    );
    assert.ok(
      lockedSocialHtml.includes('مقفلة حالياً من إدارة المنصة'),
      `Expected informative locked notice for non-redeemable feature, got: ${lockedSocialHtml}`
    );
    clearFeatureCache();
  });
});

test('Fix RED-4: isGracePeriodActive reads window.localStorage in Node SSR mocks and backend validates plan_access_map + all admin updates', async () => {
  const prevWin = (globalThis as any).window;
  const prevLs = (globalThis as any).localStorage;
  delete (globalThis as any).localStorage;
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (k === 'lms_subscription_enforced' ? 'true' : null),
    },
  };
  try {
    assert.strictEqual(isGracePeriodActive(), false, 'isGracePeriodActive must inspect window.localStorage when global localStorage is unset');
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).localStorage = prevLs;
  }

  // Full Admin Update suite (cost, requires_subscription, plan_access_map validation, role_target lowercase)
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const db = createMockBackendDb(expiredGraceNow);
  await withFeatureBackendApp(db, expiredGraceNow, async (baseUrl) => {
    const badPlanMap = await fetch(`${baseUrl}/api/admin/features/deeptutor`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin-1', 'x-test-role': 'super_admin' },
      body: JSON.stringify({ plan_access_map: ['invalid'] }),
    });
    assert.strictEqual(badPlanMap.status, 400);

    const goodUpdate = await fetch(`${baseUrl}/api/admin/features/deeptutor`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin-1', 'x-test-role': 'super_admin' },
      body: JSON.stringify({
        unlock_cost_gems: 75,
        requires_subscription: false,
        plan_access_map: { free: 'enabled', term_pass: 'enabled' },
      }),
    });
    assert.strictEqual(goodUpdate.status, 200);
    const updatedJson: any = await goodUpdate.json();
    assert.strictEqual(updatedJson.feature.unlock_cost_gems, 75);
    assert.strictEqual(updatedJson.feature.requires_subscription, false);
    assert.strictEqual(updatedJson.feature.plan_access_map.free, 'enabled');

    // Verify role_target normalized to lowercase
    const roleOvRes = await fetch(`${baseUrl}/api/admin/feature-overrides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin-1', 'x-test-role': 'super_admin' },
      body: JSON.stringify({ feature_id: 'social-hub', role_target: 'Teacher', state: 'locked' }),
    });
    assert.strictEqual(roleOvRes.status, 200);
    const roleOvJson: any = await roleOvRes.json();
    assert.strictEqual(roleOvJson.override.role_target, 'teacher');
  });
});

import { normalizeUuid } from '../src/features/core/resolver';

test('Fix GREEN-5: normalizeUuid sanitizes guest-student-session and engine never leaks across user scopes on error', async () => {
  assert.strictEqual(normalizeUuid('guest-student-session'), null);
  assert.strictEqual(normalizeUuid('school_alrowad_01'), null);
  assert.strictEqual(
    normalizeUuid('bf9c76f6-0d37-41ba-8a55-731270ad1af7'),
    'bf9c76f6-0d37-41ba-8a55-731270ad1af7'
  );

  let failNext = false;
  const engine = createFeatureEngine({
    ttlMs: 60_000,
    transport: {
      async fetchResolved(ctx) {
        if (failNext) throw new Error('rpc failed');
        if (ctx.userRole === 'super_admin') {
          return normalizeResolvedFeatures({ deeptutor: { state: 'enabled' }, 'social-hub': { state: 'enabled' } });
        }
        return normalizeResolvedFeatures({ deeptutor: { state: 'locked' } });
      },
    },
  });

  const adminRes = await engine.resolveAll({ userId: 'u-admin', userRole: 'super_admin', planId: 'free' });
  assert.strictEqual(adminRes.deeptutor.state, 'enabled');

  // If student fetch fails, student must NOT receive admin's resolved features
  failNext = true;
  const studentFallback = await engine.resolveAll({ userId: 'u-student', userRole: 'student', planId: 'free' });
  assert.strictEqual(studentFallback.deeptutor.state, DEFAULT_RESOLVED_FEATURES.deeptutor.state);
});

test('Fix GREEN-6: GET /api/admin/feature-tenants returns only valid UUID tenants and FeatureGuard supports inline mode', async () => {
  const expiredGraceNow = Date.parse('2027-02-01T00:00:00Z');
  const db = createMockBackendDb(expiredGraceNow);
  const origFrom = db.from;
  db.from = (table: string) => {
    if (table === 'tenants') {
      const chain: any = {
        select: () => chain,
        order: async () => ({
          data: [
            { id: 'school_alrowad_01', name: 'Invalid ID School', slug: 'bad', status: 'active' },
            { id: 'bf9c76f6-0d37-41ba-8a55-731270ad1af7', name: 'Valid School', slug: 'general', status: 'active' },
          ],
          error: null,
        }),
      };
      return chain;
    }
    return origFrom(table);
  };

  await withFeatureBackendApp(db, expiredGraceNow, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/admin/feature-tenants`, {
      headers: { 'x-test-user': 'admin-1', 'x-test-role': 'super_admin' },
    });
    assert.strictEqual(res.status, 200);
    const json: any = await res.json();
    assert.strictEqual(json.tenants.length, 1);
    assert.strictEqual(json.tenants[0].id, 'bf9c76f6-0d37-41ba-8a55-731270ad1af7');
  });

  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        deeptutor: { ...defaults.deeptutor, state: 'locked', unlockCost: 40, requiresSubscription: true },
      },
    });
    const inlineHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          FeatureGuard,
          { feature: 'deeptutor', mode: 'inline' },
          React.createElement('div', null, 'Hidden')
        )
      )
    );
    assert.ok(!inlineHtml.includes('min-h-[60vh]'), 'Inline mode should not apply full-page min-h-[60vh]');
    assert.ok(inlineHtml.includes('المعلم الذكي'));
    clearFeatureCache();
  });
});

import {
  clientFeatureEngine,
  extractValidApiFeatures,
} from '../src/features/core/featureController';

test('CavemanFix RED-1: client useFeatureAccess ignores mutable user_metadata.role=super_admin when profile/memberships are student', () => {
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'spoof-1:student:none:free',
      data: {
        ...defaults,
        'social-hub': { ...defaults['social-hub'], state: 'hidden' },
      },
    });

    const authValue: any = {
      user: { id: 'spoof-1', user_metadata: { role: 'super_admin' } },
      session: null,
      profile: { id: 'spoof-1', role: 'student', full_name: 'Student' },
      memberships: [{ id: 'm1', user_id: 'spoof-1', tenant_id: 't1', role: 'student' }],
      activeTenant: null,
      setActiveTenant: () => {},
      enrollments: {},
      setEnrollments: () => {},
      progress: {},
      setProgress: () => {},
      loading: false,
      isGuest: false,
      loginAsGuest: () => {},
      exitGuestMode: () => {},
      signOut: async () => {},
      refreshData: async () => {},
      fetchEnrollments: async () => {},
    };

    const html = renderToStaticMarkup(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            FeatureGuard,
            { feature: 'social-hub' },
            React.createElement('div', { id: 'spoofed-bypass' }, 'ShouldNotRender')
          )
        )
      )
    );
    assert.strictEqual(
      html.includes('spoofed-bypass'),
      false,
      `Client FeatureGuard must ignore mutable user_metadata.role=super_admin, got: ${html}`
    );
    clearFeatureCache();
  });
});

test('CavemanFix RED-2: /api/features/resolved returns 503 on internal failure and client rejects fallback:true payloads', async () => {
  const app = express();
  app.use(express.json());
  const failingDb: any = {
    rpc: async () => ({ data: null, error: { message: 'db timeout' } }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  };
  const gate = createFeatureGate(() => failingDb);
  gate.resolveForRequest = async () => {
    throw new Error('forced failure');
  };
  registerFeatureControllerRoutes(app, () => failingDb, (_r: any, _s: any, n: any) => n(), (_r: any, _s: any, n: any) => n(), gate);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/features/resolved`);
    assert.strictEqual(res.status, 503, 'Error path on /api/features/resolved must return 503 so client falls back to Supabase RPC');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // Verify extractValidApiFeatures rejects fallback:true JSON instead of caching defaults
  assert.strictEqual(
    extractValidApiFeatures({ success: true, fallback: true, features: DEFAULT_RESOLVED_FEATURES }),
    null
  );
  assert.ok(
    extractValidApiFeatures({ success: true, fallback: false, features: DEFAULT_RESOLVED_FEATURES })
  );
  void clientFeatureEngine;
});

test('CavemanFix RED-3: FeatureAdminService rejects invalid plan_access_map even in offline/fallback validation', async () => {
  await assert.rejects(
    () => FeatureAdminService.updateFeature('deeptutor', { plan_access_map: { free: 'bogus' as any } }),
    /صلاحية|plan_access_map/i
  );
});

import fs from 'node:fs';
import path from 'node:path';
import { registerSubscriptionAndParentRoutes } from '../api/_lib/subscriptions_and_parent_router';

test('CodeReview Fix 1 (Critical #3): paid features default fail-closed (locked) and gate.require returns 503 on error', async () => {
  for (const paidId of ['deeptutor', 'classroom', 'almotahib', 'book-solutions']) {
    assert.strictEqual(DEFAULT_RESOLVED_FEATURES[paidId].state, 'locked', `${paidId} default state must fail closed to locked`);
    assert.strictEqual(FEATURES_CONFIG[paidId].defaultEnabled, false, `${paidId} defaultEnabled must be false`);
    assert.strictEqual(
      computeEffectiveState(DEFAULT_RESOLVED_FEATURES[paidId].state, {
        userRole: 'student',
        isGracePeriodActive: false,
        stateSource: 'default',
      }),
      'locked'
    );
  }

  const app = express();
  app.use(express.json());
  const gate = createFeatureGate(() => ({
    rpc: async () => ({ data: null, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  }));
  gate.canAccess = async () => {
    throw new Error('simulated internal check boom');
  };
  app.get('/api/protected-check', gate.require('deeptutor'), (_req, res) => {
    res.json({ ok: true });
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/protected-check`);
    assert.strictEqual(res.status, 503, 'gate.require must fail closed with 503 when canAccess throws');
    const json = await res.json();
    assert.strictEqual(json.code, 'FEATURE_CHECK_FAILED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('CodeReview Fix 2 (Critical #2): explicit override and paid plan locks hold for subscribers and Pioneers', async () => {
  assert.strictEqual(
    computeEffectiveState('locked', {
      userRole: 'student',
      isPioneer: true,
      isSubscribed: true,
      requiresSubscription: true,
      isGracePeriodActive: true,
      stateSource: 'override',
    }),
    'locked',
    'Explicit user/tenant/role locked override must not be bypassed by Pioneer, subscriber, or grace period'
  );
  assert.strictEqual(
    computeEffectiveState('locked', {
      userRole: 'teacher',
      isSubscribed: true,
      requiresSubscription: true,
      isGracePeriodActive: false,
      stateSource: 'plan',
    }),
    'locked',
    'Explicit plan locked state must not be bypassed by isSubscribed'
  );

  const pioneerUserId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const db: any = {
    rpc: async () => ({
      data: {
        deeptutor: {
          state: 'locked',
          source: 'override',
          name_ar: 'المعلم الذكي DeepTutor',
          name_en: 'DeepTutor AI',
          unlock_cost: 40,
          requires_subscription: true,
          is_core: false,
          sort_order: 4,
        },
      },
      error: null,
    }),
    from: (table: string) => ({
      select: () => ({
        eq: () => {
          const chain: any = {
            eq: () => chain,
            order: () => chain,
            limit: () => chain,
            maybeSingle: async () => {
              if (table === 'profiles') return { data: { role: 'student', is_pioneer: true }, error: null };
              return { data: null, error: null };
            },
            then: (onFulfilled: any) =>
              Promise.resolve({ data: [], error: null }).then(onFulfilled),
          };
          return chain;
        },
      }),
    }),
  };

  const gate = createFeatureGate(() => db);
  const app = express();
  app.use((req: any, _res, next) => {
    req.user = { id: pioneerUserId };
    next();
  });
  app.get('/api/deeptutor/locked-override', gate.require('deeptutor'), (_req, res) => res.json({ ok: true }));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/deeptutor/locked-override`);
    assert.strictEqual(res.status, 403, 'Pioneer with explicit override=locked must receive 403 FEATURE_LOCKED');
    const json = await res.json();
    assert.strictEqual(json.code, 'FEATURE_LOCKED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('CodeReview Fix 3 (Important #4 & #5): SQL migration seeds school_license/RLS, entitlements preserve school plan_id, and foreign tenantId falls back to mems[0]', async () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase/migrations/20261205000000_platform_features_controller.sql'),
    'utf8'
  );
  assert.ok(sql.includes('"school_license":"enabled"'), 'Migration seed must include school_license');
  assert.ok(sql.includes('is_super_admin_user'), 'Migration must define non-recursive is_super_admin_user RLS helper');
  assert.ok(!sql.includes('CREATE POLICY "Public can read platform_features"'), 'Migration must not expose raw platform_features publicly');
  assert.ok(sql.includes("'source', v_state_source"), 'resolve_user_features must emit state source provenance');

  const userId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const memTenantId = '11111111-1111-4111-8111-111111111111';
  const foreignTenantId = '22222222-2222-4222-8222-222222222222';
  let capturedRpcTenantId: string | null = null;

  const mockAdmin: any = {
    rpc: async (_fn: string, params: any) => {
      capturedRpcTenantId = params.p_tenant_id;
      return { data: {}, error: null };
    },
    from: (table: string) => ({
      select: () => ({
        eq: () => {
          const chain: any = {
            eq: () => chain,
            order: () => chain,
            limit: () => chain,
            maybeSingle: async () => {
              if (table === 'profiles') return { data: { role: 'student', is_pioneer: false, referral_code: 'REF1' }, error: null };
              if (table === 'tenant_subscriptions') {
                return { data: { plan_id: 'school_license', status: 'active', tenants: { name: 'Al-Noor School' } }, error: null };
              }
              if (table === 'user_stats') return { data: { gems: 120, total_xp: 500, current_streak: 3 }, error: null };
              return { data: null, error: null };
            },
            then: (onFulfilled: any) => {
              if (table === 'memberships') {
                return Promise.resolve({ data: [{ tenant_id: memTenantId, role: 'student' }], error: null }).then(onFulfilled);
              }
              return Promise.resolve({ data: [], error: null }).then(onFulfilled);
            },
          };
          return chain;
        },
      }),
    }),
  };

  const app = express();
  app.use(express.json());
  const authMw = (req: any, _res: any, next: any) => {
    req.user = { id: userId };
    next();
  };
  app.use(authMw);
  const gate = createFeatureGate(() => mockAdmin);
  registerFeatureControllerRoutes(app, () => mockAdmin, authMw, (_r: any, _s: any, n: any) => n(), gate);
  registerSubscriptionAndParentRoutes(app, () => mockAdmin, authMw, {
    onFeatureRedeemed: () => gate.invalidate(),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  try {
    // Foreign ?tenantId falls back to mems[0] matching SQL RPC
    const resolvedRes = await fetch(`http://127.0.0.1:${port}/api/features/resolved?tenantId=${foreignTenantId}`);
    assert.strictEqual(resolvedRes.status, 200);
    assert.strictEqual(resolvedRes.headers.get('cache-control'), 'private, no-store');
    assert.strictEqual(capturedRpcTenantId, memTenantId, 'Foreign tenantId must fall back to earliest verified membership');

    // Entitlements return actual school_license plan_id instead of hardcoded school_standard
    const entRes = await fetch(`http://127.0.0.1:${port}/api/subscriptions/entitlements?tenantId=${memTenantId}`);
    assert.strictEqual(entRes.status, 200);
    const entJson = await entRes.json();
    assert.strictEqual(entJson.entitlements.planId, 'school_license');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('CodeReview Fix 4 (Important #6,#7,#9,#10 & Minor #13,#15): prod env block, redeem server cost + invalidation, admin validation, & inline FeatureGuard', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSocialEnv = process.env.VITE_FEATURE_SOCIAL_HUB;
  let invalidatedCount = 0;
  let redeemedCostCaptured = 0;

  const mockAdmin: any = {
    rpc: async (fn: string, params: any) => {
      if (fn === 'resolve_user_features') {
        return {
          data: {
            'social-hub': { state: 'enabled', source: 'global', name_ar: 'ملتقى الطلاب', name_en: 'Social Hub' },
          },
          error: null,
        };
      }
      if (fn === 'redeem_feature_with_points') {
        redeemedCostCaptured = params.p_cost;
        return { data: { success: true, remaining_gems: 60 }, error: null };
      }
      return { data: null, error: null };
    },
    from: (table: string) => ({
      select: () => ({
        or: () => ({
          limit: async () => ({
            data: [{ id: TEST_STUDENT_2_UUID, full_name: 'أحمد علي', username: 'ahmad', role: 'student' }],
            error: null,
          }),
        }),
        eq: (_col: string, val: any) => ({
          maybeSingle: async () => {
            if (table === 'platform_features' && val === 'deeptutor') {
              return { data: { id: 'deeptutor', unlock_cost_gems: 40, is_core: false }, error: null };
            }
            if (table === 'platform_features' && val === 'core-lessons') {
              return { data: { id: 'core-lessons', unlock_cost_gems: 0, is_core: true }, error: null };
            }
            return { data: null, error: null };
          },
        }),
      }),
    }),
  };

  const gate = createFeatureGate(() => mockAdmin);
  const origInvalidate = gate.invalidate;
  gate.invalidate = (scope?: string) => {
    invalidatedCount += 1;
    origInvalidate(scope);
  };

  try {
    // 1. Production blocks VITE_FEATURE_* override
    process.env.NODE_ENV = 'production';
    process.env.VITE_FEATURE_SOCIAL_HUB = 'false';
    const decision = await gate.canAccess({}, 'social-hub');
    assert.strictEqual(decision.state, 'enabled', 'Backend in NODE_ENV=production must ignore VITE_FEATURE_* override');
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevSocialEnv === undefined) delete process.env.VITE_FEATURE_SOCIAL_HUB;
    else process.env.VITE_FEATURE_SOCIAL_HUB = prevSocialEnv;
  }

  // 2. Redeem enforces server unlock_cost_gems and invalidates featureGate + Admin routes
  const app = express();
  app.use(express.json());
  const authMw = (req: any, _res: any, next: any) => {
    req.user = { id: TEST_STUDENT_2_UUID };
    next();
  };
  registerFeatureControllerRoutes(app, () => mockAdmin, authMw, authMw, gate);
  registerSubscriptionAndParentRoutes(app, () => mockAdmin, authMw, {
    onFeatureRedeemed: () => gate.invalidate(),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  try {
    const redeemRes = await fetch(`http://127.0.0.1:${port}/api/gamification/redeem-feature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ featureType: 'deeptutor_unit', targetId: 'deeptutor', cost: 1 }),
    });
    assert.strictEqual(redeemRes.status, 200);
    assert.strictEqual(redeemedCostCaptured, 40, 'Server must charge platform_features.unlock_cost_gems (40), ignoring client cost=1');
    assert.strictEqual(invalidatedCount >= 1, true, 'Redemption must invalidate FeatureGate cache');

    const conflictOvRes = await fetch(`http://127.0.0.1:${port}/api/admin/feature-overrides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feature_id: 'deeptutor', user_id: TEST_STUDENT_2_UUID, role_target: 'student', state: 'locked' }),
    });
    assert.strictEqual(conflictOvRes.status, 400, 'Conflicting multi-target override must be rejected with 400');

    const coreHidePlanRes = await fetch(`http://127.0.0.1:${port}/api/admin/features/core-lessons`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan_access_map: { free: 'hidden' } }),
    });
    assert.strictEqual(coreHidePlanRes.status, 400, 'Hiding is_core inside plan_access_map must be rejected with 400');

    const userSearchRes = await fetch(`http://127.0.0.1:${port}/api/admin/feature-users?q=ahmad(1),x`);
    assert.strictEqual(userSearchRes.status, 200);
    const searchJson = await userSearchRes.json();
    assert.strictEqual(searchJson.users.length, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // 3. Inline FeatureGuard omits page-level navigation buttons
  withMockBrowserStorage((store) => {
    clearFeatureCache();
    store['lms_subscription_enforced'] = 'true';
    const defaults = getCachedFeatures();
    store[CACHE_KEY] = JSON.stringify({
      timestamp: Date.now(),
      scopeKey: 'anon:student:none:free',
      data: {
        ...defaults,
        deeptutor: { ...defaults.deeptutor, state: 'locked', stateSource: 'override', unlockCost: 40, requiresSubscription: true },
      },
    });
    const inlineHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(FeatureGuard, { feature: 'deeptutor', mode: 'inline' }, React.createElement('div', null, 'Blocked'))
      )
    );
    assert.strictEqual(inlineHtml.includes('لوحة التحكم'), false, 'Inline FeatureGuard should omit page navigation buttons');
    clearFeatureCache();
  });

  // 4. Service rejects multi-target overrides before API call
  await assert.rejects(
    () =>
      FeatureAdminService.createOverride({
        feature_id: 'deeptutor',
        user_id: TEST_STUDENT_2_UUID,
        role_target: 'student',
        state: 'locked',
      }),
    /مستهدف واحد/
  );
});
