const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const appDir = __dirname;
const htmlFile = path.join(appDir, 'template-preview.html');
const outFile = path.join(appDir, 'preview-screens', 'ux-agent-report.json');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 720 } });
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>yt</body></html>' }));
  await page.route('https://phet.colorado.edu/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>phet</body></html>' }));
  await page.route('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>r2</body></html>' }));
  await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.phone');

  async function auditScreen(label) {
    return await page.evaluate((label) => {
      const phone = document.getElementById('phone');
      const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      let smallTargets = 0, smallText = 0;
      const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      document.querySelectorAll('button, [onclick]').forEach((el) => {
        if (!visible(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) smallTargets++;
      });
      document.querySelectorAll('#appScroll *').forEach((el) => {
        if (el.children.length > 0) return;
        const txt = (el.textContent || '').trim(); if (!txt) return;
        if (!visible(el)) return;
        if (parseFloat(getComputedStyle(el).fontSize) < 12) smallText++;
      });
      const active = document.querySelector('.screen.active');
      return { label, screen: active ? active.id : 'none', overflow, smallTargets, smallText, rtl: document.documentElement.dir, lang: document.documentElement.lang };
    }, label);
  }

  const screens = [];
  const run = async (label) => screens.push(await auditScreen(label));
  const nav = (fn) => page.evaluate(fn);

  await run('student-home');
  await nav(() => switchTab('courses')); await page.waitForTimeout(120); await run('student-courses');
  await nav(() => switchTab('progress')); await page.waitForTimeout(120); await run('student-progress');
  await nav(() => switchTab('profile')); await page.waitForTimeout(120); await run('student-profile');
  await nav(() => switchRole('teacher')); await page.waitForTimeout(180); await run('teacher-home');
  await nav(() => switchTab('classes')); await page.waitForTimeout(120); await run('teacher-classes');
  await nav(() => switchTab('prep')); await page.waitForTimeout(120); await run('teacher-prep');
  await nav(() => switchTab('quizzes')); await page.waitForTimeout(120); await run('teacher-quizzes');
  await nav(() => openTeacherLessonPlan()); await page.waitForTimeout(120); await run('teacher-lesson-plan-studio');
  await page.click('#screen-tlessonplan .back-btn'); await page.waitForTimeout(120);
  await nav(() => openTeacherQuizStudio()); await page.waitForTimeout(120); await run('teacher-quiz-studio');
  await page.click('#screen-tquizstudio .back-btn'); await page.waitForTimeout(120);
  await nav(() => openTeacherLive()); await page.waitForTimeout(120); await run('teacher-live');
  await page.click('#screen-tlive .back-btn'); await page.waitForTimeout(120);
  await nav(() => openTeacherReports()); await page.waitForTimeout(120); await run('teacher-reports');
  await page.click('#screen-treports .back-btn'); await page.waitForTimeout(120);
  await nav(() => { switchRole('student'); switchTab('home'); openCourse(); }); await page.waitForTimeout(150); await run('student-course-detail');
  await nav(() => openLesson('الحركة في خط مستقيم')); await page.waitForTimeout(150); await run('student-lesson');
  await nav(() => openActivity('video')); await page.waitForTimeout(150); await run('student-activity-video');
  await page.click('#screen-activity .back-btn'); await page.waitForTimeout(120);
  await nav(() => openActivity('pages')); await page.waitForTimeout(150); await run('student-activity-pages');
  await page.click('#screen-activity .back-btn'); await page.waitForTimeout(120);
  await nav(() => { openCourse(); }); await page.waitForTimeout(120);
  await page.click('#screen-course .back-btn'); await page.waitForTimeout(120);
  await nav(() => openPoints()); await page.waitForTimeout(120); await run('points-features');
  await page.click('#screen-points .back-btn'); await page.waitForTimeout(120);
  await nav(() => openPlatform()); await page.waitForTimeout(120); await run('platform-capabilities');
  await page.click('#screen-platform .back-btn'); await page.waitForTimeout(120);
  await nav(() => openStates()); await page.waitForTimeout(120); await run('ui-states');

  let score = 100;
  for (const s of screens) {
    if (s.overflow > 2) score -= 5;
    score -= s.smallTargets * 0.5;
    score -= s.smallText * 0.25;
  }
  if (consoleErrors.length) score -= consoleErrors.length * 2;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const report = { score, screens, consoleErrors };
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log('UX AGENT SCORE:', score);
  console.log('Screens audited:', screens.length);
  console.log('Issues:', JSON.stringify(screens.filter((s) => s.overflow > 2 || s.smallTargets > 0 || s.smallText > 0), null, 2));
  console.log('Console errors:', consoleErrors.length);
  await browser.close();
})().catch((e) => { console.error('AGENT ERROR', e); process.exit(2); });
