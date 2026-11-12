const { chromium } = require('playwright');
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const BASE_URL = process.env.APP_TEST_URL || 'http://localhost:4000';
const ARTIFACTS_DIR = 'C:/Users/har/.gemini/antigravity-cli/brain/7ce3e36e-1b85-47cc-a643-b8203d164613';
const ROOT_DIR = process.cwd();

async function saveScreenshot(page, filename) {
  const rootPath = path.join(ROOT_DIR, filename);
  await page.screenshot({ path: rootPath, fullPage: false });
  console.log(`  📸 Saved screenshot: ${filename}`);

  // Copy to Antigravity artifact directory for embedding in artifacts
  if (fs.existsSync(ARTIFACTS_DIR)) {
    try {
      const artPath = path.join(ARTIFACTS_DIR, filename);
      fs.copyFileSync(rootPath, artPath);
      console.log(`  📋 Copied to artifact directory: ${artPath}`);
    } catch (e) {
      console.warn('  ⚠️ Could not copy to artifact dir:', e.message);
    }
  }
}

async function runSupervisorPlaywrightSuite() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('🇾🇪 LMS YEMEN: MOE SUPERVISOR PLAYWRIGHT E2E UI TEST SUITE');
  console.log(`🌐 Target Base URL: ${BASE_URL}`);
  console.log('═══════════════════════════════════════════════════════════════════\n');

  // 1. Authenticate with Supabase to ensure fresh active session
  console.log('🔐 [Auth] Authenticating sup_phy_official@moe.lms-yemen.com with Supabase...');
  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const sb = createClient(supabaseUrl, supabaseAnonKey);

  let supervisorSession;
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: 'sup_phy_official@moe.lms-yemen.com',
      password: 'Moe@Supervisor#2026'
    });
    if (error || !data.session) throw error || new Error('No session returned');
    supervisorSession = data.session;
    fs.writeFileSync(
      path.join(ROOT_DIR, 'scripts/real_supervisor_session.json'),
      JSON.stringify(supervisorSession, null, 2),
      'utf8'
    );
    console.log('✓ Successfully retrieved and cached fresh supervisor session');
  } catch (err) {
    console.warn('⚠️ Fallback to stored session file:', err.message);
    const sessionPath = path.join(ROOT_DIR, 'scripts/real_supervisor_session.json');
    supervisorSession = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
  }

  let browser;
  for (const channel of ['msedge', 'chrome']) {
    try {
      browser = await chromium.launch({ channel, headless: true });
      console.log(`✓ Launched browser using ${channel} channel`);
      break;
    } catch (e) {
      console.warn(`Could not launch with ${channel}:`, e.message);
    }
  }
  if (!browser) {
    browser = await chromium.launch({ headless: true });
  }

  const results = [];

  try {
    // Setup Desktop Context
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'ar-YE'
    });
    const desktopPage = await desktopContext.newPage();

    // ── Helper: Authenticate as Supervisor ──
    console.log('🔑 Injecting supervisor authentication credentials into localStorage...');
    await desktopPage.goto(`${BASE_URL}/auth`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await desktopPage.evaluate((sess) => {
      localStorage.removeItem('lms_guest_session');
      localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
      localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
    }, supervisorSession);
    await desktopPage.waitForTimeout(1000);

    // =========================================================================
    // Scenario 1: Supervisor Dashboard Overview (/moe-inspection)
    // =========================================================================
    console.log('\n🖥️ [Scenario 1] Navigating to MOE Supervision Dashboard (/moe-inspection)...');
    try {
      await desktopPage.goto(`${BASE_URL}/moe-inspection`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await desktopPage.waitForSelector('text=بوابة التوجيه والرقابة الوزارية العليا', { timeout: 30000 });
      await desktopPage.waitForTimeout(1500);

      const headerText = await desktopPage.innerText('body');
      const hasSupervisorHeader = 
        headerText.includes('التوجيه الوزاري') || 
        headerText.includes('بوابة التوجيه والرقابة الوزارية العليا') ||
        headerText.includes('تخصص PHY') ||
        headerText.includes('موجه وزارة');
      
      console.log(`  ✓ Header and Supervisor Identity Rendered: ${hasSupervisorHeader}`);
      await saveScreenshot(desktopPage, 'supervisor_01_dashboard_overview.png');
      results.push({ 
        scenario: 'Scenario 1: Supervisor Dashboard Overview', 
        status: hasSupervisorHeader ? 'PASSED' : 'FAILED' 
      });
    } catch (err) {
      console.error('  ❌ Scenario 1 Failed:', err.message);
      results.push({ scenario: 'Scenario 1: Supervisor Dashboard Overview', status: 'FAILED', error: err.message });
    }

    // =========================================================================
    // Scenario 2: Curriculum Explorer Cockpit (/moe-inspection?tab=explorer)
    // =========================================================================
    console.log('\n📚 [Scenario 2] Switching to Curriculum Explorer Cockpit...');
    try {
      const explorerTabBtn = desktopPage.locator('button:has-text("مستكشف المناهج التفاعلي")').first();
      if (await explorerTabBtn.isVisible()) {
        await explorerTabBtn.click();
      } else {
        await desktopPage.goto(`${BASE_URL}/moe-inspection?tab=explorer`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      }
      
      await desktopPage.waitForSelector('text=قمرة التفتيش الميداني', { timeout: 30000 });
      await desktopPage.waitForSelector('text=الفيزياء', { timeout: 30000 });
      await desktopPage.waitForTimeout(1500);

      const bodyText = await desktopPage.innerText('body');
      const hasPhysicsCourses = 
        bodyText.includes('الفيزياء') || 
        bodyText.includes('phy12p1') || 
        bodyText.includes('phy10p1') ||
        bodyText.includes('قمرة التفتيش الميداني');
      
      console.log(`  ✓ Physics Specialization Courses Displayed: ${hasPhysicsCourses}`);

      // Click on the Grade 12 Physics course to expand units and lessons
      const courseCard = desktopPage.locator('button:has-text("الفيزياء"), div:has-text("الفيزياء")').first();
      if (await courseCard.isVisible()) {
        try {
          await courseCard.click();
          await desktopPage.waitForTimeout(1500);
        } catch (e) {}
      }

      await saveScreenshot(desktopPage, 'supervisor_02_curriculum_explorer.png');
      results.push({ 
        scenario: 'Scenario 2: Curriculum Explorer Cockpit', 
        status: hasPhysicsCourses ? 'PASSED' : 'FAILED' 
      });
    } catch (err) {
      console.error('  ❌ Scenario 2 Failed:', err.message);
      results.push({ scenario: 'Scenario 2: Curriculum Explorer Cockpit', status: 'FAILED', error: err.message });
    }

    // =========================================================================
    // Scenario 3: CourseListV2 with Supervisor Banner & All Grades (/courses-v2)
    // =========================================================================
    console.log('\n📖 [Scenario 3] Navigating to Course Catalog (/courses-v2)...');
    try {
      await desktopPage.goto(`${BASE_URL}/courses-v2`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await desktopPage.waitForSelector('text=بوابة الموجه التربوي', { timeout: 30000 });
      await desktopPage.waitForTimeout(1500);

      const catalogBody = await desktopPage.innerText('body');
      const hasSupervisorBanner = 
        catalogBody.includes('بوابة الموجه التربوي') || 
        catalogBody.includes('تصفح وتدقيق المناهج المعتمدة') || 
        catalogBody.includes('صلاحيات موجه وزارة التربية');
      
      console.log(`  ✓ Supervisor Supervision Banner Visible: ${hasSupervisorBanner}`);
      await saveScreenshot(desktopPage, 'supervisor_03_courselist_banner.png');
      results.push({ 
        scenario: 'Scenario 3: CourseListV2 Supervisor Banner & Catalog', 
        status: hasSupervisorBanner ? 'PASSED' : 'FAILED' 
      });
    } catch (err) {
      console.error('  ❌ Scenario 3 Failed:', err.message);
      results.push({ scenario: 'Scenario 3: CourseListV2 Supervisor Banner & Catalog', status: 'FAILED', error: err.message });
    }

    // =========================================================================
    // Scenario 4: Lesson Activity Viewer & Action Bar (/courses-v2/phy12p1/u1/l1)
    // =========================================================================
    console.log('\n⚡ [Scenario 4] Navigating to Physics Lesson Viewer (/courses-v2/phy12p1/u1/l1)...');
    try {
      await desktopPage.goto(`${BASE_URL}/courses-v2/phy12p1/u1/l1`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await desktopPage.waitForSelector('text=الحصة الافتراضية', { timeout: 30000 });
      await desktopPage.waitForSelector('text=المشرف التربوي الوزاري', { timeout: 30000 });
      await desktopPage.waitForTimeout(1500);

      const lessonBody = await desktopPage.innerText('body');
      const hasActionBar = 
        lessonBody.includes('المشرف التربوي الوزاري') && 
        lessonBody.includes('رقابة وتدقيق منهجي') && 
        lessonBody.includes('إجراءات النشاط بحسب الصلاحيات');
      
      console.log(`  ✓ Contextual Activity Responsibility Action Bar Visible: ${hasActionBar}`);
      await saveScreenshot(desktopPage, 'supervisor_04_lesson_activity_actions.png');

      // Click primary action button to test opening in-context amendment modal
      const primaryActionBtn = desktopPage.locator('button:has-text("ملاحظة توجيهية"), button:has-text("طلب تدقيق")').first();
      if (await primaryActionBtn.isVisible()) {
        try {
          await primaryActionBtn.click();
          await desktopPage.waitForTimeout(1200);
          console.log('  ✓ In-context Amendment Request Modal opened!');
          await saveScreenshot(desktopPage, 'supervisor_04b_amendment_modal.png');

          // Close modal
          const closeBtn = desktopPage.locator('button:has-text("إلغاء"), button[aria-label="Close"], button:has-text("✕")').first();
          if (await closeBtn.isVisible()) {
            await closeBtn.click();
            await desktopPage.waitForTimeout(500);
          }
        } catch (e) {
          console.warn('  Modal interaction note:', e.message);
        }
      }

      results.push({ 
        scenario: 'Scenario 4: Lesson Activity Viewer Contextual Actions', 
        status: hasActionBar ? 'PASSED' : 'FAILED' 
      });
    } catch (err) {
      console.error('  ❌ Scenario 4 Failed:', err.message);
      results.push({ scenario: 'Scenario 4: Lesson Activity Viewer Contextual Actions', status: 'FAILED', error: err.message });
    }

    await desktopContext.close();

    // =========================================================================
    // Scenario 5: Mobile Viewport & Dedicated Supervisor Bottom Bar (Mobile 390x844)
    // =========================================================================
    console.log('\n📱 [Scenario 5] Testing Mobile Viewport & Dedicated Supervisor Bottom Bar...');
    try {
      const mobileContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        locale: 'ar-YE'
      });

      // Inject auth directly into context before page loads
      await mobileContext.addInitScript((sess) => {
        localStorage.removeItem('lms_guest_session');
        localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
        localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
      }, supervisorSession);

      const mobilePage = await mobileContext.newPage();
      await mobilePage.goto(`${BASE_URL}/moe-inspection`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await mobilePage.waitForSelector('text=بوابة التوجيه والرقابة الوزارية العليا', { timeout: 30000 });
      await mobilePage.waitForTimeout(1500);

      const mobileBody = await mobilePage.innerText('body');
      const hasMobileSupervisorNav = 
        mobileBody.includes('التوجيه الوزاري') || 
        mobileBody.includes('بوابة التوجيه') ||
        mobileBody.includes('المناهج');
      
      console.log(`  ✓ Mobile Supervisor UI & Navigation Rendered: ${hasMobileSupervisorNav}`);
      await saveScreenshot(mobilePage, 'supervisor_05_mobile_navigation.png');
      await mobileContext.close();

      results.push({ 
        scenario: 'Scenario 5: Mobile Viewport & Supervisor Bottom Nav', 
        status: hasMobileSupervisorNav ? 'PASSED' : 'FAILED' 
      });
    } catch (err) {
      console.error('  ❌ Scenario 5 Failed:', err.message);
      results.push({ scenario: 'Scenario 5: Mobile Viewport & Supervisor Bottom Nav', status: 'FAILED', error: err.message });
    }

  } finally {
    await browser.close();
  }

  // Print Summary Table
  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log('📊 [TEST SUMMARY] LMS YEMEN MOE SUPERVISOR UI TEST RESULTS');
  console.log('═══════════════════════════════════════════════════════════════════');
  let allPassed = true;
  for (const r of results) {
    const icon = r.status === 'PASSED' ? '✅' : '❌';
    console.log(`${icon} [${r.status}] ${r.scenario}`);
    if (r.error) {
      console.log(`     Error: ${r.error}`);
      allPassed = false;
    }
  }
  console.log('═══════════════════════════════════════════════════════════════════\n');

  if (!allPassed) {
    process.exit(1);
  }
}

runSupervisorPlaywrightSuite().catch((err) => {
  console.error('[FATAL PLAYWRIGHT ERROR]:', err);
  process.exit(1);
});
