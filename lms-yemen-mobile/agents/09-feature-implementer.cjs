const fs = require('fs');
const path = require('path');
const appDir = path.join(__dirname, '..');

// One feature at a time; mirrors src/features/featureManifests.ts
const FEATURES = [
  { id: 'student-home', html: 'screen-home', expo: 'HomeScreen' },
  { id: 'courses', html: 'screen-courses', expo: 'CoursesScreen' },
  { id: 'course-detail', html: 'screen-course', expo: 'CourseDetailScreen' },
  { id: 'lesson-player', html: 'screen-lesson', expo: 'LessonScreen' },
  { id: 'activities', html: 'screen-activity', expo: 'ActivityScreen' },
  { id: 'progress', html: 'screen-progress', expo: 'ProgressScreen' },
  { id: 'settings', html: 'screen-profile', expo: 'ProfileScreen' },
  { id: 'teacher-home', html: 'screen-thome', expo: 'teacher/TeacherHomeScreen' },
  { id: 'teacher-classes', html: 'screen-tclasses', expo: 'teacher/TeacherClassesScreen' },
  { id: 'lesson-planner', html: 'screen-tlessonplan', expo: 'teacher/TeacherLessonPlanScreen' },
  { id: 'quiz-studio', html: 'screen-tquizstudio', expo: 'teacher/TeacherQuizStudioScreen' },
  { id: 'live-classes', html: 'screen-tlive', expo: 'teacher/TeacherLiveScreen' },
  { id: 'teacher-reports', html: 'screen-treports', expo: 'teacher/TeacherReportsScreen' },
  { id: 'points-features', html: 'screen-points', expo: 'PointsFeaturesScreen' },
  { id: 'platform', html: 'screen-platform', expo: 'PlatformFeaturesScreen' },
  { id: 'notifications', html: 'screen-notifications', expo: 'NotificationsScreen' },
  { id: 'teachers-directory', html: 'screen-teachers', expo: 'TeachersScreen' },
  { id: 'bookings', html: 'screen-bookings', expo: 'BookingsScreen' },
  { id: 'teacher-reservations', html: 'screen-treservations', expo: 'TeacherReservationsScreen' },
  { id: 'social-hub', html: 'screen-social', expo: 'SocialScreen' },
  { id: 'chat', html: 'screen-chat', expo: 'ChatScreen' },
  { id: 'parent-dashboard', html: 'screen-phome', expo: 'ParentDashboardScreen' },
  { id: 'public-pages', html: 'screen-public', expo: 'PublicPagesScreen' },
  { id: 'auth', html: 'screen-publicpage', expo: 'AuthScreen' },
];

const html = fs.readFileSync(path.join(appDir, 'template-preview.html'), 'utf8');
const rows = [];
for (const f of FEATURES) {
  const hasHtml = html.includes('id="' + f.html + '"');
  const hasExpo = fs.existsSync(path.join(appDir, 'src', 'screens', f.expo + '.tsx'));
  rows.push({ ...f, hasHtml, hasExpo, complete: hasHtml && hasExpo });
}
const missing = rows.filter((r) => !r.complete);
const report = { generatedAt: new Date().toISOString(), features: rows, missing, pass: missing.length === 0 };
const out = path.join(__dirname, 'reports', '09-feature-implementer.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log('FEATURE IMPLEMENTER', report.pass ? 'PASS' : 'FAIL', '| features', rows.length, '| complete', rows.filter((r) => r.complete).length, '| missing', missing.length ? missing.map((m) => m.id).join(',') : 'none');
for (const r of rows) console.log(' ', r.id, r.complete ? 'OK' : 'MISSING');
