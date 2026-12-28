const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..');
const htmlFile = path.join(appDir, 'template-preview.html');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>yt</body></html>' }));
  await page.route('https://phet.colorado.edu/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>phet</body></html>' }));
  await page.route('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>r2</body></html>' }));
  await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.phone');

  const rows = [];
  async function audit(label) {
    const s = await page.evaluate(() => {
      const active = document.querySelector('.screen.active');
      const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      let smallTargets = 0, smallText = 0;
      const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      document.querySelectorAll('button, [onclick]').forEach((el) => { if (!visible(el)) return; const r = el.getBoundingClientRect(); if (r.width < 44 || r.height < 44) smallTargets++; });
      document.querySelectorAll('#appScroll *').forEach((el) => { if (el.children.length > 0) return; const txt = (el.textContent || '').trim(); if (!txt || !visible(el)) return; if (parseFloat(getComputedStyle(el).fontSize) < 12) smallText++; });
      return { screen: active ? active.id : 'none', overflow, smallTargets, smallText };
    });
    rows.push({ label, ...s });
  }
  const ev = (fn) => page.evaluate(fn);
  const wait = (ms = 110) => page.waitForTimeout(ms);

  // Student tabs
  await ev(() => switchTab('home')); await wait(); await audit('student-home');
  await ev(() => switchTab('courses')); await wait(); await audit('student-courses');
  await ev(() => switchTab('progress')); await wait(); await audit('student-progress');
  await ev(() => switchTab('profile')); await wait(); await audit('student-profile');

  // Course / lesson / all 21 activities
  await ev(() => openCourse()); await wait(); await audit('course-detail');
  await ev(() => openLesson('الحركة في خط مستقيم')); await wait(); await audit('lesson');
  const activities = ['video','classroom','pages','html','slides','flashcards','simulation','game','exercises','quiz','challenge','solutions','exam','tutor','notes','party','offline','contentreader','questionbank','whiteboard','engyup'];
  for (const type of activities) {
    await ev((t) => openActivity(t), type); await wait(); await audit('activity-' + type); await ev(() => goBack()); await wait(60);
  }
  await ev(() => goBack()); await wait(); // back to course
  await ev(() => goBack()); await wait(); // back to home

  // Student feature screens
  await ev(() => openTeachers()); await wait(); await audit('teachers-directory'); await ev(() => goBack()); await wait(60);
  await ev(() => openBookings()); await wait(); await audit('bookings'); await ev(() => goBack()); await wait(60);
  await ev(() => openSocial()); await wait(); await audit('social'); await ev(() => goBack()); await wait(60);
  await ev(() => openChat()); await wait(); await audit('chat'); await ev(() => goBack()); await wait(60);
  await ev(() => openPublic()); await wait(); await audit('public-pages'); await ev(() => goBack()); await wait(60);
  await ev(() => openPublicPage('auth')); await wait(); await audit('public-auth'); await ev(() => goBack()); await wait(60);
  await ev(() => openPoints()); await wait(); await audit('points'); await ev(() => goBack()); await wait(60);
  await ev(() => openPlatform()); await wait(); await audit('platform'); await ev(() => goBack()); await wait(60);
  await ev(() => openNotifications()); await wait(); await audit('notifications'); await ev(() => goBack()); await wait(60);
  await ev(() => openStates()); await wait(); await audit('ui-states'); await ev(() => goBack()); await wait(60);

  // Teacher screens
  await ev(() => switchRole('teacher')); await wait(160); await audit('teacher-home');
  await ev(() => switchTab('classes')); await wait(); await audit('teacher-classes');
  await ev(() => switchTab('prep')); await wait(); await audit('teacher-prep');
  await ev(() => switchTab('quizzes')); await wait(); await audit('teacher-quizzes');
  await ev(() => openTeacherLessonPlan()); await wait(); await audit('teacher-lesson-plan'); await ev(() => goBack()); await wait(60);
  await ev(() => openTeacherQuizStudio()); await wait(); await audit('teacher-quiz-studio'); await ev(() => goBack()); await wait(60);
  await ev(() => openTeacherLive()); await wait(); await audit('teacher-live'); await ev(() => goBack()); await wait(60);
  await ev(() => openTeacherReports()); await wait(); await audit('teacher-reports'); await ev(() => goBack()); await wait(60);
  await ev(() => openTeacherReservations()); await wait(); await audit('teacher-reservations'); await ev(() => goBack()); await wait(60);

  // Parent screens
  await ev(() => switchRole('parent')); await wait(160); await audit('parent-home');
  await ev(() => switchTab('courses')); await wait(); await audit('parent-courses');
  await ev(() => switchTab('settings')); await wait(); await audit('parent-settings');

  const issues = rows.filter((r) => r.overflow > 2 || r.smallTargets > 0 || r.smallText > 0);
  const score = Math.max(0, Math.min(100, Math.round(100 - issues.length * 2 - consoleErrors.length * 2)));
  const report = { generatedAt: new Date().toISOString(), viewport: '390x844', screens: rows, issues, consoleErrors, score, pass: score >= 90 && consoleErrors.length === 0 };
  const out = path.join(__dirname, 'reports', '10-ui-ux-full-test.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log('UI/UX FULL TEST SCORE:', score + '/100');
  console.log('Screens tested:', rows.length);
  console.log('Issues:', issues.length);
  for (const i of issues) console.log('  ', i.label, 'overflow', i.overflow, 'smallTargets', i.smallTargets, 'smallText', i.smallText);
  console.log('Console errors:', consoleErrors.length);
  await browser.close();
})().catch((e) => { console.error('UI/UX TEST ERROR', e); process.exit(2); });
