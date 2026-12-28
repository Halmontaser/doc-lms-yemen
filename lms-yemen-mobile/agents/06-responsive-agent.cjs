const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..');
const htmlFile = path.join(appDir, 'template-preview.html');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const viewports = [
    { name: 'small-phone', width: 360, height: 720 },
    { name: 'large-phone', width: 430, height: 932 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1280, height: 900 },
  ];
  const results = [];
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await page.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>yt</body></html>' }));
    await page.route('https://phet.colorado.edu/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>phet</body></html>' }));
    await page.route('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>r2</body></html>' }));
    await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 30000 });
    await page.waitForSelector('.phone');
    const metrics = await page.evaluate(() => {
      const phone = document.querySelector('.phone');
      const r = phone.getBoundingClientRect();
      const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      const stage = document.querySelector('.stage').getBoundingClientRect();
      return { phoneWidth: Math.round(r.width), phoneHeight: Math.round(r.height), stageWidth: Math.round(stage.width), overflow };
    });
    // Open a few representative screens at each viewport
    const screens = [];
    for (const [label, fn] of [
      ['home', () => switchTab('home')],
      ['courses', () => switchTab('courses')],
      ['teacher-home', () => { switchRole('teacher'); switchTab('home'); }],
      ['lesson-plan-studio', () => openTeacherLessonPlan()],
      ['course-detail', () => { switchRole('student'); switchTab('home'); openCourse(); }],
      ['lesson', () => openLesson('الحركة في خط مستقيم')],
      ['activity-video', () => openActivity('video')],
      ['teachers', () => openTeachers()],
      ['bookings', () => openBookings()],
      ['social', () => openSocial()],
      ['chat', () => openChat()],
      ['parent', () => switchRole('parent')],
    ]) {
      await page.evaluate(fn);
      await page.waitForTimeout(120);
      const s = await page.evaluate(() => {
        const active = document.querySelector('.screen.active');
        const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        return { screen: active ? active.id : 'none', overflow };
      });
      screens.push({ label, ...s });
    }
    results.push({ viewport: vp, metrics, screens, pass: metrics.overflow <= 2 && screens.every((s) => s.overflow <= 2) });
    await page.close();
  }
  const report = { generatedAt: new Date().toISOString(), results, pass: results.every((r) => r.pass) };
  const out = path.join(__dirname, 'reports', '06-responsive.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log('RESPONSIVE', report.pass ? 'PASS' : 'FAIL', '| viewports', results.length);
  for (const r of results) console.log(' ', r.viewport.name, r.metrics.phoneWidth + 'x' + r.metrics.phoneHeight, 'overflow', r.metrics.overflow, 'screens', r.screens.map((s) => s.label + (s.overflow > 2 ? '⚠' : '')).join(','));
  await browser.close();
})().catch((e) => { console.error('RESPONSIVE ERROR', e); process.exit(2); });
