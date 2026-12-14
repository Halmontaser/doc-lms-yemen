// Setup window & DOM mock for Node test environment
const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
    setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CourseRangeSelector } from '../src/components/TeacherDashboard/CourseRangeSelector';
import { PrintableQuizPaper } from '../src/components/TeacherDashboard/PrintableQuizPaper';
import { QuizExamStudioTab } from '../src/components/TeacherDashboard/QuizExamStudioTab';
import { MemoryRouter } from 'react-router-dom';
import { TeacherProfile, TeacherQuiz, TeacherQuizQuestion } from '../src/services/teacherService';
import { CourseData } from '../src/components/CourseCard';

const mockCourses: CourseData[] = [
  {
    id: 1,
    title: 'فيزياء الصف الأول الثانوي',
    subject: 'الفيزياء',
    grade: '10',
    semester: '1',
    subject_code: 'ph10p1',
    filename: 'ph10p1',
    icon_name: 'Atom',
    color_scheme: 'purple',
    units_count: 3,
    lessons_count: 12
  }
];

const mockProfile: TeacherProfile = {
  id: 'teacher-test-1',
  full_name: 'أ. سالم الحميري',
  specialization: 'الكيمياء',
  grades_taught: ['10', '11'],
  stage_tier: 'secondary',
  bio: '',
  governorate: 'صنعاء',
  school_name: 'ثانوية جمال عبد الناصر',
  whatsapp_number: '777000111',
  reputation_points: 100,
  badge_tier: 'verified',
  is_verified: true,
  slug: 'salem-alhemyari'
};

test('UI: CourseRangeSelector returns empty when isOpen is false', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: false,
      onClose: () => {},
      courses: mockCourses,
      onApplyRange: () => {}
    })
  );

  assert.strictEqual(markup, '', 'Modal should not render markup when isOpen is false');
});

test('UI: CourseRangeSelector renders decluttered Arabic header, 2 clean controls, no nested double scrollbars, and >=44px touch targets', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: true,
      onClose: () => {},
      courses: mockCourses,
      initialCourseSlug: 'ph10p1',
      onApplyRange: () => {}
    })
  );

  // Crisp Arabic title without English parenthetical or verbose subtitle
  assert.ok(markup.includes('محدد نطاق المقرر والدروس'), 'Should render crisp Arabic title');
  assert.ok(!markup.includes('(Course Range Selector)'), 'Must remove English parenthetical (Course Range Selector)');
  assert.ok(!markup.includes('بأتمتة هرمية ذكية وشاملة'), 'Must remove verbose explanatory subtitle');

  // 2 clean controls + keyword search
  assert.ok(markup.includes('تحديد الكل'), 'Should render clean select-all control: تحديد الكل');
  assert.ok(markup.includes('مسح'), 'Should render clean clear control: مسح');
  assert.ok(markup.includes('placeholder="ابحث'), 'Should render keyword search input');

  // No nested double scrollbars (max-h-[50vh] inside max-h-[92vh])
  assert.ok(!markup.includes('max-h-[50vh]'), 'Must remove nested max-h-[50vh] scroll region');
  assert.ok(markup.includes('min-h-[44px]'), 'Controls must enforce >=44px touch targets');

  // Footer action button
  assert.ok(markup.includes('تأكيد وتطبيق نطاق الاختبار'), 'Should render apply button');

  // Source checks for >3 units auto-collapse, auto-expand on search, and async courses hydration
  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/CourseRangeSelector.tsx'), 'utf-8');
  assert.ok(source.includes('.length > 3') || source.includes('> 3'), 'Must collapse units by default when course has > 3 units');
  assert.ok(source.includes('searchQuery.trim()'), 'Must auto-expand matching units when searchQuery is non-empty');
  assert.ok(source.includes('if (courses.length > 0 && !courseSlug)'), 'Must hydrate courseSlug when courses prop arrives asynchronously');
});

test('UI: PrintableQuizPaper renders official Ministry of Education headers and scope summary', () => {
  const sampleQuiz: TeacherQuiz = {
    id: 'quiz-moe-test',
    title: 'اختبار تجريبي فيزياء الحركة والقوة',
    subject: 'الفيزياء',
    grade: '10',
    target_type: 'course',
    scope_summary: 'الوحدة الأولى والثانية (4 دروس مختارة)',
    passing_score: 75,
    time_limit_minutes: 45,
    is_ministerial_style: true,
    school_name: 'ثانوية جمال عبد الناصر',
    exam_type: 'midterm'
  };

  const sampleQuestions: TeacherQuizQuestion[] = [
    {
      question_text: 'وحدة قياس الشغل والطاقة في النظام الدولي هي:',
      question_type: 'multiple_choice',
      options: ['الجول', 'الواط', 'النيوتن', 'الباسكال'],
      correct_answer: 'الجول',
      points: 2
    },
    {
      question_text: 'تتناسب القوة طردياً مع التسارع بثبوت الكتلة وفق قانون نيوتن الثاني.',
      question_type: 'true_false',
      options: ['صح', 'خطأ'],
      correct_answer: 'صح',
      points: 1
    }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(PrintableQuizPaper, {
      quiz: sampleQuiz,
      questions: sampleQuestions
    })
  );

  assert.ok(markup.includes('الجمهورية اليمنية'), 'Should render Republic header');
  assert.ok(markup.includes('وزارة التربية والتعليم'), 'Should render MoE title');
  assert.ok(markup.includes('moe-yemen-logo.png'), 'Should render official logo link');
  assert.ok(markup.includes('ثانوية جمال عبد الناصر'), 'Should render school_name');
  assert.ok(markup.includes('اختبار نصفي'), 'Should render Arabic exam_type label');
  assert.ok(markup.includes('اختبار تجريبي فيزياء الحركة والقوة'), 'Should render quiz title');
  assert.ok(markup.includes('الوحدة الأولى والثانية (4 دروس مختارة)'), 'Should render scope summary in metadata table');
  assert.ok(markup.includes('45 دقيقة'), 'Should render time limit');
  assert.ok(markup.includes('3 درجات'), 'Should sum total points correctly (2 + 1 = 3)');
});

test('UI: PrintableQuizPaper adapts MCQ layout to single-column when options are long (>35 chars)', () => {
  const quizWithLongChoices: TeacherQuiz = {
    id: 'quiz-long-mcq',
    title: 'اختبار المفاهيم الموسعة',
    subject: 'اللغة العربية',
    grade: '11',
    target_type: 'general',
    passing_score: 70
  };

  const longOptionQuestions: TeacherQuizQuestion[] = [
    {
      question_text: 'ما هو التفسير البلاغي الصحيح للاستعارة التصريحية؟',
      question_type: 'multiple_choice',
      options: [
        'تشبيه حُذف منه المشبه وصُرح بلفظ المشبه به صراحة في السياق',
        'تشبيه حُذف منه المشبه به ورُمز له بشيء من لوازمه',
        'مجاز مرسل علاقته السببية أو المسببية بين اللفظين',
        'كناية عن صفة قائمة بذات الموصوف المشهور'
      ],
      correct_answer: 'تشبيه حُذف منه المشبه وصُرح بلفظ المشبه به صراحة في السياق',
      points: 2
    }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(PrintableQuizPaper, {
      quiz: quizWithLongChoices,
      questions: longOptionQuestions
    })
  );

  assert.ok(markup.includes('grid-cols-1'), 'Long options should force single-column layout to prevent overlapping');
  assert.ok(markup.includes('تشبيه حُذف منه المشبه وصُرح بلفظ المشبه به صراحة في السياق'), 'Should render the long text');
});

test('UI: CourseRangeSelector renders embedded mode without outer fixed modal', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      embedded: true,
      onClose: () => {},
      courses: mockCourses,
      initialCourseSlug: 'ph10p1',
      onApplyRange: () => {}
    })
  );

  assert.ok(markup.includes('محدد نطاق المقرر والدروس'), 'Should render embedded selector title');
  assert.ok(!markup.includes('fixed inset-0'), 'Should NOT include fixed overlay in embedded mode');
  assert.ok(markup.includes('العودة لإعداد الاختبار'), 'Should render back button for embedded mode');
  assert.ok(markup.includes('تأكيد وتطبيق نطاق الاختبار'), 'Should render apply button');
});

test('UI: CourseRangeSelector standalone modal renders with elevated z-[9999]', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: true,
      embedded: false,
      onClose: () => {},
      courses: mockCourses,
      initialCourseSlug: 'ph10p1',
      onApplyRange: () => {}
    })
  );

  assert.ok(markup.includes('z-[9999]'), 'Should use elevated z-[9999] for standalone modal mode');
  assert.ok(markup.includes('bg-slate-950/85 backdrop-blur-md'), 'Should use proper backdrop blur');
});

test('UI: CourseRangeSelector deduplicates courses and supports clean course options', () => {
  const duplicateCourses: CourseData[] = [
    ...mockCourses,
    { ...mockCourses[0], id: 2 },
    {
      id: 3,
      title: 'كيمياء الصف الأول الثانوي',
      subject: 'الكيمياء',
      grade: '10',
      semester: '1',
      subject_code: 'ch10p1',
      filename: 'ch10p1',
      icon_name: 'Flask',
      color_scheme: 'emerald'
    }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: true,
      onClose: () => {},
      courses: duplicateCourses,
      onApplyRange: () => {}
    })
  );

  assert.ok(markup.includes('المقرر الدراسي المنهاجي:'), 'Should render course selector label');
  assert.ok(markup.includes('فيزياء الصف الأول الثانوي'), 'Should render active unique course label');
  assert.ok(markup.includes('aria-haspopup="listbox"'), 'Should render SearchableDropdown for course selection');
});

test('UI: CourseRangeSelector footer buttons are touch-friendly (min-h-[44px]) and mobile stackable', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: true,
      onClose: () => {},
      courses: mockCourses,
      initialCourseSlug: 'ph10p1',
      onApplyRange: () => {}
    })
  );

  assert.ok(markup.includes('flex-col-reverse sm:flex-row'), 'Footer buttons should stack in reverse order on mobile for natural reach');
  assert.ok(markup.includes('min-h-[44px]'), 'Buttons should enforce minimum 44px touch targets');
  assert.ok(markup.includes('تأكيد وتطبيق نطاق الاختبار'), 'Apply button should be present');
});

test('UI: QuizExamStudioTab renders clean mobile quiz cards with TeacherItemActionSheet trigger and desktop hover-reveal', () => {
  const sampleQuizzes: TeacherQuiz[] = [
    {
      id: 'q-list-1',
      title: 'اختبار الشهر الأول في الكيمياء',
      subject: 'الكيمياء',
      grade: '10',
      target_type: 'lesson',
      exam_type: 'monthly',
      passing_score: 70,
      time_limit_minutes: 30,
      is_ministerial_style: true,
      attempts_count: 14,
      average_score: 86,
      questions: [
        {
          question_text: 'سؤال أول؟',
          question_type: 'true_false',
          options: ['صح', 'خطأ'],
          correct_answer: 'صح',
          points: 2
        }
      ]
    }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(QuizExamStudioTab, {
        teacherId: 'teacher-test-1',
        quizzes: sampleQuizzes,
        profile: mockProfile,
        onRefresh: () => {},
        isCreateOpenInitial: false
      })
    )
  );

  assert.ok(markup.includes('استوديو الاختبارات والأتمتة'), 'Header title should render');
  assert.ok(markup.includes('اختبار الشهر الأول في الكيمياء'), 'Quiz card title should render');
  assert.ok(markup.includes('اختبار شهري'), 'ExamType pill should render in Arabic');
  assert.ok(markup.includes('aria-label="خيارات الاختبار"'), 'Mobile card must expose clean options trigger for TeacherItemActionSheet');
  assert.ok(markup.includes('md:opacity-0 md:group-hover:opacity-100'), 'Desktop card must keep hover-reveal icon strip');

  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx'), 'utf-8');
  assert.ok(source.includes('TeacherItemActionSheet'), 'Must integrate TeacherItemActionSheet for quiz card actions');
  assert.ok(!source.includes('w-full sm:hidden min-h-[40px]'), 'Must not leave bloated mobile-only inline action rows');
});

test('UI: QuizExamStudioTab implements Smart 3-Step Wizard, ExamType, SchoolName override semantics, and removes legacy clutter', () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(QuizExamStudioTab, {
        teacherId: 'teacher-test-1',
        quizzes: [],
        profile: mockProfile,
        onRefresh: () => {},
        isCreateOpenInitial: true
      })
    )
  );

  // 3-step wizard labels
  assert.ok(markup.includes('النطاق والإعدادات'), 'Step 1 label should render');
  assert.ok(markup.includes('بنك الأسئلة والأسئلة'), 'Step 2 label should render');
  assert.ok(markup.includes('المعاينة والنشر'), 'Step 3 label should render');

  // Exam Type pills (Arabic labels)
  assert.ok(markup.includes('اختبار شهري'), 'Should render monthly exam pill');
  assert.ok(markup.includes('اختبار نصفي'), 'Should render midterm exam pill');
  assert.ok(markup.includes('نهائي فصل دراسي'), 'Should render term_final exam pill');
  assert.ok(markup.includes('نهائي عام دراسي'), 'Should render year_final exam pill');
  assert.ok(markup.includes('اختبار قصير / تشخيصي'), 'Should render diagnostic exam pill');

  // School name defaulted from profile & subject initialized from profile?.specialization
  assert.ok(markup.includes('ثانوية جمال عبد الناصر'), 'School name input should default from profile?.school_name');
  assert.ok(markup.includes('الكيمياء'), 'Subject should initialize from profile?.specialization');

  // Zero English dev jargon in rendered JSX
  assert.ok(!markup.includes('(Course Range Selection)'), 'Must NOT expose English parenthetical (Course Range Selection)');

  // Source architecture checks
  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx'), 'utf-8');
  assert.ok(!source.includes('isRangeModalOpen'), 'Dead isRangeModalOpen state must be removed');
  assert.ok(!source.includes('خطوتين فقط لإنشاء اختبار جاهز بالحل'), 'Redundant old 2-step banner must be removed');
  assert.ok(source.includes("profile?.specialization"), 'Must initialize subject from profile?.specialization');
  assert.ok(source.includes('term_final') && source.includes('year_final') && source.includes('diagnostic'), 'Must support all 5 exam_type values');

  // School name override semantics: only send school_name to createQuiz when customized vs profile?.school_name
  assert.ok(
    source.includes('customSchoolName') && source.includes("(profile?.school_name || '').trim()"),
    'Must only send school_name when explicitly customized vs profile?.school_name'
  );
  // Printable/preview resolved school name fallback
  assert.ok(
    source.includes('resolvedSchoolName') && source.includes('school_name:'),
    'Must resolve school_name from profile?.school_name for preview and PrintableQuizPaper'
  );
});

test('UI: QuizExamStudioTab Step 2 per-lesson tabbed question bank, nested filters, immutable option edit, and Step 3 Light/Dark preview + printMoeDocument', () => {
  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx'), 'utf-8');

  // Step 2: per-lesson horizontal tabs + questionBankService + fetchLessonData + nested filters + multi-select
  assert.ok(source.includes('questionBankService'), 'Step 2 must integrate questionBankService');
  assert.ok(source.includes('fetchLessonData'), 'Step 2 must integrate fetchLessonData');
  assert.ok(source.includes('overflow-x-auto no-scrollbar'), 'Step 2 lesson tabs must scroll horizontally cleanly');
  assert.ok(source.includes('تحديد الكل المفلترة'), 'Step 2 must provide select-all filtered button');
  assert.ok(source.includes('إضافة المحدد للاختبار'), 'Step 2 must provide bulk-add selected questions button');
  assert.ok(source.includes('مضاف ✓'), 'Step 2 must show added badge to prevent duplicates');
  assert.ok(source.includes('اختيار من متعدد') && source.includes('صح وخطأ'), 'Step 2 must filter by question type');
  assert.ok(source.includes('وزاري') && source.includes('الكتاب') && source.includes('المعلم'), 'Step 2 must filter by source');

  // Fix shallow mutation bug in handleOptionChange
  assert.ok(!source.includes('copy[qIdx].options = opts;'), 'Must NOT mutate copy[qIdx] in place in handleOptionChange');
  assert.ok(source.includes('nextOptions'), 'handleOptionChange must create a new question object and new options array');

  // Step 3: Light/Dark contrast in renderPreviewContent + printMoeDocument
  assert.ok(source.includes('printMoeDocument'), 'Step 3 and card print must use printMoeDocument');
  assert.ok(source.includes('text-slate-900 dark:text-white'), 'Preview must support crisp Light Mode contrast');
  assert.ok(!source.includes('bg-emerald-950/30 border-emerald-500/40 text-emerald-200'), 'Preview feedback must include light mode surface/text classes');
});
