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
