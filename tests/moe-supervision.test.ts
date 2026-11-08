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

test('MOE Supervision: Express API Router Endpoints & Health Check', async () => {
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
    assert.equal(jsonOverview.componentsCount, 9);
    assert.ok(jsonOverview.kpis.pilotSchoolsCount >= 100);

    // 2. Amendments List
    const resAmendments = await fetch(`${baseUrl}/api/moe-supervision/amendments`);
    assert.equal(resAmendments.status, 200);
    const jsonAmendments = await resAmendments.json();
    assert.equal(jsonAmendments.success, true);
    assert.ok(Array.isArray(jsonAmendments.amendments));
    assert.ok(jsonAmendments.amendments.length > 0);

    // 3. Create Amendment with automatic 4-Day SLA
    const resCreate = await fetch(`${baseUrl}/api/moe-supervision/amendments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        specialization_code: 'phy',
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

    // 5. Nine Components Health
    const resNine = await fetch(`${baseUrl}/api/moe-supervision/nine-components`);
    assert.equal(resNine.status, 200);
    const jsonNine = await resNine.json();
    assert.equal(jsonNine.components.length, 9);
    assert.ok(jsonNine.components.some((c: any) => c.name.includes('عارض المناهج')));
    assert.ok(jsonNine.components.some((c: any) => c.name.includes('معامل PhET')));
    assert.ok(jsonNine.components.some((c: any) => c.name.includes('الأتمتة الوزارية OMR')));

    // 6. 100 Pilot Schools
    const resPilot = await fetch(`${baseUrl}/api/moe-supervision/pilot-schools`);
    assert.equal(resPilot.status, 200);
    const jsonPilot = await resPilot.json();
    assert.equal(jsonPilot.totalCount, 100);
    assert.ok(jsonPilot.schools.length > 0);
  } finally {
    server.close();
  }
});

test('MOE Supervision: Specialization Scoping for Courses and Resources', async () => {
  // 1. Physics Courses Scoping
  const phyCourses = await moeSupervisionService.getScopedCurriculumCourses('phy');
  assert.ok(phyCourses.length > 0);
  phyCourses.forEach(c => {
    assert.ok(
      c.subject.includes('فيزياء') || c.title.includes('فيزياء') || c.subject_code.startsWith('phy'),
      `Course ${c.title} must match Physics specialization`
    );
  });

  // 2. Chemistry Courses Scoping
  const chemCourses = await moeSupervisionService.getScopedCurriculumCourses('chem');
  assert.ok(chemCourses.length > 0);
  chemCourses.forEach(c => {
    assert.ok(
      c.subject.includes('كيمياء') || c.title.includes('كيمياء') || c.subject_code.startsWith('chm'),
      `Course ${c.title} must match Chemistry specialization`
    );
  });

  // 3. Quran & Islamic Courses Scoping
  const qrnCourses = await moeSupervisionService.getScopedCurriculumCourses('qrn');
  assert.ok(qrnCourses.length > 0);
  qrnCourses.forEach(c => {
    assert.ok(
      c.subject.includes('قرآن') || c.title.includes('قرآن') || c.subject.includes('إسلام') || c.subject_code.startsWith('qrn') || c.subject_code.startsWith('iman'),
      `Course ${c.title} must match Quran/Islamic specialization`
    );
  });

  // 4. Publishing Official MoE Resource with Scientific Explanation
  const newResource = await moeSupervisionService.publishResource({
    specialization_code: 'phy',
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
  }, 'phy');

  assert.ok(newResource.id);
  assert.equal(newResource.is_ministerial_certified, true);
  assert.equal(newResource.payload.scientific_explanation, 'العلاقة طردية بثبوت معامل الحث الذاتي X_L = 2*pi*f*L');

  // Verify retrieval
  const resourcesList = await moeSupervisionService.getPublishedResources('phy');
  const found = resourcesList.find(r => r.id === newResource.id);
  assert.ok(found, 'Newly published resource must appear in specialization resources list');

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

  // 3. PrintableMoeInspectionReport Rendering
  if (typeof (globalThis as any).document === 'undefined') {
    (globalThis as any).document = { body: {} };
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
