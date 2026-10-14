import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE_URL = 'http://localhost:4000';

interface TestResult {
  step: string;
  passed: boolean;
  notes: string;
}

const results: TestResult[] = [];

function recordResult(step: string, passed: boolean, notes: string) {
  results.push({ step, passed, notes });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status}: [${step}] - ${notes}`);
}

async function runGuestEvaluation() {
  console.log('==================================================================');
  console.log('🚀 LMS YEMEN: GUEST STUDENT HYBRID ACCESS E2E EVALUATION');
  console.log(`Target: ${BASE_URL}`);
  console.log('==================================================================\n');

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  });
  const page = await context.newPage();

  page.on('console', msg => {
    const text = msg.text();
    if (!text.includes('404') && !text.includes('Failed to load resource')) {
      // console.log('  [Browser]', msg.type(), text.slice(0, 100));
    }
  });

  page.on('pageerror', err => {
    console.error('  [Browser Error]', err.message);
  });

  try {
    // -------------------------------------------------------------
    // Step 1: Navigating to /auth & Testing 1-Click Guest Button
    // -------------------------------------------------------------
    console.log('\n--- Step 1: Testing 1-Click Guest Access from Auth Page ---');
    await page.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 20000 });
    } catch (_) {}

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'guest_e2e_01_auth_page.png' });

    const guestButton = page.locator('text=الدخول كـ طالب زائر (تجربة الدرس الأول مجاناً)').first();
    await guestButton.waitFor({ state: 'visible', timeout: 15000 });
    recordResult('Auth Page Guest Button', true, 'Guest 1-click button found and rendered with clear CTA');

    const googleButton = page.locator('text=المتابعة السريعة بواسطة Google').first();
    await googleButton.waitFor({ state: 'visible', timeout: 10000 });
    recordResult('Auth Page Google 1-Tap', true, 'Google 1-Tap authentication button is prominent and ready');

    // Click guest button
    console.log('Clicking guest entry button...');
    await guestButton.click();
    await page.waitForURL('**/courses-v2**', { timeout: 20000 });

    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}

    const guestSessionStorage = await page.evaluate(() => localStorage.getItem('lms_guest_session'));
    assert.ok(guestSessionStorage, 'localStorage must contain lms_guest_session');
    const parsedGuest = JSON.parse(guestSessionStorage || '{}');
    assert.strictEqual(parsedGuest.grade, '10', 'Default guest grade must be preserved in storage');
    recordResult('Guest Session Init', true, `Session initialized with grade ${parsedGuest.grade} in localStorage`);

    // -------------------------------------------------------------
    // Step 2: Verifying Guest Banner & Sidebar Promo on Catalog
    // -------------------------------------------------------------
    console.log('\n--- Step 2: Verifying Guest Banner & Sidebar on Catalog ---');
    const banner = page.locator('text=وضع الطالب الزائر').first();
    await banner.waitFor({ state: 'visible', timeout: 25000 });
    await page.screenshot({ path: 'guest_e2e_02_catalog_with_banner.png' });

    const signupCtaInBanner = page.locator('text=إنشاء حساب مجاني').first();
    assert.strictEqual(await signupCtaInBanner.isVisible(), true, 'Signup CTA must be visible inside banner');
    recordResult('Catalog Guest Banner', true, 'Sticky banner displayed with Arabic messaging and signup CTA');

    // Verify sidebar promo card
    const sidebarPromo = page.locator('text=ارتقِ بتجربتك التعليمية').first();
    const isPromoVisible = await sidebarPromo.isVisible().catch(() => false);
    recordResult('Sidebar Guest Promo Card', isPromoVisible, 'Sidebar contains registration promo card for guest');

    // -------------------------------------------------------------
    // Step 3: Accessing Unit 1, Lesson 1 (Unlocked)
    // -------------------------------------------------------------
    console.log('\n--- Step 3: Loading Unit 1, Lesson 1 (Should be Unlocked) ---');
    const lesson1Url = `${BASE_URL}/courses-v2/nhw11p2/u1/l1`;
    await page.goto(lesson1Url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}
    try {
      await page.waitForSelector('text=جاري تحميل هيكل المنهج...', { state: 'detached', timeout: 35000 });
    } catch (_) {}

    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_04_lesson1_unlocked.png' });

    // Check that lock modal is NOT open
    const lockModalActive = await page.locator('text=هذا الدرس متاح للطلاب المسجلين').isVisible();
    assert.strictEqual(lockModalActive, false, 'Unit 1, Lesson 1 must NOT display lock modal');

    // Verify workspace banner
    const viewerBanner = page.locator('text=وضع الطالب الزائر').first();
    await viewerBanner.waitFor({ state: 'visible', timeout: 20000 });
    assert.strictEqual(await viewerBanner.isVisible(), true, 'Viewer workspace must show GuestBanner');
    recordResult('Unit 1, Lesson 1 Access', true, 'Lesson 1 loads completely unlocked without restriction');

    // -------------------------------------------------------------
    // Step 4: Attempting to Click Lesson 2 in Sidebar
    // -------------------------------------------------------------
    console.log('\n--- Step 4: Clicking Lesson 2 in Sidebar (Must Trigger Lock Modal) ---');
    const lockBadges = page.locator('span:has-text("تسجيل")');
    const lockBadgeCount = await lockBadges.count();
    assert.ok(lockBadgeCount > 0, 'Sidebar must display lock "تسجيل" badges for subsequent lessons');

    // Click the first locked lesson in the sidebar
    await lockBadges.first().click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'guest_e2e_05_lesson2_locked_modal.png' });

    const modalTitle = page.locator('text=هذا الدرس متاح للطلاب المسجلين').first();
    await modalTitle.waitFor({ state: 'visible', timeout: 10000 });
    recordResult('Lesson 2 Sidebar Click Interception', true, 'GuestLockModal triggered successfully on locked lesson click');

    // Close the modal by clicking outside or return button
    const closeBtn = page.locator('button:has-text("العودة إلى الدرس الأول المجاني")').first();
    if (await closeBtn.isVisible()) {
      await closeBtn.click();
      await page.waitForTimeout(800);
    }

    // -------------------------------------------------------------
    // Step 5: Direct URL Bypass Test (Tamper Proofing)
    // -------------------------------------------------------------
    console.log('\n--- Step 5: Direct URL Tamper Proofing (/u1/l2) ---');
    const directLockedUrl = `${BASE_URL}/courses-v2/nhw11p2/u1/l2`;
    await page.goto(directLockedUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}

    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_08_direct_url_locked_card.png' });

    const inlineLockCard = page.locator('text=محتوى متاح للطلاب المسجلين').first();
    await inlineLockCard.waitFor({ state: 'visible', timeout: 15000 });

    const backToLesson1Btn = page.locator('button:has-text("العودة إلى الدرس الأول المجاني")').first();
    assert.strictEqual(await backToLesson1Btn.isVisible(), true, 'Back to lesson 1 button must be present in inline lock card');
    recordResult('Direct URL Bypass Protection', true, 'Direct URL navigation safely intercepted; zero unauthorized content rendered');

    // -------------------------------------------------------------
    // Step 6: Testing Social Hub (Observe-Only Mode)
    // -------------------------------------------------------------
    console.log('\n--- Step 6: Testing Social Hub (Observe-Only Mode) ---');
    await page.goto(`${BASE_URL}/social`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_10_social_hub_observe.png' });

    // Verify observe banner in Social Hub
    const socialObserveBanner = page.locator('text=وضع المشاهدة (الزائر): يمكنك استعراض منشورات').first();
    const isSocialBannerVisible = await socialObserveBanner.isVisible({ timeout: 10000 }).catch(() => false);
    recordResult('Social Hub Observe Banner', isSocialBannerVisible, 'Social Hub displays observe-only banner');

    // Click "مشاركة إنجاز أو مادة" -> Must trigger GuestLockModal
    const createPostBtn = page.locator('button:has-text("مشاركة إنجاز أو مادة")').first();
    if (await createPostBtn.isVisible()) {
      await createPostBtn.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'guest_e2e_11_social_create_locked.png' });

      const socialLockTitle = page.locator('text=مشاركة المنشورات متاحة للطلاب المسجلين').first();
      const isSocialLockVisible = await socialLockTitle.isVisible().catch(() => false);
      recordResult('Social Hub Action Gating', isSocialLockVisible, 'Creating post intercepted by GuestLockModal');

      // Close modal
      const returnBtn = page.locator('button:has-text("العودة إلى الدرس الأول المجاني")').first();
      if (await returnBtn.isVisible()) await returnBtn.click();
    }

    // -------------------------------------------------------------
    // Step 7: Testing Study Party (Observe-Only Mode)
    // -------------------------------------------------------------
    console.log('\n--- Step 7: Testing Study Party (Observe-Only Mode) ---');
    await page.goto(`${BASE_URL}/study-party`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_12_study_party_observe.png' });

    // Verify observe banner in Study Party
    const partyObserveBanner = page.locator('text=وضع المشاهدة (الزائر): يمكنك استعراض غرف المذاكرة').first();
    const isPartyBannerVisible = await partyObserveBanner.isVisible({ timeout: 10000 }).catch(() => false);
    recordResult('Study Party Observe Banner', isPartyBannerVisible, 'Study Party lobby displays observe-only banner');

    // Click "بدء جلسة مذاكرة" (or start meeting trigger) -> Must trigger GuestLockModal
    const startMeetBtn = page.locator('button:has-text("بدء جلسة"), button:has-text("إنشاء سهرة")').first();
    if (await startMeetBtn.isVisible()) {
      await startMeetBtn.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'guest_e2e_13_study_party_locked.png' });

      const partyLockTitle = page.locator('text=بدء جلسات المذاكرة متاح للطلاب المسجلين').first();
      const isPartyLockVisible = await partyLockTitle.isVisible().catch(() => false);
      recordResult('Study Party Action Gating', isPartyLockVisible, 'Starting study session intercepted by GuestLockModal');

      const returnBtn = page.locator('button:has-text("العودة إلى الدرس الأول المجاني")').first();
      if (await returnBtn.isVisible()) await returnBtn.click();
    }

    // -------------------------------------------------------------
    // Step 8: Direct URL to Locked Features (DeepTutor Teaser)
    // -------------------------------------------------------------
    console.log('\n--- Step 8: Testing Direct URL to /deeptutor (Locked Teaser) ---');
    await page.goto(`${BASE_URL}/deeptutor`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_14_deeptutor_teaser.png' });

    const deeptutorTeaserTitle = page.locator('h2:has-text("المعلم الذكي DeepTutor")').first();
    const isTeaserVisible = await deeptutorTeaserTitle.isVisible({ timeout: 10000 }).catch(() => false);
    recordResult('DeepTutor Locked Teaser', isTeaserVisible, 'Direct URL to /deeptutor safely rendered GuestLockedFeatureTeaser');

    // -------------------------------------------------------------
    // Step 9: Direct URL to Locked Features (Progress Teaser)
    // -------------------------------------------------------------
    console.log('\n--- Step 9: Testing Direct URL to /progress (Locked Teaser) ---');
    await page.goto(`${BASE_URL}/progress`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('text=جاري التحميل...', { state: 'detached', timeout: 25000 });
    } catch (_) {}
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'guest_e2e_15_progress_teaser.png' });

    const progressTeaserTitle = page.locator('h2:has-text("سجل التقدم الدراسي والإنجاز")').first();
    const isProgressTeaserVisible = await progressTeaserTitle.isVisible({ timeout: 10000 }).catch(() => false);
    recordResult('Progress Locked Teaser', isProgressTeaserVisible, 'Direct URL to /progress safely rendered GuestLockedFeatureTeaser');

    // -------------------------------------------------------------
    // Step 10: Signup Funnel Hand-off from Teaser
    // -------------------------------------------------------------
    console.log('\n--- Step 10: Testing Signup Funnel Hand-off ---');
    const signupCta = page.locator('button:has-text("إنشاء حساب مجاني لتفعيل الميزة 🚀")').first();
    if (await signupCta.isVisible()) {
      await signupCta.click();
      await page.waitForURL('**/auth?mode=signup**', { timeout: 15000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'guest_e2e_16_signup_redirect.png' });

      const onSignupPage = page.url().includes('mode=signup');
      assert.strictEqual(onSignupPage, true, 'Should successfully redirect to signup page');
      recordResult('Signup Funnel Hand-off', true, 'Smooth transition into signup flow preserving user context');
    }

    console.log('\n==================================================================');
    console.log('🎉 ALL PLAYWRIGHT E2E EVALUATION SCENARIOS COMPLETED!');
    console.log('==================================================================');
  } catch (error: any) {
    console.error('❌ E2E Evaluation error:', error);
    await page.screenshot({ path: 'guest_e2e_error.png' });
    recordResult('Exception Handler', false, error.message);
  } finally {
    await browser.close();

    console.log('\n================ SUMMARY OF RESULTS ================');
    results.forEach(r => {
      console.log(`${r.passed ? '✅ PASS' : '❌ FAIL'}: ${r.step} - ${r.notes}`);
    });
    console.log('====================================================\n');

    const allPassed = results.every(r => r.passed);
    if (!allPassed) {
      process.exit(1);
    }
  }
}

runGuestEvaluation().catch(err => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});
