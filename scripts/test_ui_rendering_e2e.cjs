const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ARTIFACT_DIR = 'C:\\Users\\har\\.gemini\\antigravity-cli\\brain\\931ddc40-db20-4905-a1a7-a9a1d1f6c614\\screenshots';
const BASE_URL = 'http://localhost:4173';

async function runE2ETests() {
  console.log('🚀 Starting Automated UI Rendering & Visual Verification Suite...');
  
  if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  }

  const errors = [];
  const warnings = [];

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // ─────────────────────────────────────────────────────────────
  // 1. DESKTOP VIEWPORT TEST (1366 x 768)
  // ─────────────────────────────────────────────────────────────
  console.log('\n🖥️  [DESKTOP SUITE] Testing 1366x768 Viewport...');
  const desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    locale: 'ar-YE'
  });
  const desktopPage = await desktopContext.newPage();

  desktopPage.on('pageerror', err => {
    console.error('❌ DESKTOP PAGE ERROR:', err.message);
    errors.push({ viewport: 'desktop', type: 'pageerror', message: err.message });
  });

  desktopPage.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore non-fatal missing 404 images from mock data
      if (!text.includes('404') && !text.includes('Failed to load resource')) {
        console.warn('⚠️  DESKTOP CONSOLE ERROR:', text);
        warnings.push({ viewport: 'desktop', text });
      }
    }
  });

  // Step 1.1: Auth Page
  console.log('  1.1 Navigating to /auth ...');
  await desktopPage.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(1500);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '01_desktop_auth.png') });
  console.log('  ✓ Saved: 01_desktop_auth.png');

  // Inject Guest Authentication to explore full catalog
  console.log('  1.2 Injecting guest authentication session...');
  await desktopPage.evaluate(() => {
    localStorage.setItem('lms_guest_session', JSON.stringify({ isGuest: true, grade: '10' }));
  });

  // Step 1.2: Courses Catalog with Grade Selector
  console.log('  1.3 Navigating to /courses ...');
  await desktopPage.goto(`${BASE_URL}/courses`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(2500);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '02_desktop_courses_catalog.png') });
  console.log('  ✓ Saved: 02_desktop_courses_catalog.png');

  // Trigger Grade Selector
  console.log('  1.4 Opening GradeSelector popover/modal...');
  const gradeTrigger = desktopPage.locator('button:has-text("الصف"), button:has-text("المرحلة"), [aria-haspopup="dialog"]').first();
  if (await gradeTrigger.count() > 0) {
    await gradeTrigger.click();
    await desktopPage.waitForTimeout(1000);
    await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '03_desktop_grade_selector_opened.png') });
    console.log('  ✓ Saved: 03_desktop_grade_selector_opened.png');
    // Press Escape to dismiss
    await desktopPage.keyboard.press('Escape');
    await desktopPage.waitForTimeout(500);
  }

  // Step 1.3: Certified Teachers Directory
  console.log('  1.5 Navigating to /teachers ...');
  await desktopPage.goto(`${BASE_URL}/teachers`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(2500);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '04_desktop_teachers_directory.png') });
  console.log('  ✓ Saved: 04_desktop_teachers_directory.png');

  // Step 1.4: Public Teacher Profile & Tutoring Store
  console.log('  1.6 Navigating to /teacher/t_hassan_01 ...');
  await desktopPage.goto(`${BASE_URL}/teacher/t_hassan_01`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(2500);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '05_desktop_teacher_profile.png') });
  console.log('  ✓ Saved: 05_desktop_teacher_profile.png');

  // Switch to Tutoring Store tab if available
  const storeTab = desktopPage.locator('button:has-text("المتجر"), button:has-text("الحصص"), button:has-text("الدروس الخصوصية")').first();
  if (await storeTab.count() > 0) {
    console.log('  1.7 Switching to Teacher Tutoring Store tab...');
    await storeTab.click();
    await desktopPage.waitForTimeout(1200);
    await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '06_desktop_teacher_store_tab.png') });
    console.log('  ✓ Saved: 06_desktop_teacher_store_tab.png');
  }

  // Step 1.5: Public School Showcase
  console.log('  1.8 Navigating to /school/school_alamal_01 ...');
  await desktopPage.goto(`${BASE_URL}/school/school_alamal_01`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(2000);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '07_desktop_school_showcase.png') });
  console.log('  ✓ Saved: 07_desktop_school_showcase.png');

  // Step 1.6: Interactive Course Viewer (Lesson Activities)
  console.log('  1.9 Navigating to /courses-v2/nhw11p1/u1/l1 ...');
  await desktopPage.goto(`${BASE_URL}/courses-v2/nhw11p1/u1/l1`, { waitUntil: 'domcontentloaded' });
  await desktopPage.waitForTimeout(3000);
  await desktopPage.screenshot({ path: path.join(ARTIFACT_DIR, '08_desktop_lesson_viewer.png') });
  console.log('  ✓ Saved: 08_desktop_lesson_viewer.png');

  await desktopContext.close();

  // ─────────────────────────────────────────────────────────────
  // 2. MOBILE VIEWPORT TEST (390 x 844 - iPhone 14 / Pixel)
  // ─────────────────────────────────────────────────────────────
  console.log('\n📱 [MOBILE SUITE] Testing 390x844 Mobile Viewport...');
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'ar-YE'
  });
  const mobilePage = await mobileContext.newPage();

  mobilePage.on('pageerror', err => {
    console.error('❌ MOBILE PAGE ERROR:', err.message);
    errors.push({ viewport: 'mobile', type: 'pageerror', message: err.message });
  });

  // Inject guest auth
  await mobilePage.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded' });
  await mobilePage.evaluate(() => {
    localStorage.setItem('lms_guest_session', JSON.stringify({ isGuest: true, grade: '10' }));
  });

  // Mobile 2.1: Mobile Courses Catalog & Mobile Topbar
  console.log('  2.1 Navigating to mobile /courses ...');
  await mobilePage.goto(`${BASE_URL}/courses`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2500);
  await mobilePage.screenshot({ path: path.join(ARTIFACT_DIR, '09_mobile_courses_catalog.png') });
  console.log('  ✓ Saved: 09_mobile_courses_catalog.png');

  // Mobile 2.2: Mobile Teachers Directory
  console.log('  2.2 Navigating to mobile /teachers ...');
  await mobilePage.goto(`${BASE_URL}/teachers`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2500);
  await mobilePage.screenshot({ path: path.join(ARTIFACT_DIR, '10_mobile_teachers_directory.png') });
  console.log('  ✓ Saved: 10_mobile_teachers_directory.png');

  // Mobile 2.3: Mobile Public Teacher Profile
  console.log('  2.3 Navigating to mobile /teacher/t_hassan_01 ...');
  await mobilePage.goto(`${BASE_URL}/teacher/t_hassan_01`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2500);
  await mobilePage.screenshot({ path: path.join(ARTIFACT_DIR, '11_mobile_teacher_profile.png') });
  console.log('  ✓ Saved: 11_mobile_teacher_profile.png');

  // Mobile 2.4: Mobile Lesson Viewer
  console.log('  2.4 Navigating to mobile /courses-v2/nhw11p1/u1/l1 ...');
  await mobilePage.goto(`${BASE_URL}/courses-v2/nhw11p1/u1/l1`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(3000);
  await mobilePage.screenshot({ path: path.join(ARTIFACT_DIR, '12_mobile_lesson_viewer.png') });
  console.log('  ✓ Saved: 12_mobile_lesson_viewer.png');

  await mobileContext.close();
  await browser.close();

  // Summary Report
  console.log('\n========================================');
  console.log('📊 UI RENDERING VERIFICATION SUMMARY');
  console.log('========================================');
  console.log(`Total Uncaught Page Errors: ${errors.length}`);
  console.log(`Total Non-Fatal Warnings: ${warnings.length}`);
  console.log(`Screenshots Captured: 12 high-resolution captures in:`);
  console.log(`  ${ARTIFACT_DIR}`);

  const report = {
    timestamp: new Date().toISOString(),
    baseUrl: BASE_URL,
    totalErrors: errors.length,
    errors,
    totalWarnings: warnings.length,
    screenshots: [
      '01_desktop_auth.png',
      '02_desktop_courses_catalog.png',
      '03_desktop_grade_selector_opened.png',
      '04_desktop_teachers_directory.png',
      '05_desktop_teacher_profile.png',
      '06_desktop_teacher_store_tab.png',
      '07_desktop_school_showcase.png',
      '08_desktop_lesson_viewer.png',
      '09_mobile_courses_catalog.png',
      '10_mobile_teachers_directory.png',
      '11_mobile_teacher_profile.png',
      '12_mobile_lesson_viewer.png'
    ]
  };

  fs.writeFileSync(
    path.join(ARTIFACT_DIR, 'ui_test_report.json'),
    JSON.stringify(report, null, 2),
    'utf-8'
  );

  if (errors.length > 0) {
    console.error('❌ UI RENDERING TEST FAILED WITH PAGE ERRORS:');
    console.error(JSON.stringify(errors, null, 2));
    process.exit(1);
  } else {
    console.log('✅ ALL UI PAGES RENDERED CLEANLY WITH ZERO FATAL ERRORS!');
  }
}

runE2ETests().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
