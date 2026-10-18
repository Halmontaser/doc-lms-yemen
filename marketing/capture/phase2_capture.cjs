#!/usr/bin/env node
/**
 * Phase-2 capture: sections that are reached by *clicking* rather than by URL.
 *
 *  - teacher dashboard sections (planner / exams / classes / students / resources)
 *  - lesson studio tabs inside a lesson (overview / pathway / questions / flashcards)
 *  - student lesson: units -> lesson -> activity cards
 *  - student progress after opening a course
 *
 *   node capture/phase2_capture.cjs [--role=student|teacher|all] [--base=...]
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = (process.argv.find(a => a.startsWith('--base=')) || '').split('=')[1]
  || 'http://localhost:3000';
const ROLE = (process.argv.find(a => a.startsWith('--role=')) || '').split('=')[1] || 'all';
const OUT = path.resolve(__dirname, '..', 'handbook-live', 'raw');
const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const ANON = () => (process.env.LMS_ANON_KEY || '').trim();

const ACCOUNTS = {
  student: { email: 'student11@lms.com', password: 'yasmin81' },
  teacher: { email: 'hossam@lms.com', password: 'harby2026' },
};

const log = (...a) => console.log('[p2]', ...a);

async function signIn(email, password) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) throw new Error(`sign-in ${r.status}`);
  return r.json();
}

async function newPage(browser, session) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 950 }, locale: 'ar-YE',
  });
  await context.addInitScript(([k, v]) => localStorage.setItem(k, v),
    ['sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify({
      access_token: session.access_token, token_type: 'bearer',
      expires_in: session.expires_in,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: session.refresh_token, user: session.user,
    })]);
  const page = await context.newPage();
  page.on('pageerror', () => {});
  return { context, page };
}

async function shot(page, role, id, note, log_) {
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const dir = path.join(OUT, role);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const text = await page.evaluate(() => document.body.innerText.slice(0, 220)).catch(() => '');
  log_(`  ${id}.png  ${(fs.statSync(file).size / 1024).toFixed(0)}K  ${page.url()}`);
  return { id, note, url: page.url(), bytes: fs.statSync(file).size, textSample: text };
}

/** click the first visible control whose text contains one of the needles */
async function clickText(page, needles, timeout = 7000) {
  for (const needle of needles) {
    const loc = page.locator(`a:has-text("${needle}"), button:has-text("${needle}")`).first();
    try {
      if (await loc.count()) {
        await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await loc.click({ timeout });
        return needle;
      }
    } catch { /* try next */ }
  }
  return null;
}

async function teacherRun(browser, session) {
  const { context, page } = await newPage(browser, session);
  const recs = [];
  await page.goto(`${BASE}/teacher-dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(8000);
  recs.push(await shot(page, 'teacher', '11-teacher-overview', 'لوحة المعلم — النظرة العامة', log));

  const sections = [
    ['12-teacher-courses', ['المقررات والمناهج'], 'المقررات والمناهج المسندة'],
    ['13-teacher-classes', ['فصول المقررات والخصص', 'فصول المقررات'], 'فصول المقررات والخصص'],
    ['14-teacher-exams', ['استوديو الاختبارات'], 'استوديو الاختبارات والأتمتة'],
    ['15-teacher-planner', ['دفتر التحضير'], 'دفتر التحضير الإلكتروني'],
    ['16-teacher-students', ['طلابي ودعوة الصف', 'طلابي'], 'طلابي والمتابعون'],
    ['17-teacher-resources', ['ملفي التعريفي والموارد'], 'الملف التعريفي والموارد'],
  ];
  for (const [id, needles, note] of sections) {
    const hit = await clickText(page, needles);
    if (!hit) { log(`  skip ${id}: none of ${needles.join('|')} found`); continue; }
    await page.waitForTimeout(5000);
    recs.push(await shot(page, 'teacher', id, note, log));
  }
  await context.close();
  return recs;
}

async function studentRun(browser, session) {
  const { context, page } = await newPage(browser, session);
  const recs = [];

  // 1) open a course from the catalog -> units page
  await page.goto(`${BASE}/courses-v2?grade=10&term=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(7000);
  let opened = await clickText(page, ['استعراض المنهج']);
  log(`  course open: ${opened}`);
  await page.waitForTimeout(8000);
  if (opened) recs.push(await shot(page, 'student', '20-course-units', 'وحدات المقرر ودروسه', log));

  // 2) open a lesson
  let lesson = await clickText(page, ['الدرس', 'الفعل', 'المبتدأ', 'النحو']);
  log(`  lesson open: ${lesson}`);
  await page.waitForTimeout(10000);
  if (lesson) recs.push(await shot(page, 'student', '21-lesson-activities', 'قلب الدرس وبطاقات الأنشطة', log));

  // 3) open the first activity
  const act = await clickText(page, ['صفحات الكتاب', 'الدرس التفاعلي', 'تشغيل', 'معاينة', 'الفصل الافتراضي']);
  log(`  activity open: ${act}`);
  await page.waitForTimeout(9000);
  if (act) recs.push(await shot(page, 'student', '22-activity-open', 'نشاط تعليمي مفتوح داخل الدرس', log));

  // 4) progress after opening a course
  await page.goto(`${BASE}/progress`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(8000);
  recs.push(await shot(page, 'student', '23-progress-after', 'سجل التقدم بعد بدء المقرر', log));

  await context.close();
  return recs;
}

(async () => {
  if (!ANON()) { console.error('missing anon key'); process.exit(2); }
  const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1234',
    'chrome-win64', 'chrome.exe');
  const browser = await chromium.launch({ headless: true, executablePath: exe });
  const summary = {};
  try {
    if (ROLE === 'all' || ROLE === 'student') {
      log('--- student ---');
      summary.student = await studentRun(browser, await signIn(
        ACCOUNTS.student.email, ACCOUNTS.student.password));
    }
    if (ROLE === 'all' || ROLE === 'teacher') {
      log('--- teacher ---');
      summary.teacher = await teacherRun(browser, await signIn(
        ACCOUNTS.teacher.email, ACCOUNTS.teacher.password));
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, '_phase2.json'), JSON.stringify(summary, null, 2), 'utf8');
  for (const [k, v] of Object.entries(summary)) log(`${k}: ${v.length} shots`);
})();
