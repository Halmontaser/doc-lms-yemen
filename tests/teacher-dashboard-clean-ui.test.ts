import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Teacher Dashboard Clean UI & Fluent Architecture Audit Suite', () => {
  const helpTooltipPath = path.resolve(process.cwd(), 'src/components/ui/HelpTooltip.tsx');
  const uiIndexPath = path.resolve(process.cwd(), 'src/components/ui/index.ts');
  const dashboardPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const classCoursesPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCoursesTab.tsx');
  const lessonPlannerPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/LessonPlannerTab.tsx');
  const quizStudioPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx');
  const tutoringPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherTutoringTab.tsx');

  describe('1. HelpTooltip Design System Component Audit', () => {
    test('HelpTooltip.tsx exists in design system and implements interactive popover with keyboard & touch support', () => {
      assert.ok(fs.existsSync(helpTooltipPath), 'HelpTooltip.tsx must exist');
      const content = fs.readFileSync(helpTooltipPath, 'utf-8');

      // Accessibility & attributes
      assert.ok(content.includes('aria-haspopup="dialog"'), 'Must have aria-haspopup="dialog"');
      assert.ok(content.includes('aria-expanded={isOpen}'), 'Must track aria-expanded');
      assert.ok(content.includes('role="tooltip"'), 'Must declare role="tooltip"');
      assert.ok(content.includes("e.key === 'Escape'"), 'Must close on Escape key');

      // Touch & click outside dismissal
      assert.ok(content.includes("document.addEventListener('touchstart', handleOutsideClick)"), 'Must dismiss on mobile touch outside');
      assert.ok(content.includes("document.addEventListener('mousedown', handleOutsideClick)"), 'Must dismiss on mouse click outside');

      // High-contrast and typography tokens
      assert.ok(content.includes('bg-slate-900/95') || content.includes('bg-slate-850'), 'Must use high-contrast dark background');
    });

    test('HelpTooltip is exported from src/components/ui/index.ts', () => {
      const content = fs.readFileSync(uiIndexPath, 'utf-8');
      assert.ok(content.includes("export * from './HelpTooltip'"), 'ui/index.ts must export HelpTooltip');
    });

    test('HelpTooltip uses browser-safe timer types and WCAG >=44px touch target', () => {
      const content = fs.readFileSync(helpTooltipPath, 'utf-8');
      assert.ok(content.includes('ReturnType<typeof setTimeout>'), 'Must use ReturnType<typeof setTimeout> to avoid Node type leakage');
      assert.ok(!content.includes('NodeJS.Timeout'), 'Must NOT leak NodeJS.Timeout into client component');
      assert.ok(content.includes('min-w-[44px] min-h-[44px]'), 'Trigger button must maintain >=44px touch target for mobile a11y');
    });
  });

  describe('2. Teacher Dashboard Mobile-First & Clean Fluent UI Audit (TeacherDashboard.tsx)', () => {
    test('Stat cards are visible on mobile and use clean concise labels without popup clutter', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      // Un-hidden on mobile: grid-cols-2 lg:grid-cols-4
      assert.ok(content.includes('grid grid-cols-2 lg:grid-cols-4'), 'Stat cards must use grid-cols-2 lg:grid-cols-4 (no hidden lg:grid)');
      assert.ok(!content.includes('hidden lg:grid grid-cols-4 gap-3.5'), 'Stat cards must NOT be hidden on mobile');

      // Clean concise labels without cognitive overload
      assert.ok(!content.includes('<HelpTooltip content="إجمالي الطلاب المسجلين'), 'Students stat card must be clean without HelpTooltip');
      assert.ok(!content.includes('<HelpTooltip content="نماذج الاختبارات والتقييمات'), 'Quizzes stat card must be clean without HelpTooltip');
      assert.ok(!content.includes('<HelpTooltip content="خطط الدروس النموذجية المحضرة'), 'Plans stat card must be clean without HelpTooltip');
      assert.ok(!content.includes('<HelpTooltip content="عدد فصول المقررات والشُعب'), 'Classes stat card must be clean without HelpTooltip');

      assert.ok(content.includes('font-bold">الطلاب</p>'), 'Stat card has clean label: الطلاب');
      assert.ok(content.includes('font-bold">الاختبارات</p>'), 'Stat card has clean label: الاختبارات');
      assert.ok(content.includes('font-bold">خطط التحضير</p>'), 'Stat card has clean label: خطط التحضير');
      assert.ok(content.includes('font-bold">الفصول والشعب</p>'), 'Stat card has clean label: الفصول والشعب');
    });

    test('Incoming orders inbox is clean, un-hidden on mobile, and free of redundant subtitle text', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      assert.ok(!content.includes('hidden lg:block p-4 md:p-5 rounded-3xl bg-amber-500/10'), 'Incoming orders must NOT be hidden on mobile');
      assert.ok(content.includes('طلبات الحجز الجديدة'), 'Must use clean short title: طلبات الحجز الجديدة');
      assert.ok(!content.includes('<HelpTooltip content="طلبات حصص خصوصية جديدة'), 'Incoming orders must be clean without HelpTooltip');
      assert.ok(!content.includes('طلبات مواعيد دراسية مباشرة بانتظار موافقتك وتأكيد حجزها'), 'Incoming orders must NOT have redundant explanatory subtitle');
    });

    test('Split panels for Sessions & Quizzes are clean and free of cognitive clutter', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      assert.ok(content.includes('grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5'), 'Split panels must use grid-cols-1 lg:grid-cols-2 (no hidden lg:grid)');
      assert.ok(!content.includes('hidden lg:grid grid-cols-2 gap-5'), 'Split panels must NOT be hidden on mobile');

      // Short clean headers
      assert.ok(content.includes('الحصص المباشرة'), 'Must have short title: الحصص المباشرة');
      assert.ok(content.includes('بنك الاختبارات'), 'Must have short title: بنك الاختبارات');
      assert.ok(!content.includes('<HelpTooltip content="جدول الحصص التفاعلية الصوتية والمرئية'), 'Sessions card must NOT have HelpTooltip');
      assert.ok(!content.includes('<HelpTooltip content="نماذج الاختبارات والتقييمات الوزارية'), 'Quizzes card must NOT have HelpTooltip');
    });

    test('Cockpit hero action strip shows clear short labels on all devices with responsive grid', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      assert.ok(content.includes('grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'), 'Cockpit strip must be responsive: 2, 4, 7 cols');
      assert.ok(content.includes('<span>حصة تفاعلية</span>'), 'Must display short label: حصة تفاعلية on all screens');
      assert.ok(content.includes('<span>محاكاة ذكية</span>'), 'Must display short label: محاكاة ذكية on all screens');
      assert.ok(content.includes('<span>تحضير درس</span>'), 'Must display short label: تحضير درس on all screens');
      assert.ok(content.includes('<span>إنشاء اختبار</span>'), 'Must display short label: إنشاء اختبار on all screens');
      assert.ok(content.includes('<span>الفصول والطلاب</span>'), 'Must display short label: الفصول والطلاب on all screens');
      assert.ok(content.includes('<span>التدريس الخصوصي</span>'), 'Must display short label: التدريس الخصوصي on all screens');
      assert.ok(content.includes('<span>الملف العام</span>'), 'Must display short label: الملف العام on all screens');
    });

    test('Horizontal tab bar is removed in favor of clean vertical sidebar navigation', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');
      const dashboardPagePath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');
      const dashboardPageContent = fs.readFileSync(dashboardPagePath, 'utf-8');

      // Horizontal tab bar removed
      assert.ok(!content.includes('STICKY IN-PAGE 7-TAB CANONICAL SUB-NAVIGATION BAR'), 'Must remove horizontal in-page tab bar');
      assert.ok(!content.includes('role="tablist" aria-label="أقسام بوابة المعلم"'), 'Horizontal tablist must be removed');

      // Vertical sidebar navigation in Dashboard.tsx
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=overview')"), 'Vertical sidebar must route to overview');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=courses')"), 'Vertical sidebar must route to courses');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=classes')"), 'Vertical sidebar must route to classes');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=tutoring')"), 'Vertical sidebar must route to tutoring');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=quiz-studio')"), 'Vertical sidebar must route to quiz-studio');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=lesson-planner')"), 'Vertical sidebar must route to lesson-planner');
      assert.ok(dashboardPageContent.includes("navigate('/teacher-dashboard?tab=public-profile')"), 'Vertical sidebar must route to public-profile');
    });

    test('ClassCoursesTab is mounted under classes view and routes students seamlessly', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      assert.ok(content.includes('<ClassCoursesTab'), 'Must mount ClassCoursesTab in TeacherDashboard');
      assert.ok(content.includes("initialSubView={rawTab === 'students' ? 'students' : 'classes'}"), 'Must pass initialSubView for unified classroom routing');
    });

    test('TeacherDashboard uses dynamic class count and wired smart simulation action', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');

      assert.ok(content.includes('classCount'), 'Teacher dashboard must track dynamic classCount');
      assert.ok(content.includes('{classCount}</h3>'), 'Classes metric card must render dynamic classCount');
      assert.ok(content.includes("setNewSessionType('openmaic_interactive')"), 'Smart simulation button must preselect openmaic_interactive');
      assert.ok(content.includes('setIsSessionModalOpen(true)'), 'Smart simulation button must open session modal');
    });
  });

  describe('3. Unified Classroom Hub Clean UI Audit (ClassCoursesTab.tsx)', () => {
    test('ClassCoursesTab is clean without bulky glossary popover or explanatory paragraph', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes('الفصول والمقررات'), 'Must have short title: الفصول والمقررات');
      assert.ok(!content.includes('title="دليل الفصول والمصطلحات"'), 'Must NOT have bulky glossary popover');
      assert.ok(!content.includes('دليل مصطلحات منصة LMS اليمن:'), 'Must NOT have bulky disambiguation box in DOM');
      assert.ok(!content.includes('إدارة الفصول الدراسية، متابعة سجل الطلاب، وتنظيم الشُعب وربطها بالمقررات'), 'Must NOT have redundant explanatory paragraph');
    });

    test('ClassCoursesTab provides 3-way sub-view switcher for classes, students, and batches', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes("activeSubView === 'classes'"), 'Must support classes sub-view');
      assert.ok(content.includes("activeSubView === 'students'"), 'Must support students sub-view');
      assert.ok(content.includes("activeSubView === 'batches'"), 'Must support batches sub-view');

      // Sub-view buttons
      assert.ok(content.includes('الفصول والمقررات'), 'Switcher must have الفصول والمقررات');
      assert.ok(content.includes('سجل الطلاب'), 'Switcher must have سجل الطلاب');
      assert.ok(content.includes('الشُعب والدفع'), 'Switcher must have الشُعب والدفع');
    });

    test('Class cards declutter mobile chips via TeacherItemActionSheet while keeping desktop hover-reveal actions', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes('TeacherItemActionSheet'), 'ClassCoursesTab must integrate TeacherItemActionSheet');
      assert.ok(content.includes('aria-label="خيارات الفصل"'), 'Class card mobile trigger must provide accessible label');
      assert.ok(content.includes('min-h-[44px] min-w-[44px]'), 'Class card trigger must enforce >=44px touch target');
      assert.ok(
        content.includes('sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity'),
        'Desktop class card must reveal action bar cleanly on hover/focus'
      );
      assert.ok(content.includes('الطلاب والشُعب'), 'Action sheet / desktop bar must include الطلاب والشُعب');
      assert.ok(content.includes('حصة تفاعلية') || content.includes('بدء حصة تفاعلية'), 'Action sheet must include interactive session');
      assert.ok(content.includes('مشاركة واتساب'), 'Action sheet must include WhatsApp share');
      assert.ok(content.includes('نسخ رابط الانضمام'), 'Action sheet must include join link copy');
      assert.ok(content.includes('ملصق التسجيل QR'), 'Action sheet must include QR poster');
      assert.ok(content.includes('حذف الفصل'), 'Action sheet must include delete class');
    });

    test('ClassCoursesTab safely handles phone/grade strings and syncs subtab with URL query', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      // URL search params sync
      assert.ok(content.includes("handleSubViewChange = (view: ClassroomSubView)"), 'Must have handleSubViewChange helper');
      assert.ok(content.includes("next.set('subtab', view)"), 'Must update subtab in search params');

      // Safe phone & grade parsing
      assert.ok(content.includes('String(s.phone)'), 'Must convert student phone to String before searching');
      assert.ok(content.includes('String(s.grade)'), 'Must convert student grade to String before searching');
      assert.ok(content.includes('String(st.phone)'), 'Must convert st.phone to String before regex replace');

      // Yemeni grades coverage 1-12
      assert.ok(content.includes('الصف الأول الأساسي'), 'Batch grade selector must include primary grade 1');
      assert.ok(content.includes('الصف السادس الأساسي'), 'Batch grade selector must include primary grade 6');
      assert.ok(content.includes('الصف التاسع الأساسي'), 'Batch grade selector must include middle grade 9');
      assert.ok(content.includes('الصف الثاني عشر (الثالث الثانوي)'), 'Batch grade selector must include secondary grade 12');
    });
  });

  describe('4. Subpages Clean Fluent UI Audit (No Cognitive Overload)', () => {
    test('LessonPlannerTab is clean and uncluttered without HelpTooltip popups', () => {
      const content = fs.readFileSync(lessonPlannerPath, 'utf-8');

      assert.ok(!content.includes('<HelpTooltip'), 'LessonPlannerTab must NOT use HelpTooltip');
      assert.ok(content.includes('دفتر التحضير الإلكتروني'), 'Must use clean title: دفتر التحضير الإلكتروني');
    });

    test('QuizExamStudioTab is clean and uncluttered without HelpTooltip popups', () => {
      const content = fs.readFileSync(quizStudioPath, 'utf-8');

      assert.ok(!content.includes('<HelpTooltip'), 'QuizExamStudioTab must NOT use HelpTooltip');
      assert.ok(content.includes('استوديو الاختبارات والأتمتة'), 'Must use clean title: استوديو الاختبارات والأتمتة');
    });

    test('TeacherTutoringTab has clean KPIs without popups and clean tab labels', () => {
      const content = fs.readFileSync(tutoringPath, 'utf-8');

      assert.ok(!content.includes('<HelpTooltip content="كل طلبات الحجوزات الواردة من الطلاب." />'), 'Tutoring orders KPI must NOT have HelpTooltip');
      assert.ok(!content.includes('<HelpTooltip content="مجموع العوائد المالية ونقاط التميز'), 'Revenue KPI must NOT have HelpTooltip');
      assert.ok(content.includes('<span>الحصص الخصوصية والمواعيد</span>'), 'Header must use clean title: الحصص الخصوصية والمواعيد');
      assert.ok(content.includes('<span>طلبات الحجز</span>'), 'Must use short tab label: طلبات الحجز');
      assert.ok(content.includes('<span>باقات التدريس</span>'), 'Must use short tab label: باقات التدريس');
      assert.ok(content.includes('<span>أوقات التوفر</span>'), 'Must use short tab label: أوقات التوفر');
    });
  });

  describe('5. Mobile Bottom Navigation Bar Audit (Dashboard.tsx)', () => {
    const dashboardPagePath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');

    test('Teacher role has dedicated 5-tab mobile bottom bar (Home, Courses, Classes, Exams, Bookings)', () => {
      const content = fs.readFileSync(dashboardPagePath, 'utf-8');

      // Verify dedicated 5 tabs for teacher
      assert.ok(content.includes("activeRole === 'teacher' ? ("), 'Must provide dedicated fragment for teacher role');
      assert.ok(content.includes('label="الرئيسية"'), 'Teacher bottom nav must include الرئيسية (Home)');
      assert.ok(content.includes('label="المقررات"'), 'Teacher bottom nav must include المقررات (Courses)');
      assert.ok(content.includes('label="الفصول"'), 'Teacher bottom nav must include الفصول (Classes)');
      assert.ok(content.includes('label="الاختبارات"'), 'Teacher bottom nav must include الاختبارات (Exams)');
      assert.ok(content.includes('label="الحجوزات"'), 'Teacher bottom nav must include الحجوزات (Tutoring Bookings)');

      // Verify route navigations
      assert.ok(content.includes("navigate('/teacher-dashboard?tab=overview')"), 'Home tab routes to overview');
      assert.ok(content.includes("navigate('/teacher-dashboard?tab=courses')"), 'Courses tab routes to courses');
      assert.ok(content.includes("navigate('/teacher-dashboard?tab=classes')"), 'Classes tab routes to classes');
      assert.ok(content.includes("navigate('/teacher-dashboard?tab=quiz-studio')"), 'Exams tab routes to quiz-studio');
      assert.ok(content.includes("navigate('/teacher-dashboard?tab=tutoring')"), 'Bookings tab routes to tutoring');
    });

    test('Mobile bottom bar is theme-aware (light/dark) and enforces touch target >=50px', () => {
      const content = fs.readFileSync(dashboardPagePath, 'utf-8');

      // Light and dark background and borders
      assert.ok(content.includes('bg-white/95 dark:bg-slate-950/95'), 'Must be theme-aware with white light mode and dark slate mode');
      assert.ok(content.includes('border-slate-200/90 dark:border-slate-800'), 'Must use subtle border-slate-200 in light and border-slate-800 in dark');

      // Touch target >= 50px
      assert.ok(content.includes('min-h-[50px]'), 'BottomNavItem buttons must have min-h-[50px] touch target for ergonomics');
      assert.ok(content.includes('badge !== undefined'), 'BottomNavItem must support badge rendering');
    });
  });

  describe('6. Mobile-Only Flow Optimization (Preserving Desktop PC)', () => {
    const courseCardPath = path.resolve(process.cwd(), 'src/components/CourseCard.tsx');
    const profilePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
    const dashboardPagePath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');

    test('Mobile Hero prioritizes pending orders, real native counts, and 2x2 primary actions while keeping desktop unchanged', () => {
      const content = fs.readFileSync(dashboardPath, 'utf-8');
      assert.ok(content.includes('flex flex-col gap-4 sm:gap-6'), 'Overview uses flex flex-col for mobile priority ordering');
      assert.ok(content.includes('order-2 sm:order-3 block'), 'Pending booking requests elevate above stat cards on mobile');
      assert.ok(content.includes('order-3 sm:order-2 grid grid-cols-2 lg:grid-cols-4'), 'Stat grid shifts after urgent bookings on mobile');
      assert.ok(content.includes('teacherProfile.followers_count ?? 0'), 'Native mobile shows real zero fallback metrics');
      assert.ok(content.includes('setOpenCreateQuiz(true)'), 'Mobile + New Quiz enters real QuizExamStudioTab');
    });

    test('CourseCard keeps mobile chips lightweight with onOpenDetails and reveals desktop hover/focus actions', () => {
      const cardContent = fs.readFileSync(courseCardPath, 'utf-8');
      assert.ok(cardContent.includes('onOpenDetails?: (course: CourseData) => void'), 'CourseCard must accept optional onOpenDetails prop');
      assert.ok(cardContent.includes('aria-label="خيارات المقرر"'), 'CourseCard mobile chip must expose accessible options trigger');
      assert.ok(cardContent.includes('min-h-[44px] min-w-[44px]'), 'CourseCard mobile trigger must satisfy >=44px touch target');
      assert.ok(
        !cardContent.includes('grid grid-cols-3 sm:flex items-center gap-1.5 sm:flex-wrap'),
        'CourseCard must remove bloated multi-row inline teacher action buttons'
      );
      assert.ok(
        cardContent.includes('md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity'),
        'CourseCard desktop card must reveal secondary actions on hover/focus'
      );
    });

    test('Mobile User Menu exposes secondary teacher routes and sub-tabs compact Print A4 & bottom padding', () => {
      const pageContent = fs.readFileSync(dashboardPagePath, 'utf-8');
      assert.ok(pageContent.includes('activeRole === \'teacher\' && (') && pageContent.includes('md:hidden space-y-1'), 'Teacher secondary shortcuts appear inside mobile avatar menu only');

      const plannerContent = fs.readFileSync(lessonPlannerPath, 'utf-8');
      assert.ok(plannerContent.includes('TeacherItemActionSheet') && plannerContent.includes('handlePrint'), 'LessonPlannerTab moves secondary actions to TeacherItemActionSheet on mobile and supports A4 print');
      assert.ok(plannerContent.includes("isMobileApp() ? 'pb-6 md:pb-12' : 'pb-28 md:pb-12'"), 'LessonPlannerTab trims dead native bottom padding');

      const quizContent = fs.readFileSync(quizStudioPath, 'utf-8');
      assert.ok(quizContent.includes('TeacherItemActionSheet') && quizContent.includes('handleOpenSavedQuizPreview'), 'Quiz cards move mobile actions into TeacherItemActionSheet while preserving desktop actions');
      assert.ok(quizContent.includes('hidden sm:flex') || quizContent.includes('sm:inline'), 'Quiz cards reveal inline action strips on desktop screens');

      const profContent = fs.readFileSync(profilePath, 'utf-8');
      assert.ok(profContent.includes('grid grid-cols-2 sm:flex sm:flex-row'), 'PublicTeacherProfile uses compact 2-col CTAs on mobile');
      assert.ok(profContent.includes('hidden sm:flex bg-slate-100'), 'Terminology box stays hidden on small mobile viewports');
    });
  });

  describe('7. Friendly UX & UI Bug-Fix Verification Suite', () => {
    const profilePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');

    test('No undefined dark:bg-slate-850 tokens remain and confirmed tutoring renders one in-app room button', () => {
      const tutoringContent = fs.readFileSync(tutoringPath, 'utf-8');
      const profileContent = fs.readFileSync(profilePath, 'utf-8');

      assert.ok(!tutoringContent.includes('slate-850'), 'TeacherTutoringTab must not use undefined slate-850 token');
      assert.ok(!profileContent.includes('slate-850'), 'PublicTeacherProfile must not use undefined slate-850 token');
      assert.ok(tutoringContent.includes('navigate(meetingLink)'), 'Confirmed booking enters live session in-app via navigate(meetingLink)');
      assert.ok(!tutoringContent.includes('دخول قاعة البث المباشر'), 'Duplicate confirmed booking room link must be removed');
    });

    test('Quiz copy state tracks individual copiedQuizId and LessonPlanner modal adapts cleanly to light mode', () => {
      const quizContent = fs.readFileSync(quizStudioPath, 'utf-8');
      assert.ok(quizContent.includes('copiedQuizId === quiz.id'), 'Quiz cards must track copy checkmark per card ID');
      assert.ok(!quizContent.includes('const [copiedLink, setCopiedLink]'), 'Shared copiedLink boolean bug must be removed');

      const plannerContent = fs.readFileSync(lessonPlannerPath, 'utf-8');
      assert.ok(
        plannerContent.includes('bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'),
        'LessonPlannerTab wizard surfaces must support daylight / Light Mode cleanly'
      );
    });

    test('TeacherDashboard persists assigned courses, positions toast safely below header, and supports quick start + support WhatsApp', () => {
      const dashContent = fs.readFileSync(dashboardPath, 'utf-8');
      assert.ok(dashContent.includes('assigned_course_ids: nextIds'), 'handleAddCourse must persist assigned_course_ids');
      assert.ok(dashContent.includes('top-16 sm:top-5'), 'Toast must clear mobile header/notch');
      assert.ok(dashContent.includes('useSupportContact()'), 'TeacherDashboard must wire dynamic support WhatsApp help link');
      assert.ok(dashContent.includes('بداية سريعة ومريحة'), 'New/empty overview includes gentle guided quick-start card');

      const classContent = fs.readFileSync(classCoursesPath, 'utf-8');
      assert.ok(classContent.includes('hidden sm:flex'), 'Desktop class card action strip stays hidden on mobile viewports');
      assert.ok(classContent.includes('buildSupportWhatsappUrl(String(st.phone)'), 'Student roster links normalize Yemen country prefix');
    });
  });

  describe('8. Non-Tech Teacher Progressive Disclosure & Daylight Clarity', () => {
    const lessonActionBarPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherLessonActionBar.tsx');
    const editClassModalPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCourses/EditClassModal.tsx');

    test('TeacherDashboard uses plain 1-line captions and collapses advanced live session controls', () => {
      const dashContent = fs.readFileSync(dashboardPath, 'utf-8');
      assert.ok(dashContent.includes('بث مباشر لطلابك'), 'Hero quick action must show 1-line plain caption');
      assert.ok(dashContent.includes('شرح وتجارب تفاعلية'), 'PhET quick action must explain tool clearly');
      assert.ok(dashContent.includes('showAdvancedSession'), 'Session modal must use progressive disclosure toggle');
      assert.ok(dashContent.includes('ابدأ البث مع طلابك الآن'), 'Primary broadcast CTA must be plain and direct');
    });

    test('QuizExamStudioTab presents 3-step smart wizard and collapses grading settings', () => {
      const quizContent = fs.readFileSync(quizStudioPath, 'utf-8');
      assert.ok(quizContent.includes('١. النطاق والإعدادات') && quizContent.includes('٢. بنك الأسئلة والأسئلة'), 'Quiz studio must present crisp 3-step Wizard');
      assert.ok(quizContent.includes('بنك الأسئلة الذكي حسب الدروس المختارة'), 'Quiz studio must provide smart per-lesson Question Bank tabs');
      assert.ok(quizContent.includes('showAdvancedQuiz'), 'Secondary quiz settings must be collapsed by default');
    });

    test('ClassCoursesTab & EditClassModal remove (ClassCourse) jargon, adapt daylight surfaces, and offer 1-tap empty-roster CTAs', () => {
      const classContent = fs.readFileSync(classCoursesPath, 'utf-8');
      assert.ok(!classContent.includes('(ClassCourse)'), 'Visible modal header must not expose dev jargon (ClassCourse)');
      assert.ok(classContent.includes('showAdvancedClassOptions'), 'Create Class modal must collapse advanced date/status toggles by default');
      assert.ok(classContent.includes('أرسل رابط الفصل بالواتساب'), 'Empty class roster must show direct WhatsApp invite button');
      assert.ok(classContent.includes('أضف طلاباً من كشف أو دفعة'), 'Empty class roster must show direct roster import button');
      assert.ok(classContent.includes('max-w-xl bg-white dark:bg-slate-900'), 'Create Class modal must adapt cleanly to daylight mode');

      const editContent = fs.readFileSync(editClassModalPath, 'utf-8');
      assert.ok(editContent.includes('max-w-xl bg-white dark:bg-slate-900'), 'EditClassModal must adapt cleanly to daylight mode');
    });

    test('TeacherLessonActionBar uses plain Yemeni Arabic CTAs on a daylight-adaptive bar', () => {
      const barContent = fs.readFileSync(lessonActionBarPath, 'utf-8');
      assert.ok(barContent.includes('أدوات المعلم لهذا الدرس'), 'Lesson toolbar must have plain teacher header');
      assert.ok(barContent.includes('اشرح الدرس لطلابك'), 'Lesson toolbar must have direct broadcast CTA');
      assert.ok(barContent.includes('تحضير وتعديل'), 'Lesson toolbar must have direct prep edit CTA');
    });
  });

  describe('9. TeacherItemActionSheet & Clean Mobile Course/Overview Cards Audit', () => {
    const sheetPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherItemActionSheet.tsx');
    const assignedTablePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherAssignedCoursesTable.tsx');
    const assignedTabPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/AssignedCoursesTab.tsx');

    test('TeacherItemActionSheet implements RTL portal bottom-sheet + desktop modal with >=44px targets and Light/Dark polish', () => {
      assert.ok(fs.existsSync(sheetPath), 'TeacherItemActionSheet.tsx must exist');
      const content = fs.readFileSync(sheetPath, 'utf-8');

      assert.ok(content.includes('dir="rtl"'), 'Sheet must enforce Arabic RTL');
      assert.ok(content.includes('createPortal'), 'Sheet must portal to document.body');
      assert.ok(content.includes('z-[10000]'), 'Sheet must use z-[10000]');
      assert.ok(content.includes('rounded-t-3xl'), 'Sheet must use rounded-t-3xl bottom sheet on mobile');
      assert.ok(content.includes('pb-safe'), 'Sheet must include pb-safe padding on mobile');
      assert.ok(content.includes('sm:rounded-3xl') && content.includes('sm:max-w-md'), 'Sheet must adapt to centered modal on desktop');
      assert.ok(content.includes('bg-white text-slate-900 border-slate-200') || (content.includes('bg-white') && content.includes('dark:bg-slate-900')), 'Sheet must support Light and Dark modes');
      assert.ok(content.includes('min-h-[44px]'), 'Sheet action buttons must maintain >=44px touch targets');
      assert.ok(content.includes("key === 'Escape'"), 'Sheet must close on Escape key');
    });

    test('TeacherAssignedCoursesTable & AssignedCoursesTab declutter mobile cards and wire TeacherItemActionSheet', () => {
      const tableContent = fs.readFileSync(assignedTablePath, 'utf-8');
      const tabContent = fs.readFileSync(assignedTabPath, 'utf-8');

      assert.ok(tableContent.includes('onOpenDetails?: (course: CourseData) => void'), 'Table must support onOpenDetails prop');
      assert.ok(tableContent.includes('TeacherItemActionSheet'), 'Table must integrate TeacherItemActionSheet fallback');
      assert.ok(tableContent.includes('aria-label="خيارات المقرر"'), 'Mobile course row must expose options trigger');
      assert.ok(!tableContent.includes('grid grid-cols-4 gap-2'), 'Mobile course row must NOT embed 4 inline buttons');
      assert.ok(
        tableContent.includes('md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity'),
        'Desktop table must reveal secondary actions cleanly on hover/focus'
      );

      assert.ok(tabContent.includes('TeacherItemActionSheet'), 'AssignedCoursesTab must wire TeacherItemActionSheet');
      assert.ok(tabContent.includes('onOpenDetails='), 'AssignedCoursesTab must pass onOpenDetails to table and CourseCard');
    });

    test('TeacherDashboard wires TeacherItemActionSheet for CourseCard and cleans mobile Overview cards', () => {
      const dashContent = fs.readFileSync(dashboardPath, 'utf-8');
      assert.ok(dashContent.includes('TeacherItemActionSheet'), 'TeacherDashboard must integrate TeacherItemActionSheet');
      assert.ok(dashContent.includes('onOpenDetails={(course) =>'), 'TeacherDashboard Courses tab must pass onOpenDetails to CourseCard');
      assert.ok(dashContent.includes('aria-label="خيارات الاختبار"'), 'Mobile Overview quiz card must use compact action sheet trigger');
      assert.ok(dashContent.includes('aria-label="خيارات طلب الحجز"'), 'Mobile Overview booking card must use compact action sheet trigger');
    });
  });
});
