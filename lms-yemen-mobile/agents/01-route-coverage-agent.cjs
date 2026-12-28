const fs = require('fs');
const path = require('path');
const appDir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(appDir, 'template-preview.html'), 'utf8');

const expectedScreens = {
  'screen-home': 'student home', 'screen-courses': 'courses', 'screen-course': 'course detail',
  'screen-lesson': 'lesson player', 'screen-activity': 'activity viewer', 'screen-progress': 'progress',
  'screen-profile': 'profile/settings', 'screen-thome': 'teacher home', 'screen-tclasses': 'teacher classes',
  'screen-tprep': 'teacher prep', 'screen-tquizzes': 'teacher quizzes', 'screen-tlessonplan': 'lesson plan studio',
  'screen-tquizstudio': 'quiz studio', 'screen-tlive': 'live classes', 'screen-treports': 'reports',
  'screen-points': 'points & features', 'screen-platform': 'platform capabilities', 'screen-states': 'ui states',
  'screen-teachers': 'teacher directory', 'screen-bookings': 'student bookings', 'screen-treservations': 'teacher reservations',
  'screen-social': 'social hub', 'screen-chat': 'chat', 'screen-phome': 'parent dashboard', 'screen-public': 'public pages hub',
  'screen-publicpage': 'public page detail', 'screen-notifications': 'notifications center',
};

const present = []; const missing = [];
for (const [id, label] of Object.entries(expectedScreens)) {
  if (html.includes('id="' + id + '"')) present.push({ id, label }); else missing.push({ id, label });
}

const expoDir = path.join(appDir, 'src', 'screens');
const expoScreens = fs.readdirSync(expoDir).filter((f) => f.endsWith('.tsx')).map((f) => f.replace('.tsx', ''));
const teacherExpo = fs.readdirSync(path.join(expoDir, 'teacher')).filter((f) => f.endsWith('.tsx')).map((f) => f.replace('.tsx', ''));

const report = {
  generatedAt: new Date().toISOString(),
  templateScreensPresent: present.length,
  templateScreensMissing: missing,
  expoScreens: expoScreens.concat(teacherExpo.map((f) => 'teacher/' + f)).sort(),
  pass: missing.length === 0,
};
const out = path.join(__dirname, 'reports', '01-route-coverage.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log('ROUTE COVERAGE', report.pass ? 'PASS' : 'FAIL', '| screens', present.length + '/' + Object.keys(expectedScreens).length, '| expo', report.expoScreens.length);
