import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { 
  DEFAULT_CERTIFIED_TEACHERS, 
  isTeacherMatchingCourse, 
  teacherService,
  type TeacherProfile 
} from '../src/services/teacherService';

describe('Certified Teachers Directory & Course Filtering Suite', () => {
  describe('Dataset & Teacher Profile Integrity', () => {
    test('DEFAULT_CERTIFIED_TEACHERS contains verified Yemeni teachers across key governorates and subjects', () => {
      assert.ok(Array.isArray(DEFAULT_CERTIFIED_TEACHERS), 'Expected DEFAULT_CERTIFIED_TEACHERS to be an array');
      assert.ok(DEFAULT_CERTIFIED_TEACHERS.length >= 7, 'Expected at least 7 default certified teachers');

      const governorates = new Set(DEFAULT_CERTIFIED_TEACHERS.map(t => t.governorate));
      assert.ok(governorates.has('صنعاء'), 'Should cover Sanaa');
      assert.ok(governorates.has('تعز'), 'Should cover Taiz');
      assert.ok(governorates.has('عدن'), 'Should cover Aden');
      assert.ok(governorates.has('حضرموت'), 'Should cover Hadhramout');

      for (const teacher of DEFAULT_CERTIFIED_TEACHERS) {
        assert.ok(teacher.id, 'Teacher must have an id');
        assert.ok(teacher.full_name, 'Teacher must have a full name');
        assert.ok(teacher.specialization, 'Teacher must have a specialization');
        assert.ok(Array.isArray(teacher.grades_taught) && teacher.grades_taught.length > 0, 'Teacher must have grades_taught array');
        assert.ok(teacher.whatsapp_number.startsWith('+967'), `WhatsApp number must be Yemen format (+967...): ${teacher.whatsapp_number}`);
        assert.ok(teacher.is_verified === true, 'Default certified teachers should be marked verified');
        assert.ok(teacher.slug, 'Teacher must have a slug for public showcase profile');
      }
    });

    test('Strict Yemeni WhatsApp Phone Validation logic works reliably', () => {
      const normalizeYemenPhone = (rawInput?: string): string | null => {
        const raw = (rawInput || '').replace(/[^\d]/g, '');
        if (!raw) return null;
        let phone = raw;
        if (phone.startsWith('00967')) phone = phone.slice(2);
        else if (phone.startsWith('0')) phone = `967${phone.slice(1)}`;
        else if (!phone.startsWith('967')) phone = `967${phone}`;

        if (!/^967[71]\d{7,8}$/.test(phone)) return null;
        return phone;
      };

      // Valid numbers
      assert.equal(normalizeYemenPhone('+967733445566'), '967733445566');
      assert.equal(normalizeYemenPhone('0771122334'), '967771122334');
      assert.equal(normalizeYemenPhone('711998877'), '967711998877');
      assert.equal(normalizeYemenPhone('00967735678901'), '967735678901');

      // Invalid or incomplete numbers
      assert.equal(normalizeYemenPhone(''), null);
      assert.equal(normalizeYemenPhone('12345'), null);
      assert.equal(normalizeYemenPhone('967000000'), null);
      assert.equal(normalizeYemenPhone('+14155552671'), null);
    });
  });

  describe('isTeacherMatchingCourse Heuristics & Matching', () => {
    const physicsTeacher: TeacherProfile = {
      id: 't_phy_test',
      full_name: 'أ. سامي الشرجبي',
      specialization: 'الفيزياء والمعمل الافتراضي',
      grades_taught: ['10', '11', '12'],
      assigned_course_ids: ['phy10p1', 'phy10p2'],
      bio: 'شرح فيزياء',
      governorate: 'تعز',
      school_name: 'ثانوية المتفوقين',
      whatsapp_number: '+967733445566',
      reputation_points: 400,
      badge_tier: 'pioneer',
      is_verified: true,
      slug: 'sami-test'
    };

    const englishTeacher: TeacherProfile = {
      id: 't_eng_test',
      full_name: 'أ. خديجة باوزير',
      specialization: 'اللغة الإنجليزية (منهج Crescent)',
      grades_taught: ['9', '10', '11', '12'],
      assigned_course_ids: ['eng10p1', 'eng10p2'],
      bio: 'شرح إنجليزي',
      governorate: 'حضرموت',
      school_name: 'مدارس المكلا الأهلية',
      whatsapp_number: '+967701234567',
      reputation_points: 350,
      badge_tier: 'verified',
      is_verified: true,
      slug: 'khadija-test'
    };

    test('matches when courseId is empty or "all"', () => {
      assert.equal(isTeacherMatchingCourse(physicsTeacher, ''), true);
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'all'), true);
    });

    test('matches explicitly assigned course IDs', () => {
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'phy10p1'), true);
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'phy10p2'), true);
      assert.equal(isTeacherMatchingCourse(englishTeacher, 'eng10p1'), true);
    });

    test('matches by prefix heuristics when grade matches taught grades', () => {
      // Teacher teaches grade 11, specialization has 'فيزياء', course slug is phy11p1
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'phy11p1'), true);
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'phy12p2'), true);
    });

    test('rejects when teacher specialization does not match course subject', () => {
      // Physics teacher should not match chemistry or english courses
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'chm10p1'), false);
      assert.equal(isTeacherMatchingCourse(physicsTeacher, 'eng10p1'), false);
      assert.equal(isTeacherMatchingCourse(englishTeacher, 'math10p1'), false);
    });

    test('matches using courseInfo fallback', () => {
      const matchWithInfo = isTeacherMatchingCourse(physicsTeacher, 'custom_course_id', {
        subject: 'فيزياء',
        grade: '10',
        title: 'الفيزياء للصف الأول الثانوي'
      });
      assert.equal(matchWithInfo, true);

      const rejectWithInfo = isTeacherMatchingCourse(physicsTeacher, 'custom_course_id_2', {
        subject: 'كيمياء',
        grade: '10',
        title: 'الكيمياء للصف الأول الثانوي'
      });
      assert.equal(rejectWithInfo, false);
    });
  });

  describe('teacherService.getPublicTeachersList Method', () => {
    test('fetches teachers list with fallback gracefully without throwing', async () => {
      const teachers = await teacherService.getPublicTeachersList();
      assert.ok(Array.isArray(teachers), 'Expected list of teachers to be an array');
      assert.ok(teachers.length > 0, 'Expected at least one teacher returned');
    });

    test('filters teachers by grade properly', async () => {
      const grade10Teachers = await teacherService.getPublicTeachersList({ grade: '10' });
      for (const t of grade10Teachers) {
        assert.ok(
          !t.grades_taught || t.grades_taught.length === 0 || t.grades_taught.includes('10'),
          `Teacher ${t.full_name} should teach grade 10`
        );
      }
    });

    test('filters teachers by search query', async () => {
      const result = await teacherService.getPublicTeachersList({ search: 'الشرجبي' });
      assert.ok(result.length >= 1, 'Should find teacher matching "الشرجبي"');
      assert.ok(result.some(t => t.full_name?.includes('الشرجبي')));
    });

    test('filters teachers by governorate properly', async () => {
      const taizTeachers = await teacherService.getPublicTeachersList({ governorate: 'تعز' });
      assert.ok(taizTeachers.length >= 1, 'Should find teachers in Taiz');
      for (const t of taizTeachers) {
        assert.equal(t.governorate, 'تعز', `Teacher ${t.full_name} should be in Taiz`);
      }
    });

    test('teacherService query includes assigned_course_ids', () => {
      const filePath = path.resolve(process.cwd(), 'src/services/teacherService.ts');
      const content = fs.readFileSync(filePath, 'utf-8');
      assert.ok(
        content.includes('assigned_course_ids') && content.includes("assigned_course_ids: t.assigned_course_ids || []"),
        'teacherService must query and map assigned_course_ids from Supabase'
      );
    });
  });

  describe('UI Component Integration & Clutter-Free Verification', () => {
    test('TeachersList.tsx implements dynamic Subject & Area filters with live counts and debouncing', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeachersList.tsx');
      assert.ok(fs.existsSync(filePath), 'TeachersList.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check imports & services
      assert.ok(content.includes('teacherService'), 'Must import teacherService');

      // Check dynamic Subject & Area logic
      assert.ok(content.includes('dynamicSubjects = useMemo('), 'Must compute dynamicSubjects with counts');
      assert.ok(content.includes('dynamicAreas = useMemo('), 'Must compute dynamicAreas with counts');

      // Check debounced URL sync
      assert.ok(content.includes('setTimeout(') && content.includes('clearTimeout('), 'Must debounce URL params sync');

      // Check state variables
      assert.ok(content.includes('selectedSubject'), 'Must manage selectedSubject filter');
      assert.ok(content.includes('selectedArea'), 'Must manage selectedArea filter');
      assert.ok(content.includes('searchQuery'), 'Must manage searchQuery filter');

      // Verify complete elimination of grade, stage, and course clutter
      assert.ok(!content.includes('selectedGrade'), 'Grade filter state must be removed from TeachersList');
      assert.ok(!content.includes('selectedStage'), 'Stage filter state must be removed from TeachersList');
      assert.ok(!content.includes('selectedCourse'), 'Course selector filter state must be removed from TeachersList');
      assert.ok(!content.includes('displayedBasicGrades'), 'Grade pills must be removed from TeachersList');

      // Verify no course slugs rendered in cards
      assert.ok(!content.includes('assigned_course_ids.map'), 'TeacherCard must not render course slugs or IDs');

      // Check key actions & social proof
      assert.ok(content.includes('https://wa.me/'), 'Must generate direct WhatsApp contact links');
      assert.ok(content.includes('/t/'), 'Must link to teacher showcase profile /t/:slug');
      assert.ok(content.includes('reviews_count'), 'Must display social proof review count');
    });

    test('CourseCard.tsx never displays course.subject_code slug to end users', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/CourseCard.tsx');
      assert.ok(fs.existsSync(filePath), 'CourseCard.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Assert that font-mono subject_code is not rendered in the card footer
      assert.ok(
        !content.includes('font-mono'),
        'CourseCard must not render font-mono course slug text'
      );
      assert.ok(
        !content.includes('course.subject_code}\n                </span>') &&
        !content.includes('course.subject_code}</span>'),
        'CourseCard must never display raw course.subject_code slug to end users'
      );
    });

    test('Dashboard.tsx routes and sidebar include Teachers Directory with clean top-level imports', () => {
      const filePath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check lazy import
      assert.ok(
        content.includes("lazy(() => import('../components/TeachersDirectory/TeachersList')"),
        'Dashboard must lazy-load TeachersList'
      );

      // Check clean top-level useParams import
      assert.ok(
        content.includes("import { useNavigate, useLocation, Routes, Route, Navigate, useParams } from 'react-router-dom';"),
        'Dashboard must consolidate useParams at top-level imports'
      );

      // Check activeTab handling
      assert.ok(
        content.includes("if (path.startsWith('/teachers')) return 'teachers';"),
        'Dashboard getActiveTab must handle /teachers'
      );

      // Check sidebar item
      assert.ok(
        content.includes('label="دليل المعلمين"'),
        'Dashboard sidebar must have "دليل المعلمين" link'
      );

      // Check Route
      assert.ok(
        content.includes('<Route path="/teachers" element={<TeachersList />} />'),
        'Dashboard must register /teachers route'
      );
    });

    test('CourseListV2.tsx features getTeachersUrl helper and accessible shortcut button', () => {
      const filePath = path.resolve(process.cwd(), 'src/pages/CourseListV2.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check helper
      assert.ok(
        content.includes('const getTeachersUrl ='),
        'CourseListV2 must define getTeachersUrl helper'
      );
      assert.ok(
        content.includes('/teachers?subject='),
        'CourseListV2 getTeachersUrl must route by subject'
      );

      // Check accessibility
      assert.ok(
        content.includes('aria-label="دليل المعلمين المعتمدين"'),
        'CourseListV2 must feature accessible aria-label on teachers directory button'
      );

      // Check empty state link
      assert.ok(
        content.includes('تصفح معلمي هذه المادة'),
        'CourseListV2 empty state must provide link to browse subject teachers'
      );
    });

    test('TeacherAssignedCoursesTable.tsx never displays course slug or "كود:" in public profile', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherAssignedCoursesTable.tsx');
      assert.ok(fs.existsSync(filePath), 'TeacherAssignedCoursesTable.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Assert no course slug or code label in table row
      assert.ok(!content.includes('كود:'), 'Must not display "كود:" label in course table');
      assert.ok(
        !content.includes('{course.subject_code}</span>') && !content.includes('{course.subject_code}\n'),
        'Must not display raw course.subject_code in table row'
      );

      // Assert conditional teacher tools guard
      assert.ok(content.includes('hasTeacherTools'), 'Must compute hasTeacherTools boolean');
    });

    test('PublicTeacherProfile.tsx protects teacher management tools with isOwner check', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
      assert.ok(fs.existsSync(filePath), 'PublicTeacherProfile.tsx must exist');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Assert that owner management tools and controls are guarded by isOwner
      assert.ok(content.includes('isOwner ? ('), 'PublicTeacherProfile must conditionally render management actions for owner');
      assert.ok(content.includes('setIsStoreManagerOpen(true)'), 'PublicTeacherProfile must allow owner to manage tutoring store');
      assert.ok(content.includes('setIsFilterModalOpen(true)'), 'PublicTeacherProfile must allow owner to configure stage and specialization');
      assert.ok(content.includes('handleOpenEditPromo'), 'PublicTeacherProfile must allow owner to edit promotional profile');
    });

    test('PublicTeacherProfile.tsx preserves cross-page subject context and filters quizzes & sessions without cluttered course list', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/PublicTeacherProfile.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Assert URL search params integration
      assert.ok(content.includes('useSearchParams'), 'Must use useSearchParams to read ?subject= parameter');
      assert.ok(content.includes('searchParams.get(\'subject\')'), 'Must extract subject param from URL');

      // Assert Subject Context Banner rendering
      assert.ok(content.includes('urlSubject && ('), 'Must render subject context banner when urlSubject is present');
      assert.ok(content.includes('عرض جميع المواد'), 'Must provide button to reset subject filter in profile');

      // Assert raw course list is removed from public profile
      assert.ok(!content.includes('TeacherAssignedCoursesTable'), 'Raw courses list table must be removed from public teacher profile');

      // Assert filtered quizzes and sessions
      assert.ok(content.includes('filteredQuizzes = useMemo('), 'Must compute filteredQuizzes based on urlSubject');
      assert.ok(content.includes('filteredSessions = useMemo('), 'Must compute filteredSessions based on urlSubject');
      assert.ok(content.includes('filteredQuizzes.map('), 'Must map over filteredQuizzes in quiz tab');
      assert.ok(content.includes('filteredSessions.map('), 'Must map over filteredSessions in session tab');
    });

    test('TeachersList TeacherCard forwards selected subject in profile link', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/TeachersDirectory/TeachersList.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      assert.ok(
        content.includes('selectedSubject && selectedSubject !== \'all\'') &&
        content.includes('?subject=${encodeURIComponent(selectedSubject)}'),
        'TeacherCard must forward selectedSubject to public teacher profile'
      );
    });
  });
});

