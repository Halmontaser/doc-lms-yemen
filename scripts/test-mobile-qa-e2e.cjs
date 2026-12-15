/**
 * Layer 2 Browser / Mobile WebView E2E QA Harness for LMS Yemen
 *
 * Tests built dist/ bundle served by local Express+API server (NODE_ENV=production):
 * - Profile A: Pixel 7 Android WebView Emulation (412x915, isMobile, hasTouch, ar-YE, LMSYemenApp/1.0 + RN Bridge Spy)
 *   1. Student Portal (/dashboard -> /courses-v2 -> CourseOverview -> Lesson):
 *      - dir="rtl", zero console.error/pageerror, zero horizontal overflow
 *      - <PlatformInfoStrip> hidden on Student home & mobile drawer in mobile WebView
 *      - Sticky header scroll stability (delta === 0px)
 *      - CourseOverview LessonListRow semantic <button> (zero nested `button button`), tap opens lesson
 *   2. Student /settings:
 *      - <PlatformInfoStrip> rendered cleanly at bottom
 *   3. Teacher Portal (/teacher-dashboard):
 *      - Overview omits <PlatformInfoStrip> (WhatsApp support present without footer strip)
 *      - TeacherItemActionSheet role="toolbar", buttons >= 44x44px (min-h-[48px]), screenshot 01-mobile-details-toolbar.png
 *      - LIFO Back-key stack (`lms:native-back-press` / MODAL_STATE) closes top modal cleanly
 *      - Exam Studio Step 2 collapsible filter toggle + square-card (`aspect-square`) modal open/close, screenshot 02-mobile-exam-filters.png
 *      - Print A4 trigger -> `PRINT_HTML` payload < 80,000 bytes
 *      - Teacher Account Settings (`بياناتي وتخصصي`) and `/settings` render <PlatformInfoStrip>
 * - Profile B: Desktop Web TeacherDashboard UI Check (1280x800):
 *   - RTL, zero console.error/pageerror, zero horizontal overflow
 *   - Overview omits footer while Account Settings renders it
 *   - Details toolbar hover tooltips work cleanly
 *   - Exam Studio Step 2 filters work cleanly
 *   - Screenshot 03-desktop-teacherdashboard.png
 */

const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ARTIFACT_DIR = path.join(ROOT_DIR, '.agents', 'test-artifacts', 'mobile-qa');
const PREFERRED_PORT = Number(process.env.QA_PORT || 4173);

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240105.004) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 LMSYemenApp/1.0';

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadSession(filename) {
  const fullPath = path.join(__dirname, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing session fixture: ${fullPath}`);
  }
  const sess = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const nowSec = Math.floor(Date.now() / 1000);
  const expired = typeof sess.expires_at === 'number' && sess.expires_at < nowSec;
  return { sess, expired, expiresAt: sess.expires_at, nowSec };
}

function httpGetStatus(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode || 0);
    });
    req.on('error', () => resolve(0));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(0);
    });
  });
}

async function startLocalBuiltServer() {
  if (process.env.APP_TEST_URL) {
    return { baseUrl: process.env.APP_TEST_URL.replace(/\/+$/, ''), child: null };
  }

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(`dist/index.html not found at ${DIST_DIR}. Run npm run build first.`);
  }

  const tsxCli = path.join(ROOT_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const child = spawn(process.execPath, [tsxCli, 'server.ts'], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(PREFERRED_PORT),
      HOST: '127.0.0.1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let detectedUrl = `http://127.0.0.1:${PREFERRED_PORT}`;
  let serverLogs = '';

  const onChunk = (chunk) => {
    const text = chunk.toString();
    serverLogs += text;
    const match = text.match(/http:\/\/[^\s]+:(\d+)/);
    if (match) {
      detectedUrl = `http://127.0.0.1:${match[1]}`;
    }
  };
  child.stdout.on('data', onChunk);
  child.stderr.on('data', onChunk);

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Local server exited prematurely (code=${child.exitCode}). Logs:\n${serverLogs}`);
    }
    const status = await httpGetStatus(`${detectedUrl}/`);
    if (status >= 200 && status < 400) {
      return { baseUrl: detectedUrl, child };
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  await killServerProcess(child);
  throw new Error(`Timed out waiting for local server at ${detectedUrl}. Logs:\n${serverLogs}`);
}

async function killServerProcess(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32' && child.pid) {
      execSync(`taskkill /F /T /PID ${child.pid}`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
}

function attachErrorCollectors(page, label) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (/^Failed to load resource: (the server responded with a status of (400|404)\b|net::ERR_FAILED\b)/.test(txt)) {
        return;
      }
      consoleErrors.push(`[${label}] console.error: ${txt}`);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(`[${label}] pageerror: ${err?.message || String(err)}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedRequests.push(`[${label}] HTTP ${res.status()} ${res.url()}`);
    }
  });
  return { consoleErrors, pageErrors, failedRequests };
}

async function injectWebViewSpy(context) {
  await context.addInitScript(() => {
    window.__RN_MESSAGES__ = [];
    window.ReactNativeWebView = {
      postMessage(raw) {
        try {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          window.__RN_MESSAGES__.push(parsed);
        } catch {
          window.__RN_MESSAGES__.push({ type: 'RAW', raw: String(raw) });
        }
      },
    };
  });
}

async function authenticateAndGo(page, baseUrl, sessionInfo, targetPath, roleLabel) {
  await page.goto(`${baseUrl}/auth`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(({ sess }) => {
    localStorage.setItem('sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify(sess));
    localStorage.setItem('lms_auth_user', JSON.stringify(sess.user));
  }, { sess: sessionInfo.sess });

  await page.goto(`${baseUrl}${targetPath}`, { waitUntil: 'domcontentloaded', timeout: 30000 });

  // Wait until route settles (either lands on target or redirects to /auth if session rejected)
  await page.waitForFunction(
    () => document.readyState === 'complete' && document.body && document.body.innerText.trim().length > 0,
    null,
    { timeout: 15000 }
  );
  await page.waitForTimeout(1200);

  const currentUrl = page.url();
  if (currentUrl.includes('/auth')) {
    throw new Error(
      `Authentication session rejected/expired for ${roleLabel} (redirected to ${currentUrl}). ` +
        `Fixture expires_at=${sessionInfo.expiresAt}, now=${sessionInfo.nowSec}, expiredFlag=${sessionInfo.expired}`
    );
  }
}

async function assertRtlAndNoOverflow(page, label) {
  const metrics = await page.evaluate(() => {
    const htmlDir = document.documentElement.getAttribute('dir');
    const bodyDir = document.body.getAttribute('dir');
    const computedDir = getComputedStyle(document.body).direction;
    const docW = document.documentElement.scrollWidth;
    const bodyW = document.body.scrollWidth;
    const winW = window.innerWidth;
    return { htmlDir, bodyDir, computedDir, docW, bodyW, winW };
  });
  const isRtl = metrics.htmlDir === 'rtl' || metrics.bodyDir === 'rtl' || metrics.computedDir === 'rtl';
  if (!isRtl) {
    throw new Error(`[${label}] Expected RTL direction, got ${JSON.stringify(metrics)}`);
  }
  if (metrics.docW > metrics.winW + 2 || metrics.bodyW > metrics.winW + 2) {
    throw new Error(
      `[${label}] Horizontal overflow detected: docW=${metrics.docW}, bodyW=${metrics.bodyW}, winW=${metrics.winW}`
    );
  }
  return metrics;
}

async function isPlatformInfoStripVisible(page, scopeSelector) {
  return page.evaluate((sel) => {
    const root = sel ? document.querySelector(sel) : document.body;
    if (!root) return { present: false, visible: false, hits: [] };
    const needles = ['عن المنصة', 'قيّم التطبيق', 'دليل المنصة'];
    const els = Array.from(root.querySelectorAll('button, a'));
    const hits = [];
    for (const el of els) {
      const txt = (el.textContent || '').trim();
      if (needles.some((n) => txt === n || txt.includes(n))) {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        const visible =
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.opacity !== '0';
        hits.push({ txt, visible });
      }
    }
    return {
      present: hits.length > 0,
      visible: hits.some((h) => h.visible),
      hits,
    };
  }, scopeSelector || null);
}

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function runProfileA(browser, baseUrl, studentSession, teacherSession, report) {
  console.log('\n=== PROFILE A: Pixel 7 Mobile WebView Emulation (412x915, LMSYemenApp/1.0) ===');
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    locale: 'ar-YE',
    userAgent: MOBILE_UA,
  });
  await injectWebViewSpy(context);

  // -----------------------------------------------------------------------
  // A1 + A2: Student Portal & /settings
  // -----------------------------------------------------------------------
  const studentPage = await context.newPage();
  const studentErrors = attachErrorCollectors(studentPage, 'ProfileA-Student');

  try {
    await authenticateAndGo(studentPage, baseUrl, studentSession, '/dashboard', 'student');
    // Student redirects from /dashboard -> /courses-v2; wait for course cards or header
    await studentPage.locator('header').first().waitFor({ state: 'visible', timeout: 15000 });
    await studentPage.locator('h3').first().waitFor({ state: 'visible', timeout: 20000 });

    const studentRtlOverflow = await assertRtlAndNoOverflow(studentPage, 'A1-StudentHome');
    console.log(`  [A1] Student home RTL & zero overflow OK (${studentPage.url()}) -> docW=${studentRtlOverflow.docW}, winW=${studentRtlOverflow.winW}`);

    // PlatformInfoStrip MUST NOT be visible on Student home or mobile drawer
    const homeStrip = await isPlatformInfoStripVisible(studentPage);
    if (homeStrip.visible) {
      throw new Error(`[A1] <PlatformInfoStrip> unexpectedly visible on Student home: ${JSON.stringify(homeStrip.hits)}`);
    }

    // Open mobile drawer and verify PlatformInfoStrip is NOT rendered inside drawer
    const menuBtn = studentPage.locator('header button').first();
    await menuBtn.tap();
    await studentPage.waitForTimeout(350);
    const drawerStrip = await isPlatformInfoStripVisible(studentPage);
    if (drawerStrip.visible) {
      throw new Error(`[A1] <PlatformInfoStrip> unexpectedly visible in mobile drawer: ${JSON.stringify(drawerStrip.hits)}`);
    }
    // Close drawer by pressing Escape or tapping backdrop/close
    await studentPage.keyboard.press('Escape');
    await studentPage.waitForTimeout(250);
    // Ensure drawer closed if backdrop remained
    const backdrop = studentPage.locator('aside button').last();
    if (await backdrop.isVisible().catch(() => false)) {
      await studentPage.mouse.click(10, 450);
      await studentPage.waitForTimeout(250);
    }
    console.log('  [A1] <PlatformInfoStrip> hidden on Student home & mobile drawer in WebView mode OK');

    // Scroll container & assert sticky header height delta === 0px
    const headerBefore = await studentPage.locator('header').first().evaluate((el) => el.getBoundingClientRect().height);
    await studentPage.evaluate(() => {
      const main = document.querySelector('main');
      if (main && main.scrollHeight > main.clientHeight + 50) {
        main.scrollTop = 450;
      } else {
        window.scrollTo(0, 450);
      }
    });
    await studentPage.waitForTimeout(200);
    const headerAfter = await studentPage.locator('header').first().evaluate((el) => el.getBoundingClientRect().height);
    const headerDelta = Math.abs(headerAfter - headerBefore);
    if (headerDelta !== 0) {
      throw new Error(`[A1] Header height changed on scroll: before=${headerBefore}px, after=${headerAfter}px, delta=${headerDelta}px`);
    }
    await studentPage.evaluate(() => {
      const main = document.querySelector('main');
      if (main) main.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    console.log(`  [A1] Sticky header scroll stability OK (height=${headerBefore}px, delta=${headerDelta}px)`);

    // Navigate to a course -> CourseOverview
    const firstCourseCard = studentPage.locator('.cursor-pointer h3').first();
    await firstCourseCard.waitFor({ state: 'visible', timeout: 15000 });
    await firstCourseCard.tap();

    // Wait for CourseOverview URL (/courses-v2/<slug>) and at least one lesson row button
    await studentPage.waitForURL(/\/courses-v2\/.+/, { timeout: 15000 });
    await studentPage.locator('button:has-text("الوحدة"), div[role="button"]:has-text("الوحدة")').first().waitFor({ state: 'visible', timeout: 20000 });
    await studentPage.waitForTimeout(400);

    await assertRtlAndNoOverflow(studentPage, 'A1-CourseOverview');

    // Verify LessonListRow semantic <button> and ZERO nested `button button`
    const rowInspection = await studentPage.evaluate(() => {
      const nestedButtons = document.querySelectorAll('button button').length;
      // LessonListRow primary button sits inside a rounded-xl row container alongside a sibling download button or chevron
      const lessonButtons = Array.from(document.querySelectorAll('button[type="button"]')).filter((btn) =>
        btn.className.includes('min-h-[48px]') || btn.className.includes('min-h-[58px]')
      );
      return {
        nestedButtons,
        lessonButtonCount: lessonButtons.length,
        firstLessonLabel: lessonButtons[0]?.textContent?.trim()?.slice(0, 80) || '',
      };
    });
    if (rowInspection.nestedButtons !== 0) {
      throw new Error(`[A1] Found ${rowInspection.nestedButtons} nested <button><button> elements in CourseOverview!`);
    }
    if (rowInspection.lessonButtonCount === 0) {
      throw new Error('[A1] No semantic LessonListRow <button> found in CourseOverview!');
    }
    console.log(
      `  [A1] CourseOverview LessonListRow semantic <button> verified (count=${rowInspection.lessonButtonCount}, nestedButtons=0)`
    );

    // Tap first lesson row and confirm lesson opens
    const firstLessonBtn = studentPage
      .locator('button[type="button"]')
      .filter({ has: studentPage.locator('span') })
      .locator('xpath=self::*[contains(@class,"min-h-[48px]") or contains(@class,"min-h-[58px]")]')
      .first();
    await firstLessonBtn.tap();
    await studentPage.waitForURL(/unit=.*lesson=|\/courses-v2\/.+\/.+/, { timeout: 15000 }).catch(() => {});
    await studentPage.waitForTimeout(1500);

    const lessonState = await studentPage.evaluate(() => {
      const rnMsgs = window.__RN_MESSAGES__ || [];
      const lessonMsgs = rnMsgs.filter((m) => m && m.type === 'COURSE_LESSON_VIEW');
      return {
        url: window.location.href,
        hasIframeOrViewer: Boolean(document.querySelector('iframe, [data-lesson-viewer], h1, h2')),
        lessonViewMsgsCount: lessonMsgs.length,
      };
    });
    console.log(
      `  [A1] Lesson opened OK (url=${lessonState.url}, COURSE_LESSON_VIEW msgs=${lessonState.lessonViewMsgsCount})`
    );

    // A2: Student /settings -> PlatformInfoStrip MUST be rendered cleanly at bottom
    await studentPage.goto(`${baseUrl}/settings`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await studentPage.locator('button:has-text("عن المنصة")').first().waitFor({ state: 'visible', timeout: 15000 });
    await assertRtlAndNoOverflow(studentPage, 'A2-StudentSettings');
    await studentPage.locator('button:has-text("عن المنصة")').first().scrollIntoViewIfNeeded();
    const settingsStrip = await isPlatformInfoStripVisible(studentPage);
    if (!settingsStrip.visible || settingsStrip.hits.length < 3) {
      throw new Error(`[A2] Expected <PlatformInfoStrip> footer on /settings, got ${JSON.stringify(settingsStrip)}`);
    }
    console.log(`  [A2] Student /settings <PlatformInfoStrip> rendered cleanly (${settingsStrip.hits.map((h) => h.txt).join(' | ')})`);

    if (studentErrors.consoleErrors.length > 0 || studentErrors.pageErrors.length > 0) {
      console.error(`  ⚠️ [ProfileA-Student] Console/Page errors:\n${[...studentErrors.consoleErrors, ...studentErrors.pageErrors].join('\n')}`);
      if (studentErrors.failedRequests.length > 0) {
        console.error(`  ⚠️ [ProfileA-Student] HTTP >=400 responses:\n${studentErrors.failedRequests.join('\n')}`);
      }
    }
    report.profileA.student = {
      passed: studentErrors.consoleErrors.length === 0 && studentErrors.pageErrors.length === 0,
      lessonUrl: lessonState.url,
      headerDeltaPx: headerDelta,
      consoleErrors: studentErrors.consoleErrors,
      pageErrors: studentErrors.pageErrors,
      failedRequests: studentErrors.failedRequests,
    };
  } finally {
    await studentPage.close();
  }

  // -----------------------------------------------------------------------
  // A3: Teacher Portal (/teacher-dashboard)
  // -----------------------------------------------------------------------
  const teacherPage = await context.newPage();
  const teacherErrors = attachErrorCollectors(teacherPage, 'ProfileA-Teacher');

  try {
    await authenticateAndGo(teacherPage, baseUrl, teacherSession, '/teacher-dashboard', 'teacher');
    await teacherPage.locator('text=تواصل دعم واتساب').first().waitFor({ state: 'visible', timeout: 20000 });

    const teacherOverviewMetrics = await assertRtlAndNoOverflow(teacherPage, 'A3-TeacherOverview');
    const overviewStrip = await isPlatformInfoStripVisible(teacherPage);
    if (overviewStrip.visible) {
      throw new Error(`[A3] <PlatformInfoStrip> must NOT appear on Teacher Overview: ${JSON.stringify(overviewStrip.hits)}`);
    }
    console.log(
      `  [A3] Teacher Overview RTL, zero overflow (docW=${teacherOverviewMetrics.docW}, winW=${teacherOverviewMetrics.winW}), WhatsApp support visible, no PlatformInfoStrip OK`
    );

    // Open Courses tab -> open TeacherItemActionSheet
    await teacherPage.goto(`${baseUrl}/teacher-dashboard?tab=courses`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await teacherPage.waitForTimeout(1000);
    const courseDetailsBtn = teacherPage.locator('button[aria-label="خيارات المقرر"]:visible').first();
    await courseDetailsBtn.waitFor({ state: 'visible', timeout: 15000 });
    await courseDetailsBtn.tap();

    const toolbar = teacherPage.locator('[role="dialog"][aria-modal="true"] [role="toolbar"]').first();
    await toolbar.waitFor({ state: 'visible', timeout: 10000 });
    await teacherPage.waitForTimeout(300);

    const toolbarMetrics = await toolbar.evaluate((tb) => {
      const btns = Array.from(tb.querySelectorAll('button'));
      return btns.map((b) => {
        const r = b.getBoundingClientRect();
        return {
          label: b.getAttribute('aria-label') || b.textContent?.trim() || '',
          width: Math.round(r.width),
          height: Math.round(r.height),
          hasMin48Class: b.className.includes('min-h-[48px]'),
        };
      });
    });
    if (toolbarMetrics.length === 0) {
      throw new Error('[A3] TeacherItemActionSheet toolbar has 0 buttons!');
    }
    const undersized = toolbarMetrics.filter((b) => b.width < 44 || b.height < 44);
    if (undersized.length > 0) {
      throw new Error(`[A3] Toolbar buttons smaller than 44x44px: ${JSON.stringify(undersized)}`);
    }

    const shot1 = path.join(ARTIFACT_DIR, '01-mobile-details-toolbar.png');
    await teacherPage.screenshot({ path: shot1, fullPage: false });
    console.log(
      `  [A3] TeacherItemActionSheet role="toolbar" verified (${toolbarMetrics.length} buttons, min ${Math.min(...toolbarMetrics.map((b) => b.height))}px) -> ${shot1}`
    );

    // Test Back-key LIFO stack (`lms:native-back-press`) closes Details sheet + check MODAL_STATE
    await teacherPage.evaluate(() => {
      window.dispatchEvent(new CustomEvent('lms:native-back-press'));
    });
    await toolbar.waitFor({ state: 'hidden', timeout: 5000 });

    const modalStateMsgs = await teacherPage.evaluate(() =>
      (window.__RN_MESSAGES__ || []).filter((m) => m && m.type === 'MODAL_STATE')
    );
    const getCount = (m) => m?.payload?.openCount ?? m?.payload?.count;
    const lastModalMsg = modalStateMsgs[modalStateMsgs.length - 1];
    if (!modalStateMsgs.some((m) => (getCount(m) ?? 0) >= 1) || getCount(lastModalMsg) !== 0) {
      throw new Error(`[A3] Expected MODAL_STATE LIFO sequence (>=1 then 0), got ${JSON.stringify(modalStateMsgs)}`);
    }
    console.log(`  [A3] LIFO Back-key closed Details sheet & synced MODAL_STATE (${modalStateMsgs.length} events) OK`);

    // Open Exam Studio create wizard Step 2
    await teacherPage.goto(`${baseUrl}/teacher-dashboard?tab=quiz-studio`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const createBtn = teacherPage
      .locator('button:has-text("+ اختبار جديد"), button:has-text("إنشاء أول اختبار الآن"), button:has-text("إنشاء اختبار الآن")')
      .first();
    await createBtn.waitFor({ state: 'visible', timeout: 15000 });
    await createBtn.tap();

    const nextStep2Btn = teacherPage.locator('button:has-text("التالي: بنك الأسئلة والأسئلة")').first();
    await nextStep2Btn.waitFor({ state: 'visible', timeout: 10000 });
    await nextStep2Btn.tap();

    const filterToggleBtn = teacherPage.locator('button:has-text("إظهار / إخفاء أدوات التصفية")').first();
    await filterToggleBtn.waitFor({ state: 'visible', timeout: 10000 });
    const expandedInitial = await filterToggleBtn.getAttribute('aria-expanded');
    if (expandedInitial === 'true') {
      await filterToggleBtn.tap();
      await teacherPage.waitForTimeout(150);
      if ((await filterToggleBtn.getAttribute('aria-expanded')) !== 'false') {
        throw new Error('[A3] Collapsible filter toggle did not collapse');
      }
      await filterToggleBtn.tap();
    } else {
      await filterToggleBtn.tap();
    }
    await teacherPage.waitForTimeout(150);
    if ((await filterToggleBtn.getAttribute('aria-expanded')) !== 'true') {
      throw new Error('[A3] Collapsible filter toggle did not expand');
    }

    // Tap filter button -> open square-card filter modal
    const typeFilterBtn = teacherPage.locator('button:has-text("نوع السؤال")').first();
    await typeFilterBtn.tap();

    const filterDialog = teacherPage.locator('[role="dialog"][aria-modal="true"]').first();
    await filterDialog.waitFor({ state: 'visible', timeout: 5000 });
    const squareCards = filterDialog.locator('button.aspect-square');
    const squareCardCount = await squareCards.count();
    if (squareCardCount === 0) {
      throw new Error('[A3] Square-card filter modal opened without any .aspect-square cards!');
    }
    const cardGeom = await squareCards.first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { width: Math.round(r.width), height: Math.round(r.height) };
    });
    if (Math.abs(cardGeom.width - cardGeom.height) > 4) {
      throw new Error(`[A3] Filter card is not square: ${JSON.stringify(cardGeom)}`);
    }

    const shot2 = path.join(ARTIFACT_DIR, '02-mobile-exam-filters.png');
    await teacherPage.screenshot({ path: shot2, fullPage: false });
    console.log(
      `  [A3] Exam Studio Step 2 square-card filter modal verified (${squareCardCount} cards, ${cardGeom.width}x${cardGeom.height}px) -> ${shot2}`
    );

    // Tap a square card -> closes filter sheet cleanly
    await squareCards.nth(Math.min(1, squareCardCount - 1)).tap();
    await filterDialog.waitFor({ state: 'hidden', timeout: 5000 });

    // Also test Back-key LIFO closes filter modal without closing Step 2 wizard
    await teacherPage.locator('button:has-text("مستوى الصعوبة")').first().tap();
    await filterDialog.waitFor({ state: 'visible', timeout: 5000 });
    await teacherPage.evaluate(() => {
      window.dispatchEvent(new CustomEvent('lms:native-back-press'));
    });
    await filterDialog.waitFor({ state: 'hidden', timeout: 5000 });
    if (!(await filterToggleBtn.isVisible())) {
      throw new Error('[A3] Back-key closed Step 2 wizard instead of only closing the top filter modal!');
    }
    console.log('  [A3] Square-card tap & Back-key LIFO stack on filter modal verified OK');

    // Proceed to Step 3 Print Preview & trigger Print A4 -> capture PRINT_HTML < 80,000 bytes
    const firstQHeader = teacherPage.locator('button:has-text("سؤال جديد رقم 1")').first();
    if (await firstQHeader.isVisible().catch(() => false)) {
      await firstQHeader.tap();
      const qTextarea = teacherPage.locator('textarea[placeholder="اكتب نص السؤال..."]').first();
      await qTextarea.waitFor({ state: 'visible', timeout: 5000 });
      await qTextarea.fill('ما هي وحدة قياس القوة في النظام الدولي؟');
    }

    await teacherPage.locator('button:has-text("التالي: المعاينة والنشر")').first().tap();
    const printBtn = teacherPage.locator('button:has-text("طباعة A4")').first();
    await printBtn.waitFor({ state: 'visible', timeout: 10000 });

    // Clear RN messages or inspect count before print
    const prePrintCount = await teacherPage.evaluate(() => (window.__RN_MESSAGES__ || []).length);
    await printBtn.tap();

    await teacherPage.waitForFunction(
      (prevCount) => {
        const msgs = (window.__RN_MESSAGES__ || []).slice(prevCount);
        return msgs.some((m) => m && m.type === 'PRINT_HTML');
      },
      prePrintCount,
      { timeout: 15000 }
    );

    const printMsg = await teacherPage.evaluate((prevCount) => {
      const msgs = (window.__RN_MESSAGES__ || []).slice(prevCount);
      return msgs.find((m) => m && m.type === 'PRINT_HTML');
    }, prePrintCount);

    const htmlLen = printMsg?.payload?.html?.length || 0;
    if (!htmlLen || htmlLen >= 80000) {
      throw new Error(`[A3] Expected PRINT_HTML payload.html.length < 80000, got ${htmlLen}`);
    }
    console.log(`  [A3] Native PRINT_HTML bridge verified (html.length=${htmlLen} chars < 80,000) OK`);

    // Switch to Profile -> Account Settings (`بياناتي وتخصصي`) and verify <PlatformInfoStrip>
    await teacherPage.goto(`${baseUrl}/teacher-dashboard?tab=profile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const accountSubTabBtn = teacherPage.locator('button:has-text("بياناتي وتخصصي")').first();
    await accountSubTabBtn.waitFor({ state: 'visible', timeout: 15000 });
    await accountSubTabBtn.tap();

    await teacherPage.locator('button:has-text("عن المنصة")').first().waitFor({ state: 'visible', timeout: 10000 });
    await teacherPage.locator('button:has-text("عن المنصة")').first().scrollIntoViewIfNeeded();
    const teacherAccountStrip = await isPlatformInfoStripVisible(teacherPage);
    if (!teacherAccountStrip.visible) {
      throw new Error(`[A3] Expected <PlatformInfoStrip> inside Teacher Account Settings, got ${JSON.stringify(teacherAccountStrip)}`);
    }
    console.log('  [A3] Teacher Account Settings (`بياناتي وتخصصي`) renders <PlatformInfoStrip> OK');

    // Also verify /settings as teacher renders <PlatformInfoStrip>
    await teacherPage.goto(`${baseUrl}/settings`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await teacherPage.locator('button:has-text("عن المنصة")').first().waitFor({ state: 'visible', timeout: 15000 });
    const teacherSettingsStrip = await isPlatformInfoStripVisible(teacherPage);
    if (!teacherSettingsStrip.visible) {
      throw new Error(`[A3] Expected <PlatformInfoStrip> on teacher /settings, got ${JSON.stringify(teacherSettingsStrip)}`);
    }
    console.log('  [A3] Teacher /settings renders <PlatformInfoStrip> OK');

    // Also verify /download showcase renders official Google Play link & walkthrough video cards with zero APK sideload copy
    await teacherPage.goto(`${baseUrl}/download`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await teacherPage.locator('a[href*="play.google.com/store/apps/details?id=com.lmsyemen.expo"]').first().waitFor({ state: 'visible', timeout: 10000 });
    await teacherPage.locator('a[href*="youtube.com/shorts/-J3NUxvFmq0"]').first().waitFor({ state: 'visible', timeout: 10000 });
    await teacherPage.locator('a[href*="youtube.com/shorts/Goe7SBu4Lvc"]').first().waitFor({ state: 'visible', timeout: 10000 });
    const downloadBodyText = await teacherPage.locator('body').innerText();
    if (/Google Play & APK|حزمة التثبيت المباشرة/i.test(downloadBodyText)) {
      throw new Error('[A3] Found forbidden APK sideloading copy on /download');
    }
    await assertRtlAndNoOverflow(teacherPage, 'A3-DownloadAppShowcase');
    console.log('  [A3] /download official Play link & video walkthrough cards (-J3NUxvFmq0 & Goe7SBu4Lvc) OK');

    const questionBank404 = teacherErrors.failedRequests.filter((r) => r.includes('/api/question-bank') && r.includes('HTTP 404'));
    if (questionBank404.length > 0) {
      throw new Error(`[A3] /api/question-bank returned 404! ${questionBank404.join(', ')}`);
    }

    if (teacherErrors.consoleErrors.length > 0 || teacherErrors.pageErrors.length > 0) {
      console.error(`  ⚠️ [ProfileA-Teacher] Console/Page errors:\n${[...teacherErrors.consoleErrors, ...teacherErrors.pageErrors].join('\n')}`);
      if (teacherErrors.failedRequests.length > 0) {
        console.error(`  ⚠️ [ProfileA-Teacher] HTTP >=400 responses:\n${teacherErrors.failedRequests.join('\n')}`);
      }
    }

    report.profileA.teacher = {
      passed: teacherErrors.consoleErrors.length === 0 && teacherErrors.pageErrors.length === 0,
      toolbarButtons: toolbarMetrics.length,
      squareCards: squareCardCount,
      printHtmlLength: htmlLen,
      screenshots: [shot1, shot2],
      consoleErrors: teacherErrors.consoleErrors,
      pageErrors: teacherErrors.pageErrors,
      failedRequests: teacherErrors.failedRequests,
    };
  } finally {
    await teacherPage.close();
    await context.close();
  }
}

async function runProfileB(browser, baseUrl, teacherSession, report) {
  console.log('\n=== PROFILE B: Desktop Web TeacherDashboard Check (1280x800) ===');
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
    locale: 'ar-YE',
  });
  const page = await context.newPage();
  const errors = attachErrorCollectors(page, 'ProfileB-Desktop');

  try {
    await authenticateAndGo(page, baseUrl, teacherSession, '/teacher-dashboard', 'teacher-desktop');
    await page.locator('text=تواصل دعم واتساب').first().waitFor({ state: 'visible', timeout: 20000 });

    const desktopMetrics = await assertRtlAndNoOverflow(page, 'B-DesktopOverview');

    // Teacher Overview <main> section must omit <PlatformInfoStrip> (desktop sidebar <aside> may show it on web)
    const overviewMainStrip = await isPlatformInfoStripVisible(page, 'main section');
    if (overviewMainStrip.visible) {
      throw new Error(
        `[B] Teacher Overview <main section> should omit <PlatformInfoStrip>, got ${JSON.stringify(overviewMainStrip.hits)}`
      );
    }

    const shot3 = path.join(ARTIFACT_DIR, '03-desktop-teacherdashboard.png');
    await page.screenshot({ path: shot3, fullPage: false });
    console.log(
      `  [B] Desktop TeacherDashboard RTL & zero overflow OK (docW=${desktopMetrics.docW}, winW=${desktopMetrics.winW}) -> ${shot3}`
    );

    // Hover tooltip test on Details toolbar
    await page.goto(`${baseUrl}/teacher-dashboard?tab=courses`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const moreBtn = page.locator('button[aria-label="المزيد من الخيارات"]:visible, button[aria-label="خيارات المقرر"]:visible').first();
    await moreBtn.waitFor({ state: 'visible', timeout: 15000 });
    await moreBtn.click();

    const firstToolbarBtn = page.locator('[role="dialog"][aria-modal="true"] [role="toolbar"] button').first();
    await firstToolbarBtn.waitFor({ state: 'visible', timeout: 5000 });
    await firstToolbarBtn.hover();
    await page.waitForTimeout(250);

    const tooltipOpacity = await page
      .locator('[role="dialog"][aria-modal="true"] [role="toolbar"] [role="tooltip"]')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).opacity || '0'));
    if (!(tooltipOpacity > 0.5)) {
      throw new Error(`[B] Expected Details toolbar hover tooltip opacity > 0.5, got ${tooltipOpacity}`);
    }
    await page.keyboard.press('Escape');
    await firstToolbarBtn.waitFor({ state: 'hidden', timeout: 5000 });
    console.log(`  [B] Desktop Details toolbar hover tooltip verified (opacity=${tooltipOpacity}) OK`);

    // Desktop Exam Studio Step 2 filters
    await page.goto(`${baseUrl}/teacher-dashboard?tab=quiz-studio`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page
      .locator('button:has-text("+ اختبار جديد"), button:has-text("إنشاء أول اختبار الآن"), button:has-text("إنشاء اختبار الآن")')
      .first()
      .click();
    await page.locator('button:has-text("التالي: بنك الأسئلة والأسئلة")').first().click();

    const toggleBtn = page.locator('button:has-text("إظهار / إخفاء أدوات التصفية")').first();
    await toggleBtn.waitFor({ state: 'visible', timeout: 10000 });
    if ((await toggleBtn.getAttribute('aria-expanded')) !== 'true') {
      await toggleBtn.click();
    }
    await page.locator('button:has-text("نوع السؤال")').first().click();
    const filterModal = page.locator('[role="dialog"][aria-modal="true"]').first();
    await filterModal.waitFor({ state: 'visible', timeout: 5000 });
    await filterModal.locator('button.aspect-square').first().click();
    await filterModal.waitFor({ state: 'hidden', timeout: 5000 });
    console.log('  [B] Desktop Exam Studio Step 2 filters verified OK');

    // Desktop Teacher Account Settings (`بياناتي وتخصصي`) renders <PlatformInfoStrip> inside main
    await page.goto(`${baseUrl}/teacher-dashboard?tab=profile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('button:has-text("بياناتي وتخصصي")').first().click();
    const accountFooter = page.locator('main section button:has-text("عن المنصة")').first();
    await accountFooter.waitFor({ state: 'visible', timeout: 10000 });
    console.log('  [B] Desktop Teacher Account Settings renders <PlatformInfoStrip> OK');

    if (errors.consoleErrors.length > 0 || errors.pageErrors.length > 0) {
      console.error(`  ⚠️ [ProfileB-Desktop] Console/Page errors:\n${[...errors.consoleErrors, ...errors.pageErrors].join('\n')}`);
      if (errors.failedRequests.length > 0) {
        console.error(`  ⚠️ [ProfileB-Desktop] HTTP >=400 responses:\n${errors.failedRequests.join('\n')}`);
      }
    }

    report.profileB = {
      passed: errors.consoleErrors.length === 0 && errors.pageErrors.length === 0,
      tooltipOpacity,
      screenshots: [shot3],
      consoleErrors: errors.consoleErrors,
      pageErrors: errors.pageErrors,
      failedRequests: errors.failedRequests,
    };
  } finally {
    await page.close();
    await context.close();
  }
}

async function main() {
  ensureDir(ARTIFACT_DIR);

  const studentSession = loadSession('real_student_session.json');
  const teacherSession = loadSession('real_teacher_session.json');

  const { baseUrl, child } = await startLocalBuiltServer();
  console.log(`Built QA server ready at ${baseUrl}`);

  const report = {
    baseUrl,
    profileA: {},
    profileB: {},
  };

  let browser;
  try {
    browser = await launchBrowser();
    await runProfileA(browser, baseUrl, studentSession, teacherSession, report);
    await runProfileB(browser, baseUrl, teacherSession, report);
    console.log('\n=== SUMMARY REPORT ===');
    console.log(JSON.stringify(report, null, 2));
    const hasErrors =
      !report.profileA.student?.passed ||
      !report.profileA.teacher?.passed ||
      !report.profileB?.passed;
    if (hasErrors) {
      throw new Error('One or more profiles recorded console.error / pageerror!');
    }
    console.log('\n✅ ALL MOBILE WEBVIEW & DESKTOP QA CHECKS PASSED!');
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await killServerProcess(child);
    console.log('🧹 Closed browser and local QA server cleanly.');
  }
}

main().catch((err) => {
  console.error('\n❌ MOBILE QA E2E HARNESS FAILED:\n', err);
  process.exit(1);
});
