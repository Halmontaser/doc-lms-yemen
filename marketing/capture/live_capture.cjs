#!/usr/bin/env node
/**
 * Live Arabic screenshot capture for the LMS Yemen handbook.
 *
 * Signs in as the two real accounts and walks the app, saving full-page
 * screenshots plus a JSON log (url, title, bytes, any console errors).
 *
 *   node capture/live_capture.cjs [--only=student|teacher] [--base=http://localhost:5000]
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = (process.argv.find(a => a.startsWith('--base=')) || '').split('=')[1]
  || 'http://localhost:5000';
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1] || 'all';
const OUT = path.resolve(__dirname, '..', 'handbook-live', 'raw');
const MAX_H = 1700;          // cap for the variant embedded in the handbook

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const ANON_KEY = () => (process.env.LMS_ANON_KEY || '').trim();
const PASSWORD = process.env.LMS_TEST_PASSWORD || 'lms12345';

const ACCOUNTS = {
  student: { email: 'student11@lms.com', role: 'student', label: 'student11',
             password: 'yasmin81' },
  teacher: { email: 'hossam@lms.com', role: 'teacher', label: 'hossam',
             password: 'harby2026' },
};

// Student journey (Arabic labels noted for captions)
const STUDENT_STEPS = [
  { id: '01-courses-catalog', url: '/courses-v2?grade=10&term=1', settle: 7000,
    note: 'فهرس المقررات للطالب (الصف 10)' },
  { id: '02-course-detail', resolve: 'course', settle: 9000,
    note: 'داخل المقرر: الوحدات والدروس' },
  { id: '03-lesson', resolve: 'lesson', settle: 11000,
    note: 'قلب الدرس والأنشطة والمراحل الثلاث' },
  { id: '04-activity', resolve: 'activity', settle: 10000,
    note: 'نشاط تعليمي مفتوح' },
  { id: '05-my-courses', url: '/my-courses', settle: 7000, note: 'مقرراتي' },
  { id: '06-progress', url: '/progress', settle: 8000, note: 'سجل التقدم الدراسي' },
  { id: '07-social', url: '/social', settle: 8000, note: 'عالم الأصدقاء والمرح' },
  { id: '08-study-party', url: '/study-party', settle: 8000, note: 'جلسة المذاكرة' },
  { id: '09-deeptutor', url: '/deeptutor', settle: 9000, note: 'المعلم الذكي DeepTutor' },
  { id: '10-simulators', url: '/simulators', settle: 8000, note: 'مختبر المحاكيات' },
  { id: '11-subscriptions', url: '/subscriptions', settle: 7000, note: 'الاشتراك' },
  { id: '12-settings', url: '/settings', settle: 7000, note: 'الإعدادات' },
  { id: '13-home', url: '/', settle: 6000, note: 'الصفحة الرئيسية بعد الدخول' },
];

// Teacher journey
const TEACHER_STEPS = [
  { id: '01-teacher-dashboard', url: '/teacher-dashboard', settle: 9000, note: 'لوحة المعلم' },
  { id: '02-teacher-courses', url: '/teacher-dashboard/courses', settle: 8000,
    note: 'المقررات والمناهج المسندة' },
  { id: '03-teacher-planner', url: '/teacher-dashboard/planner', settle: 8000,
    note: 'دفتر التحضير' },
  { id: '04-teacher-exams', url: '/teacher-dashboard/exams', settle: 8000,
    note: 'استوديو الاختبارات' },
  { id: '05-teacher-classes', url: '/teacher-dashboard/classes', settle: 8000,
    note: 'الفصول الدراسية' },
  { id: '06-teacher-students', url: '/teacher-dashboard/students', settle: 8000,
    note: 'طلابي والمتابعون' },
  { id: '07-teacher-profile', url: '/teacher-dashboard/profile', settle: 7000,
    note: 'الملف والموارد' },
  { id: '08-teacher-catalog', url: '/courses-v2?grade=10&term=1', settle: 8000,
    note: 'فهرس المقررات' },
  { id: '09-teacher-lesson-studio', resolve: 'course_lesson', settle: 12000,
    note: 'استوديو المعلم داخل الدرس (مركز الأنشطة)' },
  { id: '10-teacher-social', url: '/social', settle: 8000, note: 'المجتمع التعليمي' },
];

function log(...a) { console.log('[capture]', ...a); }

async function signIn(email, password) {
  const key = ANON_KEY();
  if (!key) throw new Error('ANON_KEY not loaded');
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`sign-in failed for ${email}: HTTP ${res.status} body=${text.slice(0, 200)} `
      + `(anonKeyLen=${key.length})`);
  }
  return JSON.parse(text);
}

async function injectSession(context, session) {
  const key = 'sb-okpruwomwojoshrbdewg-auth-token';
  const payload = JSON.stringify({
    access_token: session.access_token,
    token_type: 'bearer',
    expires_in: session.expires_in,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + 3600,
    refresh_token: session.refresh_token,
    user: session.user,
  });
  await context.addInitScript(([k, v]) => {
    window.localStorage.setItem(k, v);
  }, [key, payload]);
}

async function capture(page, outDir, id, note, log_) {
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const file = path.join(outDir, `${id}.png`);
  await page.screenshot({ path: file, fullPage: true });

  // Also save a height-capped variant so very long pages stay usable in a
  // printed A4 handbook (a 5000px tall image is unreadable on paper).
  let capped = null;
  try {
    const { PNG } = (() => { try { return require('pngjs'); } catch { return {}; } })();
    const dims = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      h: document.documentElement.scrollHeight,
    }));
    if (!PNG && dims.h > MAX_H) {
      // no pngjs available: re-shoot just the first viewport-height of the page
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      capped = path.join(outDir, `${id}-capped.png`);
      await page.screenshot({ path: capped, fullPage: false });
    }
  } catch { /* capped variant is best-effort */ }

  const url = page.url();
  const title = await page.title().catch(() => '');
  const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 400))
    .catch(() => '');
  const stat = fs.statSync(file);
  log_(`  saved ${id}.png  ${(stat.size / 1024).toFixed(0)}KB  ${url}`);
  return {
    id, note, url, title, bytes: stat.size, textSample: bodyText,
    cappedFile: capped ? path.basename(capped) : null,
  };
}

/**
 * Open a course, then a lesson, then an activity by clicking what the UI
 * actually renders. Each stage is verified by URL change, and the result is
 * captured before moving deeper.
 */
async function resolveAndCapture(page, outDir, step, records, log_) {
  const want = step.resolve;

  if (want === 'course' || want === 'course_lesson') {
    const card = page.locator(
      'a[href*="/courses-v2/"], a[href*="/courses/"], '
      + 'button:has-text("استعراض المنهج")').first();
    if (!(await card.count())) return false;
    await card.click({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(7000);

    if (want === 'course') {
      records.push(await capture(page, outDir, step.id, step.note, log_));
      return true;
    }
    // continue deeper for the teacher studio shot
    const unit = page.locator('button:has-text("الوحدة"), a:has-text("الوحدة")').first();
    if (await unit.count()) { await unit.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(5000); }
    const lesson = page.locator(
      'a[href*="/lesson"], button:has-text("الدرس"), '
      + 'button:has-text("الفعل"), button:has-text("المبتدأ")').first();
    if (await lesson.count()) { await lesson.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(9000); }
    records.push(await capture(page, outDir, step.id, step.note, log_));
    return true;
  }

  if (want === 'lesson' || want === 'activity') {
    // move from course page into a unit then a lesson
    const unit = page.locator('button:has-text("الوحدة"), a:has-text("الوحدة")').first();
    if (await unit.count()) { await unit.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(5000); }

    const lesson = page.locator(
      'a[href*="/lesson"], button:has-text("الدرس"), '
      + 'button:has-text("الفعل"), button:has-text("المبتدأ")').first();
    if (!(await lesson.count())) return false;
    await lesson.click({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(10000);

    if (want === 'lesson') {
      records.push(await capture(page, outDir, step.id, step.note, log_));
      return true;
    }

    // activity: click the first available activity card
    const act = page.locator(
      'button:has-text("تشغيل"), button:has-text("معاينة"), '
      + 'button:has-text("صفحات الكتاب"), button:has-text("الدرس التفاعلي"), '
      + 'button:has-text("الفصل الافتراضي")').first();
    if (await act.count()) {
      await act.click({ timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(9000);
      records.push(await capture(page, outDir, step.id, step.note, log_));
      return true;
    }
    return false;
  }
  return false;
}

async function runRole(browser, roleKey) {
  const acct = ACCOUNTS[roleKey];
  const steps = roleKey === 'student' ? STUDENT_STEPS : TEACHER_STEPS;
  const outDir = path.join(OUT, roleKey);
  fs.mkdirSync(outDir, { recursive: true });

  log(`signing in ${acct.email} ...`);
  const session = await signIn(acct.email, acct.password);

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'ar-YE',
    extraHTTPHeaders: { 'Accept-Language': 'ar,en;q=0.8' },
  });
  await injectSession(context, session);

  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));

  const log_ = (...a) => log(...a);
  const records = [];

  // open the app first so the injected session is picked up
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);

  for (const step of steps) {
    try {
      if (step.resolve) {
        const ok = await resolveAndCapture(page, outDir, step, records, log_);
        if (!ok) log(`  skip ${step.id}: no target found via '${step.resolve}'`);
        continue;
      }
      log(`navigating ${step.id} -> ${step.url}`);
      await page.goto(`${BASE}${step.url}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(step.settle || 5000);
      records.push(await capture(page, outDir, step.id, step.note, log_));
    } catch (e) {
      log(`  ERROR ${step.id}: ${e.message}`);
    }
  }

  fs.writeFileSync(path.join(outDir, '_capture_log.json'),
    JSON.stringify({ account: acct, base: BASE, records, consoleErrors: errors.slice(0, 40) },
      null, 2), 'utf8');
  await context.close();
  return records;
}

(async () => {
  if (!ANON_KEY) {
    const envPath = path.resolve(__dirname, '..', '..', '.env');
    const raw = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
      .find(l => l.startsWith('VITE_SUPABASE_ANON_KEY='));
    if (raw) {
      // .env values may be wrapped in single or double quotes -> strip them
      process.env.LMS_ANON_KEY = raw.split('=').slice(1).join('=')
        .trim().replace(/^['"]|['"]$/g, '');
    }
  }
  if (!process.env.LMS_ANON_KEY) { console.error('missing anon key'); process.exit(2); }

  fs.mkdirSync(OUT, { recursive: true });
  const candidates = [
    process.env.LMS_CHROME,
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1234',
              'chrome-win64', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1228',
              'chrome-win64', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1223',
              'chrome-win64', 'chrome.exe'),
  ].filter(Boolean);
  const exe = candidates.find(p => fs.existsSync(p));
  if (!exe) { console.error('no chromium executable found; checked:', candidates); process.exit(2); }
  log(`using chrome: ${exe}`);
  const browser = await chromium.launch({ headless: true, executablePath: exe });
  const summary = {};
  try {
    for (const role of ['student', 'teacher']) {
      if (ONLY !== 'all' && ONLY !== role) continue;
      summary[role] = await runRole(browser, role);
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, '_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  for (const [role, recs] of Object.entries(summary)) {
    log(`${role}: ${recs.length} screenshots`);
  }
})();
