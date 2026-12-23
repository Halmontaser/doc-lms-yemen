/**
 * AI Module (DeepTutor) — Playwright UI E2E
 * -----------------------------------------
 * Run against a locally running app (npm run dev -> http://localhost:3000):
 *
 *   set APP_TEST_URL=http://localhost:3000
 *   set E2E_STUDENT_EMAIL=...   set E2E_STUDENT_PASSWORD=...
 *   node scripts/test-ai-module-ui-playwright.cjs
 *
 * NOTE: «طالب زائر» is a synthetic client-side session WITHOUT a Supabase token
 * -> DeepTutor only shows the local heuristic (guest notice), never /api/ai/chat.
 * Real AI answers therefore need a signed-in student account (E2E_STUDENT_*).
 *
 * Optional role tests: E2E_TEACHER_EMAIL/PASSWORD, E2E_PARENT_EMAIL/PASSWORD.
 * Screenshots + results.json go to .agents/test-artifacts/ai-ui-e2e/.
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE_URL = (process.env.APP_TEST_URL || 'http://localhost:3000').replace(/\/+$/, '');
const ART = path.resolve(__dirname, '../.agents/test-artifacts/ai-ui-e2e');
fs.mkdirSync(ART, { recursive: true });

let passed = 0;
let failed = 0;
const results = [];

function assert(cond, msg) { if (!cond) throw new Error(msg); }

async function runTest(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    passed++;
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log('  PASS  ' + name + '  (' + (Date.now() - t0) + 'ms)');
  } catch (e) {
    failed++;
    const msg = String((e && e.message) || e).split('\n')[0].slice(0, 400);
    results.push({ name, ok: false, error: msg });
    console.log('  FAIL  ' + name + '  —  ' + msg);
  }
}

async function shot(page, name) {
  try { await page.screenshot({ path: path.join(ART, name + '.png') }); } catch {}
}

async function visible(page, loc) {
  try { return await loc.first().isVisible(); } catch { return false; }
}

/** Click a course row (courses-v2 list). */
async function openCourse(page, title, preferText) {
  // Hidden mobile/desktop duplicates exist -> only match visible text, then click its cursor-pointer card.
  // The list can load in two views: root subjects (اللغة العربية) or child courses (النحو والصرف).
  const titles = Array.isArray(title) ? title : [title];
  let matches = null;
  const deadline = Date.now() + 20000;
  while (!matches && Date.now() < deadline) {
    for (const tt of titles) {
      const m = page.getByText(tt, { exact: true }).filter({ visible: true });
      if ((await m.count()) > 0) { matches = m; break; }
    }
    if (!matches) await page.waitForTimeout(500);
  }
  if (!matches) throw new Error('course card not found: ' + titles.join(' | '));
  let chosen = null;
  if (preferText) {
    const n = await matches.count();
    for (let i = 0; i < n; i++) {
      const c = matches.nth(i).locator('xpath=ancestor::*[contains(@class,"cursor-pointer")][1]');
      if ((await c.innerText()).includes(preferText)) { chosen = c; break; }
    }
  }
  if (!chosen) chosen = matches.first().locator('xpath=ancestor::*[contains(@class,"cursor-pointer")][1]');
  await chosen.click();
  await page.waitForTimeout(2000);
}

/** From a course page: refresh curriculum, pick the grammar branch if present, start learning. */
async function enterFirstLesson(page) {
  const refresh = page.getByText('تحديث وإعادة تحميل المنهج');
  if (await visible(page, refresh)) {
    await refresh.first().click();
    await page.waitForTimeout(2500);
  }
  const branch = page.getByText('النحو والصرف').filter({ visible: true }).first();
  if (await visible(page, branch)) {
    await branch.click();
    await page.waitForTimeout(2000);
  }
  const cont = page.getByRole('button', { name: /متابعة التعلم/ }).filter({ visible: true }).first();
  if (await visible(page, cont)) {
    await cont.click();
  } else {
    const lesson = page.getByText(/الفعل الصحيح والمعتل/).filter({ visible: true }).first();
    if (await visible(page, lesson)) await lesson.click();
  }
  await page.waitForTimeout(2500);
}

async function openDeepTutor(page) {
  // Desktop dock: «إعادة فتح المعلم الذكي AI» (restore from hidden); mobile sheet: «فتح المعلم الذكي AI».
  const fab = page.locator('[aria-label="إعادة فتح المعلم الذكي AI"], [aria-label="فتح المعلم الذكي AI"]').filter({ visible: true }).first();
  await fab.waitFor({ timeout: 15000 });
  await fab.click();
  await page.getByText('DeepTutor Learning Space').first().waitFor({ timeout: 20000 });
}

/** Ask a question as an authenticated user; returns the /api/ai/chat Response. */
async function ask(page, q) {
  const input = page.locator('input[placeholder*="اسأل المعلم الذكي"]').first();
  await input.waitFor({ timeout: 15000 });
  await input.fill(q);
  const waitResp = page.waitForResponse((r) => r.url().includes('/api/ai/chat'), { timeout: 120000 });
  await input.press('Enter');
  const resp = await waitResp;
  await page.waitForTimeout(7000);
  return resp;
}

/** Ask as guest — no network request, only the local heuristic answer. */
async function askGuest(page, q) {
  const input = page.locator('input[placeholder*="اسأل المعلم الذكي"]').first();
  await input.waitFor({ timeout: 15000 });
  await input.fill(q);
  await input.press('Enter');
  await page.waitForTimeout(4000);
}

async function loginWithPassword(page, email, password) {
  await page.goto(BASE_URL + '/auth', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const emailInput = page.locator('input[placeholder*="البريد"]').first();
  await emailInput.waitFor({ timeout: 15000 });
  await emailInput.fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).last().click();
  await page.waitForTimeout(5000);
}

async function goToCourses(page) {
  await page.goto(BASE_URL + '/courses-v2', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
}

async function tokenFromPage(page) {
  return page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.includes('-auth-token'));
    if (!k) return null;
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v.access_token || (Array.isArray(v) ? v[0] && v[0].access_token : null) || null;
    } catch { return null; }
  });
}

(async () => {
  console.log('\n=== AI Module (DeepTutor) UI E2E — ' + BASE_URL + ' ===\n');

  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', headless: process.env.HEADED !== '1' });
  } catch (e) {
    console.log('channel launch failed, trying bundled chromium...');
    browser = await chromium.launch({ headless: process.env.HEADED !== '1' });
  }

  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ar-YE' });
  const page = await guestCtx.newPage();
  page.setDefaultTimeout(25000);

  // ── 01 — auth page ─────────────────────────────────────────────────────
  await runTest('01 · صفحة الدخول عربية RTL وفيها زر الطالب الزائر', async () => {
    await page.goto(BASE_URL + '/auth', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    const dir = await page.locator('html').getAttribute('dir');
    assert(dir === 'rtl', 'expected html dir=rtl, got: ' + dir);
    await page.getByRole('button', { name: /طالب زائر/ }).first().waitFor({ timeout: 15000 });
    await shot(page, '01-auth');
  });

  // ── 02 — guest login ───────────────────────────────────────────────────
  await runTest('02 · الدخول كطالب زائر يفتح قائمة المقررات', async () => {
    await page.getByRole('button', { name: /طالب زائر/ }).first().click();
    await page.waitForURL(/courses-v2/, { timeout: 40000 });
    await page.getByText('وضع الطالب الزائر').first().waitFor({ timeout: 20000 });
    await shot(page, '02-courses');
  });

  // ── 03 — open Arabic course → branch → lesson ──────────────────────────
  await runTest('03 · فتح مقرر اللغة العربية → النحو والصرف → درس الفعل الصحيح والمعتل', async () => {
    await openCourse(page, ['اللغة العربية', 'النحو والصرف']);
    await enterFirstLesson(page);
    await page.getByText('قائمة الدروس').first().waitFor({ timeout: 20000 });
    const bodyText = await page.locator('body').innerText();
    assert(/الفعل الصحيح/.test(bodyText), 'lesson title not found on lesson page');
    await shot(page, '03-lesson');
  });

  // ── 04 — DeepTutor opens within the lesson context ─────────────────────
  await runTest('04 · فتح DeepTutor داخل الدرس وورود سياق الدرس في الترويسة', async () => {
    await openDeepTutor(page);
    const text = await page.locator('body').innerText();
    assert(text.includes('DeepTutor Learning Space'), 'DeepTutor header missing');
    assert(text.includes('الدرس:'), 'lesson context line missing in DeepTutor header');
    await shot(page, '04-deeptutor-open');
  });

  // ── 05 — guest chat shows the guest notice (offline heuristic, no token) ─
  await runTest('05 · الضيف: الرد محلي + تنبيه «وضع الزائر» (لا يوجد توكن → لا نداء API)', async () => {
    await askGuest(page, 'ما الفرق بين الفعل الصحيح والمعتل؟');
    const text = await page.locator('body').innerText();
    assert(/وضع الزائر/.test(text), 'guest notice/badge not shown for guest chat');
    await shot(page, '05-guest-chat');
  });

  await guestCtx.close();

  // ── signed-in student flow (needs credentials) ─────────────────────────
  const hasStudent = !!(process.env.E2E_STUDENT_EMAIL && process.env.E2E_STUDENT_PASSWORD);
  if (!hasStudent) {
    console.log('\n  SKIP  06–09 · الحساب الطالب — set E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD');
  } else {
    const studentCtx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ar-YE' });
    const sp = await studentCtx.newPage();
    sp.setDefaultTimeout(25000);
    let studentToken = null;

    await runTest('06 · تسجيل دخول طالب حقيقي (بريد + كلمة مرور)', async () => {
      await loginWithPassword(sp, process.env.E2E_STUDENT_EMAIL, process.env.E2E_STUDENT_PASSWORD);
      studentToken = await tokenFromPage(sp);
      assert(!!studentToken, 'no Supabase access token after login');
      await shot(sp, '06-student-login');
    });

    await runTest('07 · طالب مسجّل: سؤال DeepTutor → رد DeepSeek حقيقي بلا «وضع عدم الاتصال المحلي»', async () => {
      await goToCourses(sp);
      await openCourse(sp, ['اللغة العربية', 'النحو والصرف']);
      await enterFirstLesson(sp);
      await sp.getByText('قائمة الدروس').first().waitFor({ timeout: 20000 });
      await openDeepTutor(sp);
      const resp = await ask(sp, 'ما الفرق بين الفعل الصحيح والمعتل؟');
      assert(resp.status() === 200, 'chat HTTP status: ' + resp.status());
      const off = await visible(sp, sp.getByText('وضع عدم الاتصال المحلي'));
      await shot(sp, '07-student-chat');
      assert(!off, 'chat returned the OFFLINE FALLBACK badge (credits/provider problem)');
    });

    await runTest('08 · الطالب لا يستطيع استدعاء endpoint خاص بالمعلم (403)', async () => {
      assert(!!studentToken, 'student token missing');
      const status = await sp.evaluate(async (tok) => {
        const r = await fetch('/api/ai/teacher/rubric', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
          body: JSON.stringify({ question: 'اختبار' }),
        });
        return r.status;
      }, studentToken);
      assert(status === 403, 'expected 403 for student → /api/ai/teacher/rubric, got ' + status);
    });

    await runTest('09 · سياق مقرر ثانٍ (التربية الإسلامية) → DeepTutor يفتح بدرس مختلف', async () => {
      // Navigate directly to the term-1 Islamic course (deterministic; the list view is flaky between root/subject cards)
      await sp.goto(BASE_URL + '/courses-v2/islm10p1?grade=10&term=1', { waitUntil: 'domcontentloaded' });
      await sp.waitForTimeout(3000);
      await enterFirstLesson(sp);
      await sp.getByText('قائمة الدروس').first().waitFor({ timeout: 20000 });
      await openDeepTutor(sp);
      const text = await sp.locator('body').innerText();
      assert(text.includes('الدرس:'), 'lesson context line missing after switching course');
      await shot(sp, '09-second-course');
    });

    await studentCtx.close();
  }

  // ── optional teacher surface ────────────────────────────────────────────
  if (process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD) {
    await runTest('10 · المعلم يرى «أدوات المعلم الذكية» في لوحة المعلم', async () => {
      const tc = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ar-YE' });
      const tp = await tc.newPage();
      await loginWithPassword(tp, process.env.E2E_TEACHER_EMAIL, process.env.E2E_TEACHER_PASSWORD);
      await tp.goto(BASE_URL + '/teacher-dashboard', { waitUntil: 'domcontentloaded' }).catch(() => {});
      await tp.waitForTimeout(3000);
      const bodyText = await tp.locator('body').innerText();
      assert(bodyText.includes('أدوات المعلم الذكية'), 'AITeacherTools panel not found on teacher dashboard');
      await shot(tp, '10-teacher-tools');
      await tc.close();
    });
  } else {
    console.log('  SKIP  10 · أدوات المعلم — set E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD to run');
  }

  // ── optional parent surface ─────────────────────────────────────────────
  if (process.env.E2E_PARENT_EMAIL && process.env.E2E_PARENT_PASSWORD) {
    await runTest('11 · ولي الأمر يرى «مساعد ولي الأمر الذكي» في لوحة الوالدين', async () => {
      const pc = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ar-YE' });
      const pp = await pc.newPage();
      await loginWithPassword(pp, process.env.E2E_PARENT_EMAIL, process.env.E2E_PARENT_PASSWORD);
      await pp.waitForTimeout(3000);
      const bodyText = await pp.locator('body').innerText();
      assert(bodyText.includes('مساعد ولي الأمر الذكي'), 'Parent AI assistant panel not found on parent dashboard');
      await shot(pp, '11-parent-assistant');
      await pc.close();
    });
  } else {
    console.log('  SKIP  11 · مساعد ولي الأمر — set E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD to run');
  }

  await browser.close();

  console.log('\n=== SUMMARY: ' + passed + ' passed, ' + failed + ' failed ===');
  fs.writeFileSync(path.join(ART, 'results.json'), JSON.stringify(results, null, 2));
  console.log('Results: ' + path.join(ART, 'results.json'));
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
