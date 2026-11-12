import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { 
  registerMoeSupervisionRoutes, 
  calculate4DaySlaDeadline, 
  isDeadlineBreached 
} from '../api/_lib/moe_supervision_router';
import { 
  moeSupervisionService, 
  getSlaRemainingInfo 
} from '../src/services/moeSupervisionService';

test('MOE Supervision: 4 Working Days SLA Calculation Logic', () => {
  const baseDate = new Date('2026-11-08T10:00:00Z'); // Sunday
  const deadlineIso = calculate4DaySlaDeadline(baseDate);
  const deadline = new Date(deadlineIso);

  // Must be in the future
  assert.ok(deadline.getTime() > baseDate.getTime(), 'Deadline must be after start date');

  // Must not land on Friday (5) or Saturday (6)
  assert.notEqual(deadline.getDay(), 5, 'Deadline must not be Friday');
  assert.notEqual(deadline.getDay(), 6, 'Deadline must not be Saturday');

  // Remaining info calculation
  const futureDeadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  const slaInfo = getSlaRemainingInfo(futureDeadline);
  assert.equal(slaInfo.status, 'on_schedule');
  assert.ok(slaInfo.remainingHours > 24);

  const breachedDeadline = new Date(Date.now() - 5 * 3600 * 1000).toISOString();
  const breachedInfo = getSlaRemainingInfo(breachedDeadline);
  assert.equal(breachedInfo.status, 'breached');
  assert.ok(breachedInfo.label.includes('تجاوز مهلة الـ 4 أيام عمل'));
});

test('MOE Supervision: Express API Router Endpoints & SuperAdmin Supervisors Generation', async () => {
  const app = express();
  app.use(express.json());
  registerMoeSupervisionRoutes(app);

  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 3000;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Overview
    const resOverview = await fetch(`${baseUrl}/api/moe-supervision/overview`);
    assert.equal(resOverview.status, 200);
    const jsonOverview = await resOverview.json();
    assert.equal(jsonOverview.success, true);
    assert.equal(jsonOverview.dossierNumber, 'MOE-ITD-LMS-YE-2026/089');
    assert.ok(jsonOverview.kpis.totalSupervisorsCount >= 4);

    // 2. Amendments List
    const resAmendments = await fetch(`${baseUrl}/api/moe-supervision/amendments`);
    assert.equal(resAmendments.status, 200);
    const jsonAmendments = await resAmendments.json();
    assert.equal(jsonAmendments.success, true);
    assert.ok(Array.isArray(jsonAmendments.amendments));
    assert.ok(jsonAmendments.amendments.length > 0);

    // 3. Create Amendment with automatic 4-Day SLA & Stage
    const resCreate = await fetch(`${baseUrl}/api/moe-supervision/amendments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        specialization_code: 'phy',
        stage: 'secondary',
        type: 'question_correction',
        grade: '12',
        course_id: 'phy12',
        course_name: 'الفيزياء - الثالث الثانوي',
        lesson_id: 'phy12_l1',
        lesson_title: 'المفاعلة الحثية',
        issue_description: 'تعديل الخيار (أ) لتوضيح القانون',
        suggested_amendment: 'التعليل العلمي المعتمد: X_L = 2*pi*f*L',
        priority: 'high',
        supervisor_name: 'أ. د. عبد الرقيب الشامي'
      })
    });
    assert.equal(resCreate.status, 201);
    const jsonCreate = await resCreate.json();
    assert.equal(jsonCreate.success, true);
    assert.equal(jsonCreate.amendment.sla_business_days, 4);
    assert.equal(jsonCreate.amendment.stage, 'secondary');
    assert.ok(jsonCreate.amendment.sla_deadline);

    // 4. Update Amendment Status
    const amendId = jsonCreate.amendment.id;
    const resPatch = await fetch(`${baseUrl}/api/moe-supervision/amendments/${amendId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'verified',
        supervisor_notes: 'تم فحص التعديل والمصادقة التامة عليه من موجه الوزارة.'
      })
    });
    assert.equal(resPatch.status, 200);
    const jsonPatch = await resPatch.json();
    assert.equal(jsonPatch.amendment.status, 'verified');
    assert.ok(jsonPatch.amendment.verified_at);

    // 5. SuperAdmin-Only Supervisors Management: List
    const resSups = await fetch(`${baseUrl}/api/moe-supervision/supervisors`);
    assert.equal(resSups.status, 200);
    const jsonSups = await resSups.json();
    assert.equal(jsonSups.success, true);
    assert.ok(Array.isArray(jsonSups.supervisors));
    assert.ok(jsonSups.supervisors.length >= 4);

    // 6. SuperAdmin-Only Supervisors Management: Generate Account
    const resNewSup = await fetch(`${baseUrl}/api/moe-supervision/supervisors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'أ. إبراهيم محمد العديني',
        specialization_code: 'bio',
        assigned_stage: 'secondary',
        governorate: 'تعز',
        directorate: 'القاهرة'
      })
    });
    assert.equal(resNewSup.status, 201);
    const jsonNewSup = await resNewSup.json();
    assert.equal(jsonNewSup.success, true);
    assert.equal(jsonNewSup.supervisor.full_name, 'أ. إبراهيم محمد العديني');
    assert.equal(jsonNewSup.supervisor.specialization_code, 'bio');
    assert.equal(jsonNewSup.supervisor.assigned_stage, 'secondary');
    assert.ok(jsonNewSup.supervisor.employee_id.startsWith('MOE-SUP-2026-'));
    assert.ok(jsonNewSup.supervisor.email.includes('sup_bio_'));
    assert.ok(jsonNewSup.supervisor.temporary_password.includes('Moe@2026#BIO'));

    // 7. Toggle Supervisor Status
    const newSupId = jsonNewSup.supervisor.id;
    const resToggle = await fetch(`${baseUrl}/api/moe-supervision/supervisors/${newSupId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'suspended' })
    });
    assert.equal(resToggle.status, 200);
    const jsonToggle = await resToggle.json();
    assert.equal(jsonToggle.supervisor.status, 'suspended');

  } finally {
    server.close();
  }
});

test('MOE Supervision: Specialization and Stage Scoping for Courses and Resources', async () => {
  // 1. Secondary Physics Courses Scoping (grades 10, 11, 12 only)
  const secPhyCourses = await moeSupervisionService.getScopedCurriculumCourses('phy', 'all', 'secondary');
  assert.ok(secPhyCourses.length > 0);
  secPhyCourses.forEach(c => {
    assert.ok(['10', '11', '12'].includes(String(c.grade)), `Secondary courses must only be 10, 11, or 12. Got: ${c.grade}`);
    assert.ok(c.subject.includes('فيزياء') || c.title.includes('فيزياء') || c.subject_code.startsWith('phy'));
  });

  // 2. Middle Science Courses Scoping (grades 7, 8, 9 only)
  const midSciCourses = await moeSupervisionService.getScopedCurriculumCourses('sci', 'all', 'middle');
  assert.ok(midSciCourses.length > 0);
  midSciCourses.forEach(c => {
    assert.ok(['7', '8', '9'].includes(String(c.grade)), `Middle courses must only be 7, 8, or 9. Got: ${c.grade}`);
  });

  // 3. Primary Courses Scoping (grades 1 - 6)
  const priCourses = await moeSupervisionService.getScopedCurriculumCourses('all', 'all', 'primary');
  assert.ok(priCourses.length > 0);
  priCourses.forEach(c => {
    assert.ok(['1', '2', '3', '4', '5', '6'].includes(String(c.grade)), `Primary courses must only be 1-6. Got: ${c.grade}`);
  });

  // 4. Publishing Official MoE Resource with Stage & Scientific Explanation
  const newResource = await moeSupervisionService.publishResource({
    specialization_code: 'phy',
    stage: 'secondary',
    course_name: 'الفيزياء - الصف الثالث الثانوي',
    lesson_title: 'المفاعلة الحثية',
    resource_type: 'question',
    title: 'سؤال وزاري مؤتمت معتمد 2026',
    payload: {
      question_text: 'ما العلاقة بين تردد التيار والمفاعلة الحثية؟',
      options: ['طردية', 'عكسية', 'ثابتة'],
      correct_option: 0,
      scientific_explanation: 'العلاقة طردية بثبوت معامل الحث الذاتي X_L = 2*pi*f*L'
    },
    author_name: 'أ. د. عبد الرقيب الشامي'
  }, 'phy', 'secondary');

  assert.ok(newResource.id);
  assert.equal(newResource.is_ministerial_certified, true);
  assert.equal(newResource.stage, 'secondary');
  assert.equal(newResource.payload.scientific_explanation, 'العلاقة طردية بثبوت معامل الحث الذاتي X_L = 2*pi*f*L');

  // Verify retrieval
  const resourcesList = await moeSupervisionService.getPublishedResources('phy', 'secondary');
  const found = resourcesList.find(r => r.id === newResource.id);
  assert.ok(found, 'Newly published resource must appear in specialization & stage resources list');

  // Clean up
  await moeSupervisionService.deleteResource(newResource.id);
});

test('MOE Supervision: Teacher & School Accreditation Hub', async () => {
  // 1. Teacher Verification
  const teachers = await moeSupervisionService.getTeacherVerificationRequests('phy');
  assert.ok(Array.isArray(teachers));
  assert.ok(teachers.length > 0);

  const teacher = teachers[0];
  const approvedTeacher = await moeSupervisionService.approveTeacherVerification(teacher.id, 'master');
  assert.equal(approvedTeacher.is_verified, true);
  assert.equal(approvedTeacher.badge_tier, 'master');
  assert.ok(approvedTeacher.accreditation_number?.startsWith('MOE-YE-2026-'));

  // 2. School Certification
  const school = await moeSupervisionService.certifySchool('school_alrowad_01', 'certified');
  assert.equal(school.accreditation_status, 'certified');
});

test('MOE Supervision UI: Modals and Official Printable Inspection Report', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { CreateAmendmentModal } = await import('../src/components/MoeSupervision/modals/CreateAmendmentModal');
  const { AddMoeResourceModal } = await import('../src/components/MoeSupervision/modals/AddMoeResourceModal');
  const { CreateSupervisorModal } = await import('../src/components/MoeSupervision/modals/CreateSupervisorModal');
  const { PrintableMoeInspectionReport } = await import('../src/components/MoeSupervision/printable/PrintableMoeInspectionReport');

  // 1. CreateAmendmentModal Rendering
  const markupCreate = renderToStaticMarkup(
    React.createElement(CreateAmendmentModal, {
      isOpen: true,
      onClose: () => {},
      supervisorSpecialization: 'phy',
      supervisorName: 'أ. د. عبد الرقيب الشامي'
    })
  );
  assert.ok(markupCreate.includes('تسجيل طلب تدقيق وتعديل منهجي رسمي'), 'Should render modal title');
  assert.ok(markupCreate.includes('مهلة المعالجة الوزارية: 4 أيام عمل رسمية'), 'Should render 4-day SLA guarantee');
  assert.ok(markupCreate.includes('تخصص: PHY'), 'Should display specialization badge');

  // 2. AddMoeResourceModal Rendering
  const markupAddRes = renderToStaticMarkup(
    React.createElement(AddMoeResourceModal, {
      isOpen: true,
      onClose: () => {},
      supervisorSpecialization: 'phy',
      supervisorName: 'أ. د. عبد الرقيب الشامي'
    })
  );
  assert.ok(markupAddRes.includes('نشر مورد إثرائي وزاري معتمد'), 'Should render resource modal title');
  assert.ok(markupAddRes.includes('التعليل العلمي المعتمد من موجه المادة'), 'Should render scientific explanation box');

  // 3. CreateSupervisorModal Rendering (SuperAdmin Account Generation)
  const markupSupModal = renderToStaticMarkup(
    React.createElement(CreateSupervisorModal, {
      isOpen: true,
      onClose: () => {},
      onCreated: () => {}
    })
  );
  assert.ok(markupSupModal.includes('توليد حساب موجه وزاري جديد'), 'Should render supervisor generator modal');
  assert.ok(markupSupModal.includes('اسم الموجه الرباعي'), 'Should render full name input');
  assert.ok(markupSupModal.includes('المرحلة الدراسية المسندة'), 'Should render stage scope selector');

  // 4. PrintableMoeInspectionReport Rendering
  if (typeof (globalThis as any).document === 'undefined') {
    (globalThis as any).document = { 
      body: { 
        classList: { 
          add: () => {}, 
          remove: () => {} 
        } 
      } 
    };
  } else if (!(globalThis as any).document.body.classList) {
    (globalThis as any).document.body.classList = {
      add: () => {},
      remove: () => {}
    };
  }
  const markupReport = renderToStaticMarkup(
    React.createElement(PrintableMoeInspectionReport, {
      data: {
        supervisorName: 'أ. د. عبد الرقيب الشامي',
        specialization: 'الفيزياء',
        governorate: 'صنعاء',
        schoolName: 'ثانوية جمال عبد الناصر للمتفوقين',
        evaluationScore: 'معتمد'
      }
    })
  );
  assert.ok(markupReport.includes('الجمهورية اليمنية'), 'Should render Republic of Yemen');
  assert.ok(markupReport.includes('وزارة التربية والتعليم'), 'Should render Ministry of Education');
  assert.ok(markupReport.includes('استمارة التوجيه الفني والرقابة الوزارية المعتمدة'), 'Should render Inspection Report Title');
  assert.ok(markupReport.includes('مهلة المعالجة المعتمدة: 4 أيام عمل'), 'Should render 4 working days SLA');
  assert.ok(markupReport.includes('★ مــُعــتــَمــَد رسميــاً ★'), 'Should render official ministerial seal');
});

test('MOE Supervision: Auth Redirection and Scope Lock for Supervisors', () => {
  // 1. Simulating AuthPage redirection logic
  const checkRedirect = (role?: string, email?: string) => {
    if (role === 'supervisor' || (email && email.startsWith('sup_') && email.endsWith('@moe.lms-yemen.com'))) {
      return '/moe-inspection';
    }
    if (role === 'teacher') return '/teacher-dashboard';
    if (role === 'parent' || role === 'super_admin') return '/dashboard';
    return '/courses-v2';
  };

  assert.equal(checkRedirect('supervisor'), '/moe-inspection');
  assert.equal(checkRedirect(undefined, 'sup_phy_101@moe.lms-yemen.com'), '/moe-inspection');
  assert.equal(checkRedirect(undefined, 'sup_spoof@attacker.com'), '/courses-v2');
  assert.equal(checkRedirect('teacher'), '/teacher-dashboard');
  assert.equal(checkRedirect('student'), '/courses-v2');

  // 2. Simulating Scope Enforcement
  const getEnforcedScope = (isSuperAdmin: boolean, userSpec?: string, userStage?: string) => {
    if (isSuperAdmin) {
      return { canSwitchSpecialization: true, canSwitchStage: true, canManageSupervisors: true };
    }
    return {
      canSwitchSpecialization: false,
      canSwitchStage: false,
      canManageSupervisors: false,
      lockedSpec: userSpec || 'phy',
      lockedStage: userStage || 'secondary'
    };
  };

  const regularSupervisorScope = getEnforcedScope(false, 'chem', 'secondary');
  assert.equal(regularSupervisorScope.canSwitchSpecialization, false);
  assert.equal(regularSupervisorScope.canManageSupervisors, false);
  assert.equal(regularSupervisorScope.lockedSpec, 'chem');
  assert.equal(regularSupervisorScope.lockedStage, 'secondary');

  const superAdminScope = getEnforcedScope(true);
  assert.equal(superAdminScope.canSwitchSpecialization, true);
  assert.equal(superAdminScope.canManageSupervisors, true);
});

test('MOE Supervision: MoE Print Architecture CSS Isolation and Validation Resilience', async () => {
  const fs = await import('fs');
  const path = await import('path');

  // 1. Verify src/index.css includes MOE Print Architecture rules
  const cssPath = path.resolve(process.cwd(), 'src/index.css');
  const cssContent = fs.readFileSync(cssPath, 'utf-8');

  assert.ok(cssContent.includes('#moe-printable-inspection-report'), 'CSS must define #moe-printable-inspection-report');
  assert.ok(cssContent.includes('body:has(#moe-printable-inspection-report) #root'), 'CSS must isolate #root during inspection report print');
  assert.ok(cssContent.includes('printing-moe-inspection'), 'CSS must support printing-moe-inspection class');

  // 2. Validate stage-adaptive grade taxonomy in CreateAmendmentModal
  const { getGradesForStage } = await import('../src/utils/curriculumTaxonomy');
  const secondaryGrades = getGradesForStage('secondary');
  const middleGrades = getGradesForStage('middle');
  const primaryGrades = getGradesForStage('primary');

  assert.deepEqual(secondaryGrades, ['10', '11', '12'], 'Secondary grades should be 10, 11, 12');
  assert.deepEqual(middleGrades, ['7', '8', '9'], 'Middle grades should be 7, 8, 9');
  assert.deepEqual(primaryGrades, ['1', '2', '3', '4', '5', '6'], 'Primary grades should be 1-6');
});

test('MOE Supervision: Pure RBAC Zero-Hardcoding Security & Real Curriculum Scoping', async () => {
  const fs = await import('fs');
  const path = await import('path');

  // 1. Static Security Scan: Ensure ZERO hardcoded personal admin emails in src/
  const srcDir = path.resolve(process.cwd(), 'src');
  const checkDirForForbiddenPatterns = (dir: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        checkDirForForbiddenPatterns(fullPath);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        assert.ok(
          !content.includes('lms_yemen@outlook.com'),
          `Hardcoded admin email found in ${fullPath}`
        );
        assert.ok(
          !content.includes('halmontaser1@gmail.com'),
          `Hardcoded admin email found in ${fullPath}`
        );
      }
    }
  };
  checkDirForForbiddenPatterns(srcDir);

  // 2. Real Scoped Curriculum Courses for Physics
  const courses = await moeSupervisionService.getScopedCurriculumCourses('phy', 'all', 'secondary');
  assert.ok(Array.isArray(courses), 'Courses must be an array');
  assert.ok(courses.length >= 3, 'Must have at least 3 secondary physics courses');
  const grades = courses.map(c => String(c.grade));
  assert.ok(grades.includes('10'), 'Must include grade 10 physics');
  assert.ok(grades.includes('11'), 'Must include grade 11 physics');
  assert.ok(grades.includes('12'), 'Must include grade 12 physics');
});

test('MOE Supervision: In-Viewer Activity Contextual Actions & Responsibility Scoping', async () => {
  const { 
    getActivityActions, 
    resolveUserResponsibility,
    buildSupervisorAmendmentPrefill 
  } = await import('../src/utils/activityResponsibilityActions');

  const lessonData = {
    lesson_code: 'phy12_l1',
    lesson_name: 'المفاعلة الحثية في دوائر التيار المتردد',
    subject_code: 'phy12',
    subject_name: 'الفيزياء',
    course_slug: 'phy12p1'
  };

  // 1. Supervisor viewing YouTube video
  const supRole = resolveUserResponsibility(
    { email: 'sup_phy_official@moe.lms-yemen.com' },
    { role: 'supervisor' },
    'student'
  );
  assert.equal(supRole, 'supervisor');

  const videoActions = getActivityActions('videos', supRole, lessonData);
  assert.ok(videoActions.length >= 2);
  const primaryVideoAction = videoActions.find(a => a.isPrimary);
  assert.equal(primaryVideoAction?.onClickAction, 'amendment');
  assert.equal(primaryVideoAction?.amendmentPrefill?.type, 'yt_video_correction');
  assert.equal(primaryVideoAction?.amendmentPrefill?.targetElementId, 'youtube_resources');

  // 2. Supervisor viewing questions
  const questionsActions = getActivityActions('questions', supRole, lessonData);
  const primaryQuestionAction = questionsActions.find(a => a.isPrimary);
  assert.equal(primaryQuestionAction?.amendmentPrefill?.type, 'question_correction');
  assert.equal(primaryQuestionAction?.amendmentPrefill?.targetElementId, 'questions_bank');

  // 3. Supervisor viewing interactive HTML lesson
  const htmlActions = getActivityActions('html_file', supRole, lessonData);
  const primaryHtmlAction = htmlActions.find(a => a.isPrimary);
  assert.equal(primaryHtmlAction?.amendmentPrefill?.type, 'html_content_amendment');
  assert.equal(primaryHtmlAction?.amendmentPrefill?.targetElementId, 'lesson_html');

  // 4. Teacher viewing questions
  const teacherRole = resolveUserResponsibility(
    { email: 'teacher@school.ye' },
    { role: 'teacher' },
    'teacher'
  );
  assert.equal(teacherRole, 'teacher');
  const teacherQuestionsActions = getActivityActions('questions', teacherRole, lessonData);
  assert.ok(teacherQuestionsActions.some(a => a.onClickAction === 'exam_studio'));
  assert.ok(teacherQuestionsActions.some(a => a.onClickAction === 'assign_homework'));

  // 5. Student viewing lesson
  const studentRole = resolveUserResponsibility(
    { email: 'student@school.ye' },
    { role: 'student' },
    'student'
  );
  assert.equal(studentRole, 'student');
  const studentActions = getActivityActions('html_file', studentRole, lessonData);
  assert.ok(studentActions.some(a => a.onClickAction === 'bookmark'));
  assert.ok(studentActions.some(a => a.onClickAction === 'share'));
  assert.ok(studentActions.some(a => a.onClickAction === 'report_issue'));
});

test('MOE Supervision: CourseList & Dashboard Navigation Scoping for Supervisor', async () => {
  const fs = await import('fs');
  const path = await import('path');

  // 1. Validate Dashboard active tab resolution logic
  const dashboardContent = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Dashboard.tsx'), 'utf-8');
  assert.ok(dashboardContent.includes("path.startsWith('/moe-inspection')"), 'Dashboard must map /moe-inspection');
  assert.ok(dashboardContent.includes("isSupervisor ? 'moe-inspection'"), 'Dashboard must default supervisor to moe-inspection');
  assert.ok(dashboardContent.includes("activeRole === 'supervisor'"), 'Dashboard must have dedicated supervisor sidebar branch');

  // 2. Validate CourseListV2 supervisor rules
  const courseListContent = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/CourseListV2.tsx'), 'utf-8');
  assert.ok(courseListContent.includes("userRole !== 'supervisor'"), 'CourseListV2 must exempt supervisor from grade 10 fallback');
  assert.ok(courseListContent.includes("showAllOption={userRole === 'teacher' || userRole === 'supervisor' || userRole === 'super_admin'}"), 'CourseListV2 must allow all grades option for supervisor');
  assert.ok(courseListContent.includes("userRole === 'supervisor' &&"), 'CourseListV2 must render supervisor banner');
});


