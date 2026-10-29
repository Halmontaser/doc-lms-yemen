import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Teacher Ecosystem UI/UX Review & Quality Audit Suite', () => {
  const verifiedBadgePath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/VerifiedTeacherBadge.tsx');
  const teachersListPath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeachersList.tsx');
  const publicProfilePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
  const bookingModalPath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeacherBookingModal.tsx');
  const verificationModalPath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeacherVerificationModal.tsx');

  describe('1. VerifiedTeacherBadge Icon & Color System Audit', () => {
    test('VerifiedTeacherBadge uses reliable explicit SVG fill colors and NO purged CSS classes', () => {
      const content = fs.readFileSync(verifiedBadgePath, 'utf-8').replace(/\r\n/g, '\n');

      // Must have explicit hex fills
      assert.ok(content.includes("fillColor: '#10b981'"), 'Verified tier must use explicit emerald hex (#10b981)');
      assert.ok(content.includes("fillColor: '#0ea5e9'"), 'Master tier must use explicit sky hex (#0ea5e9)');
      assert.ok(content.includes("fillColor: '#f59e0b'"), 'Pioneer tier must use explicit amber hex (#f59e0b)');
      assert.ok(content.includes("fillColor: '#94a3b8'"), 'Novice tier must use explicit slate hex (#94a3b8)');

      // Must attach direct fill attribute to rosette SVG path
      assert.ok(content.includes('fill={current.fillColor}'), 'Rosette path must use fill={current.fillColor}');

      // Must attach direct white fill to inner checkmark
      assert.ok(content.includes('fill="#ffffff"'), 'Inner checkmark must have fill="#ffffff"');

      // Must NOT use missing arbitrary classes that fail to compile or default to black
      assert.ok(!content.includes('fill-emerald-400/20'), 'Must not rely on purged fill-emerald-400/20 class');
      assert.ok(!content.includes('w-4.5'), 'Must not use non-existent Tailwind class w-4.5');
    });

    test('VerifiedTeacherBadge supports standard responsive sizes with valid Tailwind utilities', () => {
      const content = fs.readFileSync(verifiedBadgePath, 'utf-8').replace(/\r\n/g, '\n');

      assert.ok(content.includes("xs: {\n      svg: 'w-4 h-4'"), 'xs size must use w-4 h-4');
      assert.ok(content.includes("sm: {\n      svg: 'w-[18px] h-[18px]'"), 'sm size must use w-[18px] h-[18px]');
      assert.ok(content.includes("md: {\n      svg: 'w-5 h-5'"), 'md size must use w-5 h-5');
      assert.ok(content.includes("lg: {\n      svg: 'w-6 h-6'"), 'lg size must use w-6 h-6');
    });
  });

  describe('2. TeacherCard Visual Hierarchy & Touch Target Audit (TeachersList.tsx)', () => {
    test('TeacherCard links the whole card to profile, displays single verified badge beside name, and uses WhatsAppIcon', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      // Whole card linked
      assert.ok(
        content.includes('navigate(teacherProfileUrl'),
        'Entire card must be clickable and navigate to teacher profile'
      );
      assert.ok(
        content.includes('cursor-pointer'),
        'Card must show cursor-pointer'
      );

      // Single verified badge beside name
      assert.ok(
        content.includes('{teacher.full_name}') && content.includes('<VerifiedTeacherBadge'),
        'Verified badge must appear beside teacher name'
      );

      // Authentic WhatsAppIcon
      assert.ok(
        content.includes('<WhatsAppIcon'),
        'WhatsApp contact button must use dedicated WhatsAppIcon'
      );
    });

    test('TeacherCard enforces minimum 44px touch targets across interactive buttons without redundant File button', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      // Follow / Unfollow button min-h-[44px]
      assert.ok(content.includes('min-h-[44px]"') && content.includes('onToggleFollow(teacher)'), 'Follow button must have min-h-[44px]');

      // Own card indicator min-h-[44px]
      assert.ok(content.includes('min-h-[44px]') && content.includes('حسابك كمعلم'), 'Own profile badge must match min-h-[44px]');

      // Redundant File button removed as card is whole link
      assert.ok(!content.includes('>الملف</span>'), 'Redundant File button must be removed');

      // WhatsApp contact button min-h-[44px]
      assert.ok(content.includes('min-h-[44px]') && content.includes('واتساب'), 'WhatsApp contact button must have min-h-[44px]');
    });

    test('TeacherCard enforces WCAG contrast and Yemen-specific WhatsApp E.164 normalization', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      // Proper dark/light mode contrast
      assert.ok(content.includes('text-slate-900 dark:text-white'), 'Card heading must have high-contrast text');
      assert.ok(content.includes('text-slate-600 dark:text-slate-300'), 'Bio text must have readable contrast');

      // Strict Yemeni phone format
      assert.ok(content.includes('/^967[71]\\d{7,8}$/'), 'WhatsApp must validate Yemeni phone numbers (967 + 7/1 + 7-8 digits)');
    });
  });

  describe('3. TeachersList Directory Navigation & Filter Studio Audit', () => {
    test('Tabs enforce 44px touch targets and distinguish All vs Following with live counts', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold") && content.includes('جميع المعلمين'), 'All tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold") && content.includes('المعلمون الذين أتابعهم'), 'Following tab must have min-h-[44px]');
      assert.ok(content.includes('followedTeacherIds.length'), 'Following tab must display real-time followed count');
    });

    test('Filter studio includes live search with X clear button and dropdowns with min-h-[44px]', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      // Inputs with min-h-[44px]
      assert.ok(content.includes('min-h-[44px] px-3.5 pr-3 pl-8 rounded-2xl bg-slate-50 dark:bg-slate-900'), 'Search input must have min-h-[44px]');
      assert.ok(content.includes("onClick={() => setSearchQuery('')}"), 'Search input must have 1-click clear button');
      assert.ok(content.includes('معتمدون فقط 🇾🇪'), 'Must include quick filter toggle for verified teachers');
    });

    test('Guest restriction modal opens on restricted actions with registration CTA', () => {
      const content = fs.readFileSync(teachersListPath, 'utf-8');

      assert.ok(content.includes('isGuestModalOpen'), 'Must manage guest modal state');
      assert.ok(content.includes('/auth?mode=signup&redirect='), 'Must prompt guest to create an account with return redirect');
    });
  });

  describe('4. PublicTeacherProfile UI & Role Restrictions Audit', () => {
    test('PublicTeacherProfile tabs satisfy 44px mobile touch target requirement', () => {
      const content = fs.readFileSync(publicProfilePath, 'utf-8');

      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('عن المعلم'), 'About tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('متجر الحصص والحجز'), 'Store tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('الاختبارات الوزارية'), 'Quizzes tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('الحصص التفاعلية'), 'Sessions tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('الموارد والملخصات'), 'Resources tab must have min-h-[44px]');
      assert.ok(content.includes("min-h-[44px] px-4 py-2 rounded-xl") && content.includes('التقييمات والآراء'), 'Reviews tab must have min-h-[44px]');
      assert.ok(!content.includes("onClick={() => setActiveTab('courses')}"), 'Courses list tab must be removed from public teacher profile');
    });

    test('PublicTeacherProfile blocks teachers and guests from illegal tutoring bookings and reviews', () => {
      const content = fs.readFileSync(publicProfilePath, 'utf-8');

      // Booking restriction
      assert.ok(
        content.includes("showToast('حجز الجلسات متاح لحسابات الطلاب فقط. حسابك مسجل كمعلم.', 'warning')"),
        'Teacher must be blocked from booking tutoring sessions with toast warning'
      );

      // Review restriction for teacher
      assert.ok(
        content.includes('حسابك مسجل كمعلم في المنصة') &&
        content.includes('كتابة تقييمات المعلمين مخصصة للطلاب وأولياء الأمور'),
        'Teacher must see informative banner explaining reviews are for students'
      );

      // Review restriction for guest
      assert.ok(
        content.includes('تقييم وشكر الأستاذ') &&
        content.includes('إنشاء حساب وتقييم المعلم 🌟'),
        'Guest must see registration CTA banner for reviews'
      );
    });

    test('PublicTeacherProfile header avatar has protected corner badge at -bottom-1 -right-1', () => {
      const content = fs.readFileSync(publicProfilePath, 'utf-8');

      assert.ok(
        content.includes('absolute -bottom-1 -right-1 z-10 bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-md'),
        'Profile avatar verified badge must have protective ring and -bottom-1 -right-1 positioning'
      );
    });
  });

  describe('5. TeacherBookingModal & VerificationModal Audit', () => {
    test('TeacherBookingModal enforces teacher block banner and disabled submit button', () => {
      const content = fs.readFileSync(bookingModalPath, 'utf-8');

      assert.ok(
        content.includes("حسابك مسجل كمعلم. حجز الجلسات التعليمية والدروس الخصوصية مخصص للطلاب وأولياء الأمور فقط."),
        'Must display amber warning banner for teachers'
      );
      assert.ok(
        content.includes("disabled={userProfile?.role === 'teacher'}"),
        'Confirm button must be disabled for teachers'
      );
      assert.ok(
        content.includes("حجز الجلسات الخصوصية متاح للطلاب المسجلين"),
        'Must display guest lock banner'
      );
    });

    test('TeacherVerificationModal presents Ministry credentials with WhatsApp sharing', () => {
      const content = fs.readFileSync(verificationModalPath, 'utf-8');

      assert.ok(content.includes('وزارة التربية والتعليم والبحث العلمي'), 'Must display official Ministry title');
      assert.ok(content.includes('wa.me'), 'Must support WhatsApp sharing');
      assert.ok(
        content.includes('absolute -bottom-1 -right-1 z-10 bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-md'),
        'Modal avatar must feature protective disc on verified rosette'
      );
    });
  });
});
