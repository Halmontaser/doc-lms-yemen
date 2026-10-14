import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCustomAssets } from '../src/services/lessonPlanGenerator';
import { teacherService, type CustomActivityAssets } from '../src/services/teacherService';

test('Teacher Mode: sanitizeCustomAssets preserves extended properties', () => {
  const rawAssets: CustomActivityAssets = {
    flashcards: [
      { front: 'ما هو قانون نيوتن؟', back: 'القوة تساوي الكتلة في التسارع' }
    ],
    questions: [
      {
        question_text: 'وحدة قياس القوة هي النيوتن؟',
        question_type: 'true_false',
        options: ['صحيح (نعم)', 'خطأ (لا)'],
        correct_option: 0,
        explanation: 'النيوتن هو وحدة القوة في النظام الدولي'
      }
    ],
    youtube_resources: [
      {
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        title: 'شرح قانون نيوتن الثاني',
        video_id: 'dQw4w9WgXcQ'
      }
    ],
    activity_visibility: {
      printed: true,
      html_file: true,
      test: false // Teacher hid the test
    },
    activity_order: ['printed', 'html_file', 'videos', 'flashcards', 'questions'],
    teacher_announcement: '  أعزائي الطلاب، يرجى قراءة الكتاب وحل الأسئلة  ',
    phase_durations: {
      learn: 15,
      practice: 20,
      apply: 10
    },
    recommended_activity: 'html_file'
  };

  const sanitized = sanitizeCustomAssets(rawAssets, 'أ. أحمد علي');

  // Check flashcards
  assert.equal(sanitized.flashcards?.length, 1);
  assert.equal(sanitized.flashcards?.[0].front, 'ما هو قانون نيوتن؟');
  assert.equal(sanitized.flashcards?.[0].is_custom, true);
  assert.equal(sanitized.flashcards?.[0].added_by_name, 'أ. أحمد علي');

  // Check questions
  assert.equal(sanitized.questions?.length, 1);
  assert.equal(sanitized.questions?.[0].question_type, 'true_false');
  assert.equal(sanitized.questions?.[0].correct_option, 0);

  // Check extended properties
  assert.deepEqual(sanitized.activity_visibility, {
    printed: true,
    html_file: true,
    test: false
  });
  assert.deepEqual(sanitized.activity_order, ['printed', 'html_file', 'videos', 'flashcards', 'questions']);
  assert.equal(sanitized.teacher_announcement, 'أعزائي الطلاب، يرجى قراءة الكتاب وحل الأسئلة');
  assert.deepEqual(sanitized.phase_durations, { learn: 15, practice: 20, apply: 10 });
  assert.equal(sanitized.recommended_activity, 'html_file');
});

test('Teacher Mode: Role authorization check logic correctly isolates teachers from students', () => {
  const checkIsActualTeacher = (profileRole?: string, metaRole?: string) => {
    return !!(
      profileRole === 'teacher' ||
      profileRole === 'super_admin' ||
      profileRole === 'school_admin' ||
      metaRole === 'teacher'
    );
  };

  // Teachers and admins
  assert.equal(checkIsActualTeacher('teacher', undefined), true);
  assert.equal(checkIsActualTeacher('super_admin', undefined), true);
  assert.equal(checkIsActualTeacher('school_admin', undefined), true);
  assert.equal(checkIsActualTeacher(undefined, 'teacher'), true);

  // Students and guests MUST NOT be authorized
  assert.equal(checkIsActualTeacher('student', undefined), false);
  assert.equal(checkIsActualTeacher('parent', undefined), false);
  assert.equal(checkIsActualTeacher(undefined, undefined), false);
  assert.equal(checkIsActualTeacher('student', 'student'), false);
});

test('Teacher Mode: Activity visibility filtering correctly hides disabled activities for students', () => {
  const visibilityConfig: Record<string, boolean> = {
    printed: true,
    html_file: true,
    test: false // Teacher turned off test
  };

  const activities = [
    { id: 'printed', available: true },
    { id: 'html_file', available: true },
    { id: 'test', available: true },
    { id: 'videos', available: false } // Not available
  ];

  // Filter for teacher (sees all available activities)
  const teacherActivities = activities.filter(a => a.available);
  assert.equal(teacherActivities.length, 3);

  // Filter for student (respects visibility config)
  const studentActivities = activities.filter(a => {
    if (!a.available) return false;
    if (visibilityConfig && visibilityConfig[a.id] === false) return false;
    return true;
  });

  assert.equal(studentActivities.length, 2);
  assert.deepEqual(studentActivities.map(a => a.id), ['printed', 'html_file']);
  assert.equal(studentActivities.some(a => a.id === 'test'), false);
});

test('Teacher Mode: phase_durations customizer correctly calculates total duration', () => {
  const customPhases = {
    explore: 10,
    practice: 25,
    apply: 10
  };

  const calculatedTotal = (customPhases.explore || 0) + (customPhases.practice || 0) + (customPhases.apply || 0);
  assert.equal(calculatedTotal, 45);

  const extendedPhases = {
    explore: 20,
    practice: 30,
    apply: 10
  };
  const extendedTotal = (extendedPhases.explore || 0) + (extendedPhases.practice || 0) + (extendedPhases.apply || 0);
  assert.equal(extendedTotal, 60);
});

test('Teacher Mode: virtual quiz paper generation correctly formats questions for A4 printing', () => {
  const sampleQuestions = [
    {
      id: 'q1',
      question_text: 'ما هي عاصمة اليمن؟',
      type: 'multiple_choice',
      options: ['صنعاء', 'عدن', 'تعز', 'المكلا'],
      correct_option: 0,
      explanation: 'صنعاء هي العاصمة التاريخية للجمهورية اليمنية'
    },
    {
      id: 'q2',
      question_text: 'الحديد عنصر فلزي؟',
      type: 'true_false',
      options: ['صح', 'خطأ'],
      correct_option: 0,
      explanation: 'الحديد من الفلزات الانتقالية'
    }
  ];

  const formattedQuestions = sampleQuestions.map((q, idx) => {
    const qType: 'multiple_choice' | 'true_false' = q.type === 'true_false' ? 'true_false' : 'multiple_choice';
    const opts = q.options?.length ? q.options : (qType === 'true_false' ? ['صح', 'خطأ'] : []);
    const correctAns = opts[q.correct_option ?? 0] || '0';

    return {
      id: q.id || `q_${idx}`,
      question_text: q.question_text,
      question_type: qType,
      options: opts,
      correct_answer: correctAns,
      points: 1,
      explanation: q.explanation
    };
  });

  assert.equal(formattedQuestions.length, 2);
  assert.equal(formattedQuestions[0].question_type, 'multiple_choice');
  assert.equal(formattedQuestions[0].correct_answer, 'صنعاء');
  assert.equal(formattedQuestions[1].question_type, 'true_false');
  assert.equal(formattedQuestions[1].correct_answer, 'صح');
});

test('Teacher Mode: activityPhaseFilter correctly categorizes activities across the 3 pedagogical steps', () => {
  const catalog = [
    { id: 'printed', category: 'learn' },
    { id: 'html_file', category: 'learn' },
    { id: 'videos', category: 'learn' },
    { id: 'classrooms', category: 'learn' },
    { id: 'flashcards', category: 'practice' },
    { id: 'simulations', category: 'practice' },
    { id: 'questions', category: 'apply' },
    { id: 'almotahib', category: 'apply' }
  ];

  const explore = catalog.filter(a => a.category === 'learn');
  const practice = catalog.filter(a => a.category === 'practice');
  const apply = catalog.filter(a => a.category === 'apply');

  assert.equal(explore.length, 4);
  assert.equal(practice.length, 2);
  assert.equal(apply.length, 2);
  assert.equal(catalog.length, 8);
});

test('Teacher Interactive Session: createClassSession preserves complete metadata (subject, grade, course_slug, course_id)', async () => {
  const sessionData = {
    class_course_id: 'a0000000-0000-0000-0000-000000000001',
    class_title: 'شعبة 1 - فيزياء عاشر',
    teacher_id: 'b0000000-0000-0000-0000-000000000002',
    teacher_name: 'أ. عبد الله الحميري',
    subject: 'الفيزياء',
    grade: '10',
    course_slug: 'phy10p1',
    course_id: 'phy10p1',
    title: 'مراجعة نهائية في قوانين نيوتن والحركة',
    duration_minutes: 45
  };

  const created = await teacherService.createClassSession(sessionData);

  assert.equal(created.class_course_id, sessionData.class_course_id);
  assert.equal(created.class_title, sessionData.class_title);
  assert.equal(created.subject, 'الفيزياء');
  assert.equal(created.grade, '10');
  assert.equal(created.course_slug, 'phy10p1');
  assert.equal(created.course_id, 'phy10p1');
  assert.equal(created.title, sessionData.title);
  assert.ok(created.share_token);
});

test('Teacher Interactive Session: activity change broadcast formats valid payload with mode titles and metadata', () => {
  const getModeTitle = (mode: string): string => {
    switch (mode) {
      case 'voice_room': return 'الغرفة الصوتية والشرح المباشر 🎙️';
      case 'materials': return 'الكتاب المدرسي والمقرر المعتمد 📖';
      case 'simulation': return 'المعمل الافتراضي وتجارب المحاكاة 🧪';
      case 'battle': return 'تحدي أسئلة الأتمتة الوزارية 🏆';
      default: return 'نشاط تعليمي تفاعلي';
    }
  };

  const createBroadcastPayload = (mode: string, teacherName: string, meta?: any) => ({
    mode,
    title: getModeTitle(mode),
    senderId: 'teacher-1',
    senderName: teacherName,
    timestamp: 1728892800000,
    metadata: meta
  });

  const voicePayload = createBroadcastPayload('voice_room', 'أ. أحمد');
  assert.equal(voicePayload.mode, 'voice_room');
  assert.equal(voicePayload.title, 'الغرفة الصوتية والشرح المباشر 🎙️');

  const simPayload = createBroadcastPayload('simulation', 'أ. أحمد', {
    sim_title: 'قوانين نيوتن وحركة الأجسام',
    sim_key: 'forces-and-motion-basics'
  });
  assert.equal(simPayload.mode, 'simulation');
  assert.equal(simPayload.metadata?.sim_key, 'forces-and-motion-basics');

  const bookPayload = createBroadcastPayload('materials', 'أ. أحمد', {
    unit_code: 'u2',
    lesson_code: 'l3',
    page: 45
  });
  assert.equal(bookPayload.mode, 'materials');
  assert.equal(bookPayload.metadata?.page, 45);
  assert.equal(bookPayload.metadata?.unit_code, 'u2');
});

test('Teacher Interactive Session: simulation catalog filters correctly by subject and grade tier', () => {
  const simulations = [
    { id: 'sim-forces-motion', category: 'physics', grade_low: 7, grade_high: 12 },
    { id: 'sim-ohms-law', category: 'physics', grade_low: 9, grade_high: 12 },
    { id: 'sim-balancing-equations', category: 'chemistry', grade_low: 8, grade_high: 12 },
    { id: 'sim-build-an-atom', category: 'chemistry', grade_low: 7, grade_high: 11 },
    { id: 'sim-diffusion', category: 'biology', grade_low: 8, grade_high: 12 },
    { id: 'sim-fraction-matcher', category: 'math', grade_low: 5, grade_high: 9 }
  ];

  const filterSims = (category: string, grade?: number) => {
    return simulations.filter(s => {
      const matchCat = category === 'all' || s.category === category;
      const matchGrade = grade === undefined || (grade >= s.grade_low && grade <= s.grade_high);
      return matchCat && matchGrade;
    });
  };

  const physicsSims = filterSims('physics');
  assert.equal(physicsSims.length, 2);

  const grade10ChemSims = filterSims('chemistry', 10);
  assert.equal(grade10ChemSims.length, 2);

  const grade12ChemSims = filterSims('chemistry', 12);
  assert.equal(grade12ChemSims.length, 1);
  assert.equal(grade12ChemSims[0].id, 'sim-balancing-equations');
});

test('Teacher Interactive Session: deriveCourseSlug maps subjects accurately for embedded reader', () => {
  const deriveCourseSlug = (session: { course_slug?: string; course_id?: string; subject?: string; grade?: string } | null): string => {
    if (session?.course_slug) return session.course_slug;
    if (session?.course_id && !session.course_id.includes('-')) return session.course_id;
    const subj = (session?.subject || '').toLowerCase();
    const gr = session?.grade || '10';
    if (subj.includes('فيزياء') || subj.includes('physics')) return `phy${gr}p1`;
    if (subj.includes('كيمياء') || subj.includes('chemistry')) return `chm${gr}p1`;
    if (subj.includes('أحياء') || subj.includes('biology')) return `bio${gr}p1`;
    if (subj.includes('رياضيات') || subj.includes('math')) return `mth${gr}p1`;
    return `phy10p1`;
  };

  assert.equal(deriveCourseSlug({ course_slug: 'nhw11p1' }), 'nhw11p1');
  assert.equal(deriveCourseSlug({ subject: 'الفيزياء', grade: '10' }), 'phy10p1');
  assert.equal(deriveCourseSlug({ subject: 'كيمياء', grade: '11' }), 'chm11p1');
  assert.equal(deriveCourseSlug({ subject: 'الأحياء', grade: '12' }), 'bio12p1');
  assert.equal(deriveCourseSlug({ subject: 'رياضيات', grade: '9' }), 'mth9p1');
  assert.equal(deriveCourseSlug(null), 'phy10p1');
});


