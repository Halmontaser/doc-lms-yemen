const fs = require('fs');
const path = require('path');
const appDir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(appDir, 'template-preview.html'), 'utf8');
const checks = [
  { id: 'feature-service', ok: fs.existsSync(path.join(appDir, 'src', 'services', 'featureService.ts')) },
  { id: 'points-service', ok: fs.existsSync(path.join(appDir, 'src', 'services', 'pointsService.ts')) },
  { id: 'offline-service', ok: fs.existsSync(path.join(appDir, 'src', 'services', 'offlinePlayer.ts')) },
  { id: 'content-urls', ok: fs.existsSync(path.join(appDir, 'src', 'services', 'contentUrls.ts')) },
  { id: 'features-screen', ok: html.includes('id="screen-points"') },
  { id: 'platform-screen', ok: html.includes('id="screen-platform"') },
  { id: 'lock-support', ok: fs.existsSync(path.join(appDir, 'src', 'data', 'mockCourse.ts')) && fs.readFileSync(path.join(appDir, 'src', 'data', 'mockCourse.ts'), 'utf8').includes('locked?') && fs.readFileSync(path.join(appDir, 'src', 'data', 'mockCourse.ts'), 'utf8').includes('hidden?') },
  { id: 'notifications-section', ok: html.includes('الإشعارات والإعلانات') },
  { id: 'announcements-section', ok: html.includes('announce-card') },
  { id: 'teacher-directory', ok: html.includes('id="screen-teachers"') },
  { id: 'student-bookings', ok: html.includes('id="screen-bookings"') },
  { id: 'teacher-reservations', ok: html.includes('id="screen-treservations"') },
  { id: 'social-hub', ok: html.includes('id="screen-social"') },
  { id: 'chat', ok: html.includes('id="screen-chat"') },
  { id: 'parent-dashboard', ok: html.includes('id="screen-phome"') },
  { id: 'public-pages', ok: html.includes('id="screen-public"') && html.includes('id="screen-publicpage"') },
  { id: 'notifications-center', ok: html.includes('id="screen-notifications"') },
];
const report = { generatedAt: new Date().toISOString(), checks, pass: checks.every((c) => c.ok) };
const out = path.join(__dirname, 'reports', '02-feature-readiness.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log('FEATURE READINESS', report.pass ? 'PASS' : 'FAIL', '|', checks.filter((c) => c.ok).length + '/' + checks.length);
