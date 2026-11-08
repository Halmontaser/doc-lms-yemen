import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  getActivityActions, 
  resolveUserResponsibility,
  getRoleResponsibilityInfo,
  buildSupervisorAmendmentPrefill
} from '../src/utils/activityResponsibilityActions';

test('Activity Actions Mapping: Pure RBAC Responsibility Resolution', () => {
  // 1. Supervisor user
  assert.equal(
    resolveUserResponsibility({ email: 'sup_phy_official@moe.lms-yemen.com' } as any, { role: 'supervisor' } as any, 'student'),
    'supervisor'
  );

  // 2. Super Admin user resolves to supervisor responsibility for curriculum auditing
  assert.equal(
    resolveUserResponsibility({ email: 'admin@moe.lms-yemen.com' } as any, { role: 'super_admin' } as any, 'admin'),
    'supervisor'
  );

  // 3. Teacher user
  assert.equal(
    resolveUserResponsibility({ email: 'teacher@school.ye' } as any, { role: 'teacher' } as any, 'teacher'),
    'teacher'
  );

  // 4. Student user
  assert.equal(
    resolveUserResponsibility({ email: 'student@school.ye' } as any, { role: 'student' } as any, 'student'),
    'student'
  );

  // 5. Guest user
  assert.equal(
    resolveUserResponsibility(null, null, 'student'),
    'student'
  );
});

test('Activity Actions Mapping: Role Responsibility Info Metadata', () => {
  const supInfo = getRoleResponsibilityInfo('supervisor');
  assert.ok(supInfo.title.includes('المشرف') || supInfo.title.includes('التوجيه'));
  assert.ok(supInfo.badge);

  const teacherInfo = getRoleResponsibilityInfo('teacher');
  assert.ok(teacherInfo.title.includes('معلم') || teacherInfo.title.includes('المعلم') || teacherInfo.title.includes('التدريس'));

  const studentInfo = getRoleResponsibilityInfo('student');
  assert.ok(studentInfo.title.includes('طالب') || studentInfo.title.includes('الطالب') || studentInfo.title.includes('التعلم'));
});

test('Activity Actions Mapping: Supervisor Activity-Specific Actions', () => {
  const dummyLesson = {
    lesson_code: 'phy12_l1',
    lesson_name: 'المفاعلة الحثية',
    subject_code: 'phy12',
    subject_name: 'الفيزياء',
    course_slug: 'phy12p1',
    start_page: 10,
    end_page: 15
  };

  // Video Activity -> yt_video_correction
  const videoActions = getActivityActions('videos', 'supervisor', dummyLesson);
  assert.ok(videoActions.length >= 2, 'Should have multiple contextual actions');
  const primaryVideoAction = videoActions.find(a => a.isPrimary);
  assert.ok(primaryVideoAction);
  assert.equal(primaryVideoAction?.amendmentPrefill?.type, 'yt_video_correction');
  assert.ok(primaryVideoAction?.label.includes('فيديو') || primaryVideoAction?.label.includes('يوتيوب'));

  // Questions / Test Activity -> question_correction
  const questionActions = getActivityActions('questions', 'supervisor', dummyLesson);
  const primaryQuestionAction = questionActions.find(a => a.isPrimary);
  assert.ok(primaryQuestionAction);
  assert.equal(primaryQuestionAction?.amendmentPrefill?.type, 'question_correction');
  assert.ok(primaryQuestionAction?.label.includes('سؤال') || primaryQuestionAction?.label.includes('أسئلة'));

  // Test / Almotahib Activity -> question_correction
  const testActions = getActivityActions('test', 'supervisor', dummyLesson);
  assert.equal(testActions.find(a => a.isPrimary)?.amendmentPrefill?.type, 'question_correction');

  // Interactive HTML Activity -> html_content_amendment
  const htmlActions = getActivityActions('html_file', 'supervisor', dummyLesson);
  const primaryHtmlAction = htmlActions.find(a => a.isPrimary);
  assert.ok(primaryHtmlAction);
  assert.equal(primaryHtmlAction?.amendmentPrefill?.type, 'html_content_amendment');
  assert.ok(primaryHtmlAction?.label.includes('تفاعلي') || primaryHtmlAction?.label.includes('HTML'));

  // Virtual Classroom Activity -> classroom_comment
  const classroomActions = getActivityActions('classrooms', 'supervisor', dummyLesson);
  assert.equal(classroomActions.find(a => a.isPrimary)?.amendmentPrefill?.type, 'classroom_comment');

  // Science Simulations Activity -> lesson_update with simulation target
  const simulationActions = getActivityActions('simulations', 'supervisor', dummyLesson);
  const primarySimAction = simulationActions.find(a => a.isPrimary);
  assert.equal(primarySimAction?.amendmentPrefill?.type, 'lesson_update');
  assert.equal(primarySimAction?.amendmentPrefill?.targetElementId, 'simulations');
});

test('Activity Actions Mapping: Teacher Contextual Actions', () => {
  const dummyLesson = {
    lesson_code: 'phy12_l1',
    lesson_name: 'المفاعلة الحثية',
    subject_code: 'phy12',
    subject_name: 'الفيزياء',
    course_slug: 'phy12p1'
  };

  const questionActions = getActivityActions('questions', 'teacher', dummyLesson);
  assert.ok(questionActions.some(a => a.id === 'exam_studio' || a.label.includes('استوديو الاختبارات')));
  assert.ok(questionActions.some(a => a.id === 'assign_homework' || a.label.includes('واجب')));

  const videoActions = getActivityActions('videos', 'teacher', dummyLesson);
  assert.ok(videoActions.some(a => a.id === 'assign_homework' || a.label.includes('واجب') || a.label.includes('إسناد')));
});

test('Activity Actions Mapping: Student Learning Actions', () => {
  const dummyLesson = {
    lesson_code: 'phy12_l1',
    lesson_name: 'المفاعلة الحثية',
    subject_code: 'phy12',
    subject_name: 'الفيزياء',
    course_slug: 'phy12p1'
  };

  const studentActions = getActivityActions('html_file', 'student', dummyLesson);
  assert.ok(studentActions.some(a => a.id === 'bookmark' || a.label.includes('المفضلة')));
  assert.ok(studentActions.some(a => a.id === 'report_issue' || a.label.includes('إبلاغ')));
  assert.ok(studentActions.some(a => a.id === 'share' || a.label.includes('مشاركة')));
});

test('Activity Actions Mapping: buildSupervisorAmendmentPrefill', () => {
  const dummyLesson = {
    lesson_code: 'phy12_l1',
    lesson_name: 'المفاعلة الحثية',
    subject_code: 'phy12',
    subject_name: 'الفيزياء',
    course_slug: 'phy12p1'
  };

  const prefill = buildSupervisorAmendmentPrefill('videos', dummyLesson);
  assert.equal(prefill.courseId, 'phy12p1');
  assert.equal(prefill.lessonId, 'phy12_l1');
  assert.equal(prefill.lessonTitle, 'المفاعلة الحثية');
  assert.equal(prefill.grade, '12');
  assert.equal(prefill.type, 'yt_video_correction');
  assert.equal(prefill.targetElementId, 'youtube_resources');
});
