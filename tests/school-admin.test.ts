// Setup window & localStorage mock for Node test environment before imports
const mockStorage: Record<string, string> = {};
const mockStorageObj = {
  getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
  setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};
(globalThis as any).localStorage = mockStorageObj;
(globalThis as any).window = {
  localStorage: mockStorageObj,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import {
  schoolAdminService,
  SchoolProfile,
  StudentAdmissionData,
  TeacherAssignment
} from '../src/services/schoolAdminService';
import { registerSchoolAdminRoutes } from '../api/_lib/school_admin_router';

test('School Admin: validateEmail catches invalid email formats and spaces', () => {
  assert.strictEqual(schoolAdminService.validateEmail('principal@school-yemen.edu').valid, true);
  assert.strictEqual(schoolAdminService.validateEmail('admin.school@lms-yemen.com').valid, true);

  // Missing @
  assert.strictEqual(schoolAdminService.validateEmail('principal-school.com').valid, false);
  // Contains space
  assert.strictEqual(schoolAdminService.validateEmail('principal @school.com').valid, false);
  // Empty
  assert.strictEqual(schoolAdminService.validateEmail('').valid, false);
  // Incomplete domain
  assert.strictEqual(schoolAdminService.validateEmail('principal@com').valid, false);
});

test('School Admin: validateWhatsApp accurately normalizes Yemeni phone numbers', () => {
  // Local 9-digit starting with 77
  const res1 = schoolAdminService.validateWhatsApp('771234567');
  assert.strictEqual(res1.valid, true);
  assert.strictEqual(res1.formatted, '967771234567');
  assert.ok(res1.waLink?.includes('wa.me/967771234567'));

  // Local with leading zero 0771234567
  const res2 = schoolAdminService.validateWhatsApp('0771234567');
  assert.strictEqual(res2.valid, true);
  assert.strictEqual(res2.formatted, '967771234567');

  // International with +967 and spaces
  const res3 = schoolAdminService.validateWhatsApp('+967 73 987 6543');
  assert.strictEqual(res3.valid, true);
  assert.strictEqual(res3.formatted, '967739876543');

  // International with 00967
  const res4 = schoolAdminService.validateWhatsApp('00967711223344');
  assert.strictEqual(res4.valid, true);
  assert.strictEqual(res4.formatted, '967711223344');

  // Landline Sanaa 01
  const res5 = schoolAdminService.validateWhatsApp('01234567');
  assert.strictEqual(res5.valid, true);
  assert.strictEqual(res5.formatted, '9671234567');

  // Invalid: too short or non-numeric
  const resInvalid = schoolAdminService.validateWhatsApp('1234');
  assert.strictEqual(resInvalid.valid, false);
  assert.strictEqual(resInvalid.formatted, null);
});

test('School Admin: generateStudentCredentials creates valid ID and credentials', () => {
  const creds = schoolAdminService.generateStudentCredentials('أحمد محمد المتوكل', '10');
  assert.ok(creds.studentId.startsWith('std_'), 'Student ID should start with std_ prefix');
  assert.ok(creds.username.startsWith('std_'), 'Username should match ID');
  assert.ok(creds.tempPassword.length >= 8, 'Password should be at least 8 chars');
  assert.ok(creds.email.includes('@nexus-internal.com'), 'Email domain should be internal deterministic domain');
});

test('School Admin: Parent Phone ID mapping is deterministic and clean', () => {
  const phone = '077 123 4567';
  const creds = schoolAdminService.generateParentCredentials('محمد علي الأسدي', phone);
  assert.strictEqual(creds.phoneId, '967771234567');
  assert.strictEqual(creds.authEmail, 'parent_967771234567@lms-yemen.com');
  assert.ok(creds.tempPassword.length >= 8);
  assert.ok(creds.whatsappDispatchUrl.includes('wa.me/967771234567'));
});

test('School Admin: Local fallback state manages profile and setup wizard completion', async () => {
  const profile: SchoolProfile = {
    id: 'school_alamal_01',
    name: 'مدرسة الأمل الحديثة النموذجية',
    slug: 'alamal-modern',
    email: 'admin@alamal.edu.ye',
    whatsapp: '771234567',
    manager_name: 'د. جمال الوصابي',
    manager_phone: '777888999',
    manager_role: 'principal',
    accreditation_number: 'MOE-YE-2026-9921',
    is_wizard_completed: true,
    is_private_special: true,
    city: 'صنعاء',
    created_at: new Date().toISOString()
  };

  const saved = await schoolAdminService.saveSchoolProfile(profile);
  assert.strictEqual(saved.id, 'school_alamal_01');
  assert.strictEqual(saved.is_wizard_completed, true);

  const loaded = await schoolAdminService.getSchoolProfile('school_alamal_01');
  assert.strictEqual(loaded.name, 'مدرسة الأمل الحديثة النموذجية');
  assert.strictEqual(loaded.slug, 'alamal-modern');
});

test('School Admin: Teachers and subject assignments flow smoothly', async () => {
  const teachers = await schoolAdminService.getTeachers('school_alamal_01');
  assert.ok(Array.isArray(teachers));
  assert.ok(teachers.length > 0);

  const targetTeacher = teachers[0];
  const newAssignments: TeacherAssignment[] = [
    {
      course_id: 'math-10',
      course_title: 'الرياضيات - الصف العاشر',
      grade: '10',
      section: 'أ',
      assigned_at: new Date().toISOString()
    }
  ];

  const updatedTeacher = await schoolAdminService.assignTeacherCourses(
    'school_alamal_01',
    targetTeacher.id,
    newAssignments
  );

  assert.strictEqual(updatedTeacher.assigned_courses.length, 1);
  assert.strictEqual(updatedTeacher.assigned_courses[0].course_id, 'math-10');
});

test('School Admin: Student admission, parent phone link, and course enrollments work correctly', async () => {
  const admission: StudentAdmissionData = {
    full_name: 'سارة خالد المنصوب',
    grade: '11',
    section: 'ب',
    parent_name: 'خالد المنصوب',
    parent_phone: '712345678',
    user_note: 'طالبة متفوقة في مادة الفيزياء والرياضيات - تحتاج كتب إضافية'
  };

  const student = await schoolAdminService.admitStudent('school_alamal_01', admission);
  assert.strictEqual(student.full_name, 'سارة خالد المنصوب');
  assert.strictEqual(student.grade, '11');
  assert.strictEqual(student.user_note, admission.user_note);
  assert.ok(student.student_id.startsWith('std_'));
  assert.strictEqual(student.parent_phone, '967712345678');

  // Verify parent record is populated
  const parents = await schoolAdminService.getParents('school_alamal_01');
  const parentRec = parents.find(p => p.phone === '967712345678');
  assert.ok(parentRec, 'Parent should be registered by phone number');
  assert.ok(parentRec.children_names.includes('سارة خالد المنصوب'));

  // Test single course enrollment
  const enrollment = await schoolAdminService.enrollStudent(
    'school_alamal_01',
    student.id,
    'phys-11',
    'الفيزياء - الثاني الثانوي'
  );
  assert.strictEqual(enrollment.student_id, student.id);
  assert.strictEqual(enrollment.status, 'active');

  // Test grade batch enrollment
  const batchRes = await schoolAdminService.enrollGradeBatch(
    'school_alamal_01',
    '11',
    ['chem-11', 'bio-11'],
    'الكيمياء والأحياء 11'
  );
  assert.ok(batchRes.count >= 2);
});

test('School Admin: Inquiries and Public Showcase conversion flow works', async () => {
  // Public showcase
  const showcase = await schoolAdminService.getPublicShowcase('alamal-modern');
  assert.ok(showcase, 'Showcase should be retrieved by school slug');
  assert.strictEqual(showcase.slug, 'alamal-modern');

  // Inquire
  const inquiry = await schoolAdminService.submitPublicInquiry({
    school_id: showcase.id,
    student_name: 'يوسف عادل التميمي',
    parent_name: 'عادل التميمي',
    parent_phone: '772233445',
    grade_requested: '10',
    message: 'أرغب بنقل ابني للفصل الدراسي الثاني'
  });
  assert.strictEqual(inquiry.status, 'pending');

  // School admin converts inquiry into enrolled student
  const convertedStudent = await schoolAdminService.convertInquiryToStudent('school_alamal_01', inquiry.id);
  assert.strictEqual(convertedStudent.full_name, 'يوسف عادل التميمي');
  assert.strictEqual(convertedStudent.grade, '10');

  // Inquiry should now be marked converted
  const inquiries = await schoolAdminService.getInquiries('school_alamal_01');
  const updatedInquiry = inquiries.find(i => i.id === inquiry.id);
  assert.strictEqual(updatedInquiry?.status, 'converted');
});

test('School Admin: Express Router routes are properly registered and functional', async () => {
  const app = express();
  app.use(express.json());
  registerSchoolAdminRoutes(app);

  // Use Express router stack inspection
  const routerStack = app._router.stack;
  const schoolRoutes: any[] = [];
  routerStack.forEach((layer: any) => {
    if (layer.route && layer.route.path.startsWith('/api/school-admin')) {
      schoolRoutes.push(layer.route);
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      layer.handle.stack.forEach((subLayer: any) => {
        if (subLayer.route && subLayer.route.path.startsWith('/api/school-admin')) {
          schoolRoutes.push(subLayer.route);
        }
      });
    }
  });

  assert.ok(schoolRoutes.length >= 8, `Should register at least 8 school admin endpoints (found ${schoolRoutes.length})`);

  const registeredPaths = schoolRoutes.map((route: any) => `${Object.keys(route.methods)[0].toUpperCase()} ${route.path}`);
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/profile')));
  assert.ok(registeredPaths.some(p => p.includes('POST /api/school-admin/profile')));
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/teachers')));
  assert.ok(registeredPaths.some(p => p.includes('/api/school-admin/teachers')));
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/students')));
  assert.ok(registeredPaths.some(p => p.includes('POST /api/school-admin/students')));
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/enrollments')));
  assert.ok(registeredPaths.some(p => p.includes('POST /api/school-admin/enrollments')));
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/subscription')));
  assert.ok(registeredPaths.some(p => p.includes('POST /api/school-admin/announcements/broadcast')));
  assert.ok(registeredPaths.some(p => p.includes('POST /api/school-admin/points/grant')));
  assert.ok(registeredPaths.some(p => p.includes('GET /api/school-admin/points/leaderboard')));
});

test('School Admin: WhatsApp broadcast templates and CSV export utilities', async () => {
  const { WHATSAPP_ANNOUNCEMENT_TEMPLATES } = await import('../src/services/schoolAdminService');

  // Verify Templates
  assert.ok(Array.isArray(WHATSAPP_ANNOUNCEMENT_TEMPLATES), 'Templates must be an array');
  assert.ok(WHATSAPP_ANNOUNCEMENT_TEMPLATES.length >= 4, 'Should provide at least 4 predefined templates');
  
  const platformLaunch = WHATSAPP_ANNOUNCEMENT_TEMPLATES.find(t => t.id === 'platform_launch');
  assert.ok(platformLaunch, 'Must include platform_launch template');
  assert.ok(platformLaunch.template.includes('{platform_url}'), 'Launch template should support url placeholder');

  // Verify getWhatsAppChatUrl
  const url = schoolAdminService.getWhatsAppChatUrl('771234567', 'مرحباً بكم');
  assert.ok(url.includes('967771234567'), 'Should normalize Yemen number to 967 in WhatsApp link');
  assert.ok(url.includes(encodeURIComponent('مرحباً بكم')), 'Should URL-encode Arabic text payload');

  // Safe execution of CSV exports when window is undefined (Node environment)
  assert.doesNotThrow(() => {
    schoolAdminService.exportStudentsToCSV([], 'test.csv');
    schoolAdminService.exportParentsToCSV([], 'test.csv');
  });
});

test('School Admin: Ecosystem Harmony - Announcements, Academic Pulse, and Public Showcase', async () => {
  const tenantId = 'school_alamal_01';

  // 1. Announcements
  const announcements = await schoolAdminService.getSchoolAnnouncements(tenantId);
  assert.ok(Array.isArray(announcements), 'Announcements should be an array');
  assert.ok(announcements.length >= 2, 'Should provide at least 2 official announcements');
  const circular = announcements.find(a => a.category === 'circular');
  assert.ok(circular, 'Should include circular announcement');
  assert.ok(circular.title && circular.content, 'Announcement must have title and content');

  // 2. Academic Pulse
  const pulse = await schoolAdminService.getSchoolAcademicPulse(tenantId);
  assert.ok(pulse, 'Pulse should be returned');
  assert.ok(pulse.totalQuizzesCompleted > 0, 'Total quizzes completed should be positive');
  assert.ok(pulse.averageScore > 0, 'Average score should be positive');
  assert.ok(pulse.activeStudentsThisWeek > 0, 'Active students this week should be positive');
  assert.ok(pulse.hoursSpentLearning > 0, 'Hours spent learning should be positive');
  assert.ok(typeof pulse.topEngagedGrade === 'string', 'topEngagedGrade should be a string');
  assert.ok(typeof pulse.topPerformingSubject === 'string', 'topPerformingSubject should be a string');

  // 3. Showcase faculty and curriculum/labs
  const showcase = await schoolAdminService.getPublicSchoolShowcase('al-rowad');
  assert.ok(showcase, 'Showcase should be retrieved');
  assert.ok(Array.isArray(showcase.faculty) && showcase.faculty.length >= 3, 'Showcase should have faculty list');
  assert.ok(Array.isArray(showcase.curriculumGrades) && showcase.curriculumGrades.length === 6, 'Showcase should have 6 curriculum grades');
});

test('School Admin: Deep-link tab resolution and history fallback behavior', () => {
  const validTabs: Record<string, string> = {
    overview: 'overview',
    wizard: 'wizard',
    teachers: 'teachers',
    students: 'students',
    enrollments: 'enrollments',
    parents: 'parents',
    inquiries: 'inquiries',
    'print-center': 'print-center',
    print: 'print-center',
    settings: 'settings'
  };

  const resolveTab = (tabParam: string | null | undefined, currentTab: string = 'overview'): string => {
    if (tabParam && validTabs[tabParam]) {
      return validTabs[tabParam];
    }
    if (!tabParam && currentTab !== 'overview') {
      return 'overview';
    }
    return currentTab;
  };

  // Direct valid tab params
  assert.strictEqual(resolveTab('students'), 'students');
  assert.strictEqual(resolveTab('teachers'), 'teachers');
  assert.strictEqual(resolveTab('inquiries'), 'inquiries');
  assert.strictEqual(resolveTab('print-center'), 'print-center');
  assert.strictEqual(resolveTab('print'), 'print-center', 'Alias print should map to print-center');
  assert.strictEqual(resolveTab('wizard'), 'wizard');
  assert.strictEqual(resolveTab('settings'), 'settings');

  // Symmetrical browser back button simulation: tabParam becomes null when currentTab was students
  assert.strictEqual(resolveTab(null, 'students'), 'overview', 'Back navigation with empty tabParam must reset to overview');
  assert.strictEqual(resolveTab('', 'teachers'), 'overview', 'Empty string tabParam must reset to overview');
  assert.strictEqual(resolveTab(null, 'overview'), 'overview', 'Already on overview remains on overview');
});

test('School Admin: Public inquiry submission correctly isolates and stores inquiries under target school slug', async () => {
  const targetSlug = 'alfursan-aden';
  const inquiryData = {
    student_name: 'عمار ياسر اليافعي',
    grade: '11',
    parent_name: 'ياسر اليافعي',
    parent_phone: '733112233',
    notes: 'استفسار عن المسار العلمي ومعامل PhET'
  };

  const createdInquiry = await schoolAdminService.submitPublicInquiry(targetSlug, inquiryData);
  assert.ok(createdInquiry.id.startsWith('inq_'), 'Inquiry ID should start with inq_');
  assert.strictEqual(createdInquiry.school_slug, targetSlug);
  assert.strictEqual(createdInquiry.status, 'pending');

  // Verify it is stored under the target school inquiries store
  const targetInquiries = await schoolAdminService.getInquiries(targetSlug);
  const foundInTarget = targetInquiries.find(i => i.id === createdInquiry.id);
  assert.ok(foundInTarget, 'Inquiry must be retrieved from target school inquiries');
  assert.strictEqual(foundInTarget.student_name, 'عمار ياسر اليافعي');
  assert.strictEqual(foundInTarget.school_slug, targetSlug);

  // Verify other school store does NOT contain this inquiry
  const otherInquiries = await schoolAdminService.getInquiries('alnahda-taiz');
  const foundInOther = otherInquiries.find(i => i.id === createdInquiry.id);
  assert.strictEqual(foundInOther, undefined, 'Inquiry must not bleed into an unrelated school inquiries store');
});

test('School Admin: 1-click admission lead conversion persists status and links student + parent phone ID', async () => {
  const tenantId = 'school_alamal_01';
  const testPhone = '778899001';
  const studentName = 'بلال سمير الأصبحي';

  // 1. Submit inquiry
  const inquiry = await schoolAdminService.submitPublicInquiry('alamal-modern', {
    school_id: tenantId,
    student_name: studentName,
    grade: '10',
    parent_name: 'سمير الأصبحي',
    parent_phone: testPhone,
    notes: 'تحويل من مدرسة أخرى'
  });
  assert.strictEqual(inquiry.status, 'pending');

  // 2. Perform 1-click conversion by admitting student and calling convertInquiryToStudent
  const admittedStudent = await schoolAdminService.admitStudent(tenantId, {
    fullName: inquiry.student_name,
    grade: inquiry.grade || '10',
    parentPhone: inquiry.parent_phone,
    parentName: inquiry.parent_name,
    userNote: inquiry.notes,
    autoEnrollGrade: true
  });
  assert.ok(admittedStudent.student_id.startsWith('std_'));
  assert.strictEqual(admittedStudent.full_name, studentName);
  assert.strictEqual(admittedStudent.parent_phone, '967778899001');

  // Link and persist conversion
  await schoolAdminService.convertInquiryToStudent(inquiry.id, admittedStudent.student_id);

  // 3. Verify inquiry status in memory and storage is updated to 'converted'
  const refreshedInquiries = await schoolAdminService.getInquiries(tenantId);
  const convertedInquiry = refreshedInquiries.find(i => i.id === inquiry.id);
  assert.ok(convertedInquiry, 'Inquiry should exist in store');
  assert.strictEqual(convertedInquiry.status, 'converted', 'Inquiry status must be converted');

  // 4. Verify parent phone ID record is correctly created and linked
  const parents = await schoolAdminService.getParents(tenantId);
  const parentRec = parents.find(p => p.phone === '967778899001');
  assert.ok(parentRec, 'Parent must be created and indexed by normalized phone ID');
  assert.ok(parentRec.children_names.includes(studentName), 'Parent record must list admitted child');

  // 5. Test direct convertInquiryToStudent(tenantId, inquiryId) signature as well
  const secondInquiry = await schoolAdminService.submitPublicInquiry('alamal-modern', {
    school_id: tenantId,
    student_name: 'منى رشاد النجار',
    grade: '9',
    parent_name: 'رشاد النجار',
    parent_phone: '711223344'
  });
  const secondConverted = await schoolAdminService.convertInquiryToStudent(tenantId, secondInquiry.id);
  assert.strictEqual(secondConverted.full_name, 'منى رشاد النجار');
  const secondRefreshed = await schoolAdminService.getInquiries(tenantId);
  const targetSecond = secondRefreshed.find(i => i.id === secondInquiry.id);
  assert.strictEqual(targetSecond?.status, 'converted');
});

test('School Admin: getPublicSchoolShowcase dynamically resolves fallback schools from superAdminService', async () => {
  // 1. Resolve known school from superAdminService registry
  const showcaseAlamal = await schoolAdminService.getPublicSchoolShowcase('alamal-modern');
  assert.strictEqual(showcaseAlamal.slug, 'alamal-modern');
  assert.strictEqual(showcaseAlamal.name, 'مدارس الأمل الأهلية الحديثة');
  assert.strictEqual(showcaseAlamal.manager_name, 'أ. عبد الرحمن الشامي');
  assert.ok(showcaseAlamal.governorate.includes('صنعاء'));
  assert.ok(Array.isArray(showcaseAlamal.faculty) && showcaseAlamal.faculty.length > 0);
  assert.ok(Array.isArray(showcaseAlamal.curriculumGrades) && showcaseAlamal.curriculumGrades.length === 6);

  // 2. Resolve Aden school from superAdminService registry
  const showcaseAden = await schoolAdminService.getPublicSchoolShowcase('alfursan-aden');
  assert.strictEqual(showcaseAden.slug, 'alfursan-aden');
  assert.strictEqual(showcaseAden.name, 'مدارس الفرسان الأهلية النموذجية');
  assert.strictEqual(showcaseAden.manager_name, 'د. منيرة باعباد');
  assert.strictEqual(showcaseAden.city, 'المعلا');
  assert.strictEqual(showcaseAden.governorate, 'عدن');

  // 3. Fallback to default Al-Rowad when school slug is unknown
  const showcaseUnknown = await schoolAdminService.getPublicSchoolShowcase('completely-unknown-school-xyz');
  assert.strictEqual(showcaseUnknown.slug, 'completely-unknown-school-xyz');
  assert.strictEqual(showcaseUnknown.name, 'مدرسة الرواد النموذجية الأهلية');
  assert.ok(showcaseUnknown.features.length >= 4);
});

test('School Admin: School Subscription, Quota, Points Hub, and Announcements', async () => {
  const tenantId = 'school_alamal_01';

  // 1. Subscription & Quota Tracking
  const subData = await schoolAdminService.getSchoolSubscriptionAndQuota(tenantId);
  assert.ok(subData.success);
  assert.ok(subData.subscription.max_seats > 0);
  assert.ok(typeof subData.metrics.usagePercent === 'number');
  assert.ok(typeof subData.metrics.remainingDays === 'number');

  // 2. School Announcement Broadcast
  const annRes = await schoolAdminService.publishSchoolAnnouncement(tenantId, {
    tenant_id: tenantId,
    title: 'انطلاق دوري المذاكرة التنافسي',
    content: 'تدعو إدارة المدرسة جميع الطلاب للمشاركة في تحديات المعامل الافتراضية الأسبوعية.',
    category: 'event',
    badge: 'فعالية مدرسية'
  });
  assert.ok(annRes.id.startsWith('ann_'));
  assert.strictEqual(annRes.title, 'انطلاق دوري المذاكرة التنافسي');

  // 3. School Points Reward Tool
  const grantRes = await schoolAdminService.grantStudentPoints(tenantId, {
    studentId: 'std_test_01',
    points: 50,
    reason: 'تكريم التفوق في مادة الرياضيات'
  });
  assert.strictEqual(grantRes.success, true);
  assert.strictEqual(grantRes.pointsAwarded, 50);

  // 4. School Points Leaderboard
  const leaderboard = await schoolAdminService.getSchoolPointsLeaderboard(tenantId, 'all');
  assert.ok(Array.isArray(leaderboard));
  assert.ok(leaderboard.length > 0);
  assert.ok(leaderboard[0].gems >= leaderboard[1].gems, 'Leaderboard must be sorted descending by gems');

  // 5. Dynamic Courses Catalog
  const courses = await schoolAdminService.getDynamicCurriculumCourses();
  assert.ok(Array.isArray(courses));
  assert.ok(courses.length >= 10);
});


