import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Responsive Views: TeacherDashboard has explicit PC (Desktop) and Mobile view boundaries', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  // 1. Desktop Executive Sidebar check (hidden md:flex)
  assert.ok(
    content.includes('hidden md:flex flex-col w-64 shrink-0 bg-white dark:bg-[#0c1222]'),
    'Expected TeacherDashboard to include a dedicated desktop executive sidebar hidden on mobile (hidden md:flex)'
  );

  // 2. Mobile Top Header (md:hidden)
  assert.ok(
    content.includes('header className="md:hidden sticky top-0'),
    'Expected TeacherDashboard to include mobile-specific sticky top bar (md:hidden)'
  );

  // 3. Desktop Top Header (hidden md:flex)
  assert.ok(
    content.includes('header className="hidden md:flex items-center justify-between'),
    'Expected TeacherDashboard to include desktop-specific executive top bar (hidden md:flex)'
  );

  // 4. Mobile Bottom App Bar (md:hidden)
  assert.ok(
    content.includes('nav className="md:hidden fixed bottom-0 left-0 right-0'),
    'Expected TeacherDashboard to include a fixed mobile bottom navigation bar (md:hidden)'
  );

  // 5. Desktop Split Panel on Dashboard tab (grid grid-cols-1 lg:grid-cols-2)
  assert.ok(
    content.includes('grid grid-cols-1 lg:grid-cols-2 gap-5'),
    'Expected TeacherDashboard overview to feature a 2-column desktop split panel'
  );

  // 6. Mobile vs Desktop Students View (md:hidden cards vs hidden md:block table)
  assert.ok(
    content.includes('md:hidden space-y-2') && content.includes('hidden md:block rounded-2xl'),
    'Expected Student management to have separate mobile card stack and desktop full table'
  );

  // 7. Neon pill indicator for mobile navigation active states
  assert.ok(
    content.includes('neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]'),
    'Expected mobile bottom navigation to feature cyan neon-pill active indicator'
  );
});

test('Friendly & Easy UI: TeacherDashboard enforces Arabic localization, explanatory microcopy, and friendly empty states', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  // 1. Arabic localization in mobile header (no harsh English 'General')
  assert.ok(
    content.includes('<span>المنصة التعليمية</span>') && !content.includes('<span>General</span>'),
    'Expected TeacherDashboard to replace English "General" with friendly Arabic "المنصة التعليمية"'
  );

  // 2. Official verified teacher badge instead of commercial 'بريميوم'
  assert.ok(
    content.includes('<span>معلم معتمد 🇾🇪</span>'),
    'Expected TeacherDashboard to use educational verified teacher tier "معلم معتمد 🇾🇪"'
  );

  // 3. Explanatory microcopy on 4 hero action buttons
  assert.ok(
    content.includes('بث فوري مع الطلاب') &&
    content.includes('خطة مطابقة للمنهج') &&
    content.includes('بنك الأسئلة الوزاري') &&
    content.includes('صفحتك أمام الطلاب'),
    'Expected 4 action buttons to have friendly explanatory microcopy'
  );

  // 4. Friendly empty state with guided 1-click action
  assert.ok(
    content.includes('أهلاً بك يا أستاذ! لم تقم بإسناد مقررات بعد') &&
    content.includes('اختيار وإسناد مقرر دراسي الآن'),
    'Expected Courses tab to feature a warm welcoming empty state with 1-click action'
  );

  // 5. Live search input for student roster
  assert.ok(
    content.includes('placeholder="بحث باسم الطالب أو الشعبة..."'),
    'Expected Student management to include a fast, easy search filter input'
  );
});

test('React Hooks & MoE Print: TeacherDashboard obeys hook call order and integrates A4 print modals', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  // 1. React Rules of Hooks: All hooks must be called before any conditional early returns
  const loadingReturnIndex = content.indexOf('if (loading) {');
  const greetingHookIndex = content.indexOf('const greetingText = useMemo(');
  const dateHookIndex = content.indexOf('const todayFormattedArabic = useMemo(');
  const coursesHookIndex = content.indexOf('const teacherAssignedCourses = useMemo(');
  const studentsHookIndex = content.indexOf('const filteredStudents = useMemo(');

  assert.ok(
    loadingReturnIndex > 0 &&
    greetingHookIndex < loadingReturnIndex &&
    dateHookIndex < loadingReturnIndex &&
    coursesHookIndex < loadingReturnIndex &&
    studentsHookIndex < loadingReturnIndex,
    'Expected all useMemo hooks to be defined before if (loading) early return to prevent React Hook count mismatches'
  );

  // 2. MoE A4 printable preview modals & portals
  assert.ok(
    content.includes('selectedPrintQuiz') && content.includes('<PrintableQuizPaper quiz={selectedPrintQuiz} />'),
    'Expected TeacherDashboard to include printable quiz paper preview modal and portal'
  );

  assert.ok(
    content.includes('selectedPrintPlan') && content.includes('<PrintableLessonPlan plan={selectedPrintPlan} />'),
    'Expected TeacherDashboard to include printable lesson plan preview modal and portal'
  );

  // 3. Dynamic Overview: Sessions and Quizzes with friendly empty states
  assert.ok(
    content.includes('لا توجد حصص تفاعلية مجدولة اليوم') && content.includes('لا توجد اختبارات منشأة بعد'),
    'Expected Overview split panel to feature friendly empty states for sessions and quizzes'
  );
});

test('Smart Session Launcher & Clean Attributes: TeacherDashboard and SimulationViewer adhere to Yemen resilience standards', () => {
  const dashPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const dashContent = fs.readFileSync(dashPath, 'utf-8');

  // 1. Session Launcher includes course selection, activity mode, and network optimizer
  assert.ok(
    dashContent.includes('إعداد وبدء حصة تفاعلية مباشرة') &&
    dashContent.includes('newSessionCourseSlug') &&
    dashContent.includes('newSessionNetwork') &&
    dashContent.includes('توفير فائق (3G/2G)'),
    'Expected TeacherDashboard session launcher to offer course selector and Yemen 3G saver mode'
  );

  // 2. Both Immediate Launch and Schedule actions supported
  assert.ok(
    dashContent.includes('handleLaunchSession(\'live\')') &&
    dashContent.includes('handleLaunchSession(\'schedule\')'),
    'Expected Session launcher to support both direct room entry and daily schedule addition'
  );

  // 3. SimulationViewer has clean iframe allow attribute without redundant allowFullScreen
  const simPath = path.resolve(process.cwd(), 'src/components/renderers/SimulationViewer.tsx');
  const simContent = fs.readFileSync(simPath, 'utf-8');
  assert.ok(
    simContent.includes('allow="autoplay; encrypted-media; fullscreen; microphone; camera; clipboard-write"') &&
    !simContent.includes('allowFullScreen'),
    'Expected SimulationViewer to omit redundant allowFullScreen prop avoiding browser console precedence warnings'
  );

  // 4. teacherService caches session by token and hardens getQuizzes query
  const servicePath = path.resolve(process.cwd(), 'src/services/teacherService.ts');
  const serviceContent = fs.readFileSync(servicePath, 'utf-8');
  assert.ok(
    serviceContent.includes('setLocal(`session_token_${token}`, newSession)') &&
    serviceContent.includes('getLocal<ClassSession | null>(`session_token_${token}`'),
    'Expected teacherService to cache created session by share_token for offline and direct joining'
  );
  assert.ok(
    serviceContent.includes('const flatRes = await supabase') &&
    serviceContent.includes('.from(\'quizzes\')'),
    'Expected teacherService.getQuizzes to provide a fallback to flat query if relational join fails'
  );
});
