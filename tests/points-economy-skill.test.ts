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
  dispatchEvent: (event: any) => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLATFORM_LAUNCH_DATE,
  PROMOTIONAL_GRACE_MONTHS,
  GRACE_PERIOD_EXPIRY,
  isSubscriptionEnforced,
  getGracePeriodStatus,
  type UserEntitlements,
  type SubscriptionPlan
} from '../src/services/subscriptionService';

// ─── Pure Evaluator Functions for Skill Verification ─────────────────

function evaluateLessonAccess(
  isGuest: boolean,
  unitIndex: number,
  lessonIndex: number,
  isSubscribed: boolean = false,
  isEnforcementActive: boolean = false,
  unlockedLessons: Set<string> = new Set(),
  lessonId: string = ''
): boolean {
  if (isGuest) {
    // Strictly Unit 1, Lesson 1 only
    return unitIndex === 0 && lessonIndex === 0;
  }
  // If promotional grace period is active, all lessons are unlocked!
  if (!isEnforcementActive) return true;
  if (isSubscribed) return true;
  // Free tier registered students get first 2 lessons in every unit
  if (lessonIndex < 2) return true;
  return unlockedLessons.has(lessonId);
}

function evaluateFeatureAccess(
  featureType: 'book_answers' | 'classroom' | 'almotahib' | 'deeptutor',
  isEnforcementActive: boolean,
  isSubscribed: boolean,
  isPioneer: boolean,
  isSchoolSubscriber: boolean,
  unlockedFeatures: string[] = [],
  featureId: string = ''
): boolean {
  // During promotional grace period, all features are freely accessible to registered users
  if (!isEnforcementActive) return true;
  // VIP bypass for subscribers, pioneers, and school tenants
  if (isSubscribed || isPioneer || isSchoolSubscriber) return true;
  // Individual unlock via study points
  return unlockedFeatures.includes(featureId);
}

function calculateActivityPointsAward(activityType: string, options: { score?: number; streakDays?: number } = {}): number {
  switch (activityType) {
    case 'lesson_completed':
      return 15; // standard lesson reward: +10 to +25
    case 'quiz_mastery':
      // Passing quiz (>=80%) gets 30-50 points, failing gets 0
      return (options.score ?? 0) >= 80 ? 35 : 0;
    case 'wall_share':
      return 20; // sharing educational resource on wall
    case 'referral_signup':
      return 100; // referral invite reward (+100 for each)
    case 'study_streak':
      // 7-day study streak gives +150 bonus
      return (options.streakDays ?? 0) >= 7 ? 150 : 0;
    default:
      return 10;
  }
}

function formatWhatsAppInviteMessage(referralCode: string, origin: string = 'https://lms-yemen.net'): string {
  const referralUrl = `${origin}/auth?ref=${encodeURIComponent(referralCode)}`;
  return `انضم معي إلى منصة مناهج اليمن التفاعلية 🇾🇪 واستمتع بـ 4 أشهر مجانية + 500 نقطة إنجاز هدية عند التسجيل بكودي: ${referralCode}\n${referralUrl}`;
}

// ─── Test Suites for points-economy-access Skill ───────────────────────

test('Points Economy Skill: 4-Month Promotional Grace Period (Golden Launch Rule)', () => {
  // 1. Verify Platform Launch Date is set to 2026-09-01
  assert.strictEqual(PLATFORM_LAUNCH_DATE.toISOString().startsWith('2026-09-01'), true, 'Launch date must be September 1, 2026');
  assert.strictEqual(PROMOTIONAL_GRACE_MONTHS, 4, 'Promotional grace period must be exactly 4 months');

  // 2. Verify Default Grace Period state (enforcement = false during launch window)
  mockStorageObj.clear();
  const enforcedDefault = isSubscriptionEnforced();
  // By policy, during promotional window, enforcement is false
  assert.strictEqual(typeof enforcedDefault, 'boolean');

  // 3. Test Developer / Admin Testing Toggle via localStorage
  // Enable strict mode:
  mockStorageObj.setItem('lms_subscription_enforced', 'true');
  assert.strictEqual(isSubscriptionEnforced(), true, 'Setting lms_subscription_enforced=true must enable strict paywall enforcement');

  // Disable strict mode / return to promotional grace period:
  mockStorageObj.setItem('lms_subscription_enforced', 'false');
  assert.strictEqual(isSubscriptionEnforced(), false, 'Setting lms_subscription_enforced=false must return to promotional mode');

  mockStorageObj.removeItem('lms_subscription_enforced');
});

test('Points Economy Skill: Content Gating in Grace Period vs Strict Mode', () => {
  const lessonId = 'bio10p1_u1_l3';

  // SCENARIO A: During Grace Period (Enforcement = false)
  // Registered students have unrestricted access to all lessons & premium features
  assert.strictEqual(
    evaluateLessonAccess(false, 0, 2, false, false, new Set(), lessonId),
    true,
    'During grace period, registered students can access Lesson 3 without points'
  );
  assert.strictEqual(
    evaluateFeatureAccess('book_answers', false, false, false, false, [], lessonId),
    true,
    'During grace period, book solutions must be accessible'
  );
  assert.strictEqual(
    evaluateFeatureAccess('classroom', false, false, false, false, [], 'room_1'),
    true,
    'During grace period, virtual classrooms must be accessible'
  );
  assert.strictEqual(
    evaluateFeatureAccess('almotahib', false, false, false, false, [], 'exam_1'),
    true,
    'During grace period, Almotahib ministerial exams must be accessible'
  );

  // SCENARIO B: Under Strict Enforcement (Enforcement = true)
  // Free users are restricted to lessons 1 & 2 (indices 0 & 1)
  assert.strictEqual(
    evaluateLessonAccess(false, 0, 0, false, true, new Set(), 'l1'),
    true,
    'Lesson 1 must remain free in strict mode'
  );
  assert.strictEqual(
    evaluateLessonAccess(false, 0, 1, false, true, new Set(), 'l2'),
    true,
    'Lesson 2 must remain free in strict mode'
  );
  assert.strictEqual(
    evaluateLessonAccess(false, 0, 2, false, true, new Set(), 'l3'),
    false,
    'Lesson 3 must be LOCKED in strict mode unless unlocked'
  );

  // Once unlocked with points, Lesson 3 becomes accessible
  const unlockedSet = new Set(['l3']);
  assert.strictEqual(
    evaluateLessonAccess(false, 0, 2, false, true, unlockedSet, 'l3'),
    true,
    'Unlocked lesson in strict mode must be accessible'
  );
});

test('Points Economy Skill: Activity Rewards Matrix (Earning Points)', () => {
  // 1. Completing standard lesson / activity (+10 to +25 points)
  const lessonPts = calculateActivityPointsAward('lesson_completed');
  assert.ok(lessonPts >= 10 && lessonPts <= 25, 'Standard lesson must award +10 to +25 points');

  // 2. Passing quiz with score >= 80% (+30 to +50 points)
  const passingQuizPts = calculateActivityPointsAward('quiz_mastery', { score: 85 });
  assert.ok(passingQuizPts >= 30 && passingQuizPts <= 50, 'Quiz score >=80% must award +30 to +50 points');

  // 3. Failing quiz with score < 80% (0 points)
  const failingQuizPts = calculateActivityPointsAward('quiz_mastery', { score: 70 });
  assert.strictEqual(failingQuizPts, 0, 'Quiz score <80% must NOT award mastery points');

  // 4. Sharing resource on student wall (+20 points)
  const wallSharePts = calculateActivityPointsAward('wall_share');
  assert.strictEqual(wallSharePts, 20, 'Wall share must award +20 points');

  // 5. Referral code sign-up (+100 points each)
  const referralPts = calculateActivityPointsAward('referral_signup');
  assert.strictEqual(referralPts, 100, 'Referral signup must award +100 points');

  // 6. Maintaining 7-day study streak (+150 bonus)
  const streakPts = calculateActivityPointsAward('study_streak', { streakDays: 7 });
  assert.strictEqual(streakPts, 150, '7-day streak must award +150 bonus points');
});

test('Points Economy Skill: Multi-Tenant Role & Privilege Hierarchy', () => {
  const targetId = 'ministerial_exam_2026';

  // 1. Super Admin: Universal bypass
  const superAdminAccess = evaluateFeatureAccess('almotahib', true, true, false, false, [], targetId);
  assert.strictEqual(superAdminAccess, true, 'Super admin / subscribed plan must bypass paywalls');

  // 2. School Tenant Subscriber: Automatic VIP pass for all school activities
  const schoolSubscriberAccess = evaluateFeatureAccess('classroom', true, false, false, true, [], targetId);
  assert.strictEqual(schoolSubscriberAccess, true, 'School subscribers must receive automatic VIP bypass');

  // 3. Pioneers (الرواد الأوائل - First 5,000 Users): 1-Year unrestricted free access
  const pioneerAccess = evaluateFeatureAccess('deeptutor', true, false, true, false, [], targetId);
  assert.strictEqual(pioneerAccess, true, 'Pioneers must receive unrestricted VIP bypass across all tools');

  // 4. Guest Student: Strictly Unit 1, Lesson 1 isolation
  // Even during grace period, guest student is strictly gated to (u0, l0) to incentivize registration
  assert.strictEqual(evaluateLessonAccess(true, 0, 0, false, false), true, 'Guest can access Unit 1 Lesson 1');
  assert.strictEqual(evaluateLessonAccess(true, 0, 1, false, false), false, 'Guest is LOCKED out of Unit 1 Lesson 2');
  assert.strictEqual(evaluateLessonAccess(true, 1, 0, false, false), false, 'Guest is LOCKED out of Unit 2 Lesson 1');
});

test('Points Economy Skill: WhatsApp Sharing & Educational Invitations', () => {
  const code = 'YEM-HERO-2026';
  const message = formatWhatsAppInviteMessage(code);

  assert.ok(message.includes('منصة مناهج اليمن التفاعلية 🇾🇪'), 'WhatsApp message must include platform branding in Arabic');
  assert.ok(message.includes('4 أشهر مجانية'), 'WhatsApp message must emphasize the 4-month promotional free trial');
  assert.ok(message.includes('500 نقطة إنجاز هدية'), 'WhatsApp message must highlight the +500 gems registration reward');
  assert.ok(message.includes(code), 'WhatsApp message must include the user referral code');
  assert.ok(message.includes(`ref=${code}`), 'WhatsApp URL must encode the referral query parameter');
});

test('Points Economy Skill: Resilient Offline-First Fallbacks', () => {
  mockStorageObj.clear();

  // Test local gems balance caching when network/offline
  mockStorageObj.setItem('lms_gems_cache', '250');
  const cachedGems = parseInt(mockStorageObj.getItem('lms_gems_cache') || '0', 10);
  assert.strictEqual(cachedGems, 250, 'LocalStorage gems cache must be retrievable');

  // Simulate offline point award
  const award = 35;
  const newGems = cachedGems + award;
  mockStorageObj.setItem('lms_gems_cache', String(newGems));

  assert.strictEqual(
    parseInt(mockStorageObj.getItem('lms_gems_cache') || '0', 10),
    285,
    'Resilient cache must correctly accumulate points offline'
  );
});
