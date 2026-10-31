// Setup window & localStorage mock for Node test environment before imports
const mockStorage: Record<string, string> = {};
const mockStorageObj = {
  getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
  setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};
(globalThis as any).localStorage = mockStorageObj;
(globalThis as any).window = {
  localStorage: mockStorageObj,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import {
  SubscriptionAdminService,
  DEFAULT_POINTS_POLICY,
  PLAN_PRESETS
} from '../src/services/subscriptionAdminService';
import { registerSubscriptionAndParentRoutes } from '../api/_lib/subscriptions_and_parent_router';

test('Subscription Admin: validatePlan catches validation errors accurately', () => {
  // 1. Missing ID
  const noId = SubscriptionAdminService.validatePlan({ name_ar: 'خطة تجريبية' });
  assert.strictEqual(noId.valid, false);
  assert.ok(noId.errors.some(e => e.includes('معرّف الخطة')));

  // 2. Invalid ID characters
  const invalidId = SubscriptionAdminService.validatePlan({ id: 'bad id with spaces!', name_ar: 'خطة تجريبية' });
  assert.strictEqual(invalidId.valid, false);

  // 3. Missing Arabic name
  const noName = SubscriptionAdminService.validatePlan({ id: 'valid_id', name_ar: '' });
  assert.strictEqual(noName.valid, false);
  assert.ok(noName.errors.some(e => e.includes('اسم الخطة')));

  // 4. Negative prices
  const negPrice = SubscriptionAdminService.validatePlan({ id: 'valid_id', name_ar: 'اسم صالح', price_yer: -500 });
  assert.strictEqual(negPrice.valid, false);

  // 5. Valid Plan
  const valid = SubscriptionAdminService.validatePlan({
    id: 'term_vip_2026',
    name_ar: 'باقة الترم المميزة',
    price_yer: 15000,
    price_usd: 15
  });
  assert.strictEqual(valid.valid, true);
  assert.strictEqual(valid.errors.length, 0);
});

test('Subscription Admin: PLAN_PRESETS are properly structured and valid', () => {
  assert.ok(PLAN_PRESETS.length >= 3, 'Should have at least 3 presets');
  for (const preset of PLAN_PRESETS) {
    assert.ok(preset.title, 'Preset should have title');
    assert.ok(preset.plan.name_ar, 'Preset should have name_ar');
    const validation = SubscriptionAdminService.validatePlan(preset.plan);
    assert.strictEqual(validation.valid, true, `Preset ${preset.title} should be valid`);
  }
});

test('Subscription Admin: Local cache and plan persistence operations', async () => {
  // 1. Initial plans
  const initialPlans = await SubscriptionAdminService.getAdminPlans();
  assert.ok(Array.isArray(initialPlans), 'Plans should be an array');
  assert.ok(initialPlans.length >= 3, 'Should load default plans');

  // 2. Save a new custom plan
  const newPlan = {
    id: 'test_plan_unit',
    name_ar: 'باقة الاختبار التجريبي',
    name_en: 'Test Unit Plan',
    billing_cycle: 'term' as const,
    price_yer: 9000,
    price_usd: 9,
    features: ['ميزة اختبارية 1', 'ميزة اختبارية 2'],
    limits: { unlimited_lessons: true },
    is_active: true
  };

  const saveRes = await SubscriptionAdminService.savePlan(newPlan);
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.plan?.id, 'test_plan_unit');

  // 3. Verify it is included in getAdminPlans
  const updatedPlans = await SubscriptionAdminService.getAdminPlans();
  const found = updatedPlans.find(p => p.id === 'test_plan_unit');
  assert.ok(found, 'New plan should be found in plans list');
  assert.strictEqual(found?.name_ar, 'باقة الاختبار التجريبي');

  // 4. Delete/deactivate plan
  const delRes = await SubscriptionAdminService.deletePlan('test_plan_unit');
  assert.strictEqual(delRes.success, true);
  const afterDelPlans = await SubscriptionAdminService.getAdminPlans();
  assert.strictEqual(afterDelPlans.some(p => p.id === 'test_plan_unit'), false);
});

test('Subscription Admin: Points policy retrieval and updates', async () => {
  // 1. Default policy
  const policy = await SubscriptionAdminService.getPointsPolicy();
  assert.strictEqual(typeof policy.isGracePeriodEnabled, 'boolean');
  assert.strictEqual(typeof policy.lessonCompletionReward, 'number');
  assert.strictEqual(policy.referralRewardInviter, 100);

  // 2. Update policy
  const updateRes = await SubscriptionAdminService.updatePointsPolicy({
    quizMasteryReward: 55,
    emergencyFreeAccess: true
  });

  assert.strictEqual(updateRes.success, true);
  assert.strictEqual(updateRes.policy.quizMasteryReward, 55);
  assert.strictEqual(updateRes.policy.emergencyFreeAccess, true);

  // 3. Verify updated policy is cached
  const verified = await SubscriptionAdminService.getPointsPolicy();
  assert.strictEqual(verified.quizMasteryReward, 55);
  assert.strictEqual(verified.emergencyFreeAccess, true);
});

test('Backend API: Superadmin Subscription Plans & Points Policy endpoints', async () => {
  const app = express();
  app.use(express.json());

  // Mock supabase admin client
  const mockDbPlans = [
    { id: 'free', name_ar: 'الخطة الأساسية', sort_order: 1, is_active: true },
    { id: 'term_pass', name_ar: 'باقة الترم', sort_order: 2, is_active: true }
  ];

  const mockAdmin = () => ({
    from: (table: string) => {
      if (table === 'subscription_plans') {
        return {
          select: () => ({
            order: () => Promise.resolve({ data: mockDbPlans, error: null })
          }),
          upsert: (record: any) => {
            const idx = mockDbPlans.findIndex(p => p.id === record.id);
            if (idx >= 0) mockDbPlans[idx] = record;
            else mockDbPlans.push(record);
            return {
              select: () => ({
                single: () => Promise.resolve({ data: record, error: null })
              })
            };
          },
          update: (fields: any) => ({
            eq: (_col: string, val: any) => {
              const item = mockDbPlans.find(p => p.id === val);
              if (item) Object.assign(item, fields);
              return Promise.resolve({ error: null });
            }
          }),
          delete: () => ({
            eq: (_col: string, val: any) => {
              const idx = mockDbPlans.findIndex(p => p.id === val);
              if (idx >= 0) mockDbPlans.splice(idx, 1);
              return Promise.resolve({ error: null });
            }
          })
        };
      }
      return {
        select: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
        upsert: () => Promise.resolve({ error: null })
      };
    }
  });

  const mockAuth = (req: any, res: any, next: any) => {
    req.user = { id: 'admin-1', role: 'super_admin' };
    next();
  };

  registerSubscriptionAndParentRoutes(app, mockAdmin, mockAuth);

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://localhost:${port}`;

  try {
    // 1. GET /api/admin/subscription-plans
    const getPlansRes = await fetch(`${baseUrl}/api/admin/subscription-plans`);
    assert.strictEqual(getPlansRes.status, 200);
    const plansData = await getPlansRes.json();
    assert.strictEqual(plansData.success, true);
    assert.ok(Array.isArray(plansData.plans));
    assert.strictEqual(plansData.plans.length, 2);

    // 2. POST /api/admin/subscription-plans (Create plan)
    const createRes = await fetch(`${baseUrl}/api/admin/subscription-plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'annual_vip_test',
        name_ar: 'باقة VIP السنوية',
        price_yer: 25000,
        price_usd: 25
      })
    });
    assert.strictEqual(createRes.status, 200);
    const createdData = await createRes.json();
    assert.strictEqual(createdData.success, true);
    assert.strictEqual(createdData.plan.id, 'annual_vip_test');

    // 3. GET /api/admin/points-policy
    const getPolicyRes = await fetch(`${baseUrl}/api/admin/points-policy`);
    assert.strictEqual(getPolicyRes.status, 200);
    const policyData = await getPolicyRes.json();
    assert.strictEqual(policyData.success, true);
    assert.ok(policyData.policy);
    assert.strictEqual(typeof policyData.policy.isGracePeriodEnabled, 'boolean');

    // 4. POST /api/admin/points-policy (Update policy)
    const updatePolicyRes = await fetch(`${baseUrl}/api/admin/points-policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lessonCompletionReward: 30,
        voucherCodePrefix: 'TEST-YEM'
      })
    });
    assert.strictEqual(updatePolicyRes.status, 200);
    const updatedPolicyData = await updatePolicyRes.json();
    assert.strictEqual(updatedPolicyData.policy.lessonCompletionReward, 30);
    assert.strictEqual(updatedPolicyData.policy.voucherCodePrefix, 'TEST-YEM');

    // 5. DELETE /api/admin/subscription-plans/:id
    const delRes = await fetch(`${baseUrl}/api/admin/subscription-plans/annual_vip_test`, {
      method: 'DELETE'
    });
    assert.strictEqual(delRes.status, 200);
    const delData = await delRes.json();
    assert.strictEqual(delData.success, true);
  } finally {
    server.close();
  }
});

test('Subscription Quota: Safe denominator math and warning/critical threshold transitions', () => {
  const calculateQuotaState = (active: number, max: number, isSnoozed: boolean) => {
    const safeMax = max > 0 ? max : 500;
    const usagePercent = Math.min(100, Math.round(((active || 0) / safeMax) * 100));
    const isWarning = usagePercent >= 85 && usagePercent < 95;
    const isCritical = usagePercent >= 95;
    const shouldDisplayBanner = usagePercent >= 85 && (!isSnoozed || usagePercent >= 95);

    return { safeMax, usagePercent, isWarning, isCritical, shouldDisplayBanner };
  };

  // 1. Division-by-zero protection when max is 0 or negative
  const zeroMax = calculateQuotaState(50, 0, false);
  assert.strictEqual(zeroMax.safeMax, 500);
  assert.strictEqual(zeroMax.usagePercent, 10);
  assert.strictEqual(zeroMax.shouldDisplayBanner, false);

  // 2. Normal usage (70% - no banner)
  const normal = calculateQuotaState(350, 500, false);
  assert.strictEqual(normal.usagePercent, 70);
  assert.strictEqual(normal.isWarning, false);
  assert.strictEqual(normal.isCritical, false);
  assert.strictEqual(normal.shouldDisplayBanner, false);

  // 3. Warning threshold (88% - dismissible when snoozed)
  const warning = calculateQuotaState(440, 500, false);
  assert.strictEqual(warning.usagePercent, 88);
  assert.strictEqual(warning.isWarning, true);
  assert.strictEqual(warning.isCritical, false);
  assert.strictEqual(warning.shouldDisplayBanner, true);

  const warningSnoozed = calculateQuotaState(440, 500, true);
  assert.strictEqual(warningSnoozed.shouldDisplayBanner, false, 'Warning banner must be dismissible when snoozed');

  // 4. Critical threshold (96% - persistent even when snoozed)
  const critical = calculateQuotaState(480, 500, true);
  assert.strictEqual(critical.usagePercent, 96);
  assert.strictEqual(critical.isWarning, false);
  assert.strictEqual(critical.isCritical, true);
  assert.strictEqual(critical.shouldDisplayBanner, true, 'Critical banner (>=95%) MUST NOT be dismissible');
});
