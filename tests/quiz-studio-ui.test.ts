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
import { TeacherQuiz, TeacherQuizQuestion } from '../src/services/teacherService';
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

test('UI: CourseRangeSelector renders modal with mobile responsive classes when isOpen is true', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CourseRangeSelector, {
      isOpen: true,
      onClose: () => {},
      courses: mockCourses,
      initialCourseSlug: 'ph10p1',
      onApplyRange: () => {}
    })
  );

  // Modal header and identity
  assert.ok(markup.includes('محدد نطاق المقرر والدروس'), 'Should render title');
  assert.ok(markup.includes('نطاق متعدد هرمي'), 'Should render hierarchical badge');

  // Mobile layout responsiveness checks
  assert.ok(markup.includes('p-2 sm:p-4'), 'Should use mobile padding with tablet expansion');
  assert.ok(markup.includes('grid-cols-1 sm:grid-cols-2'), 'Should stack dropdown and search vertically on mobile');
  assert.ok(markup.includes('max-h-[92vh]'), 'Should fit inside mobile viewport vertically');

  // Quick action controls
  assert.ok(markup.includes('تحديد كامل المقرر'), 'Should render select all button');
  assert.ok(markup.includes('إلغاء التحديد'), 'Should render deselect all button');
  assert.ok(markup.includes('توسيع الكل'), 'Should render expand all button');
  assert.ok(markup.includes('طي الكل'), 'Should render collapse all button');

  // Footer action button
  assert.ok(markup.includes('تأكيد وتطبيق نطاق الاختبار'), 'Should render apply button');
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
    is_ministerial_style: true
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

  // Official MoE branding
  assert.ok(markup.includes('الجمهورية اليمنية'), 'Should render Republic header');
  assert.ok(markup.includes('وزارة التربية والتعليم'), 'Should render MoE title');
  assert.ok(markup.includes('moe-yemen-logo.png'), 'Should render official logo link');

  // Metadata table checks
  assert.ok(markup.includes('اختبار تجريبي فيزياء الحركة والقوة'), 'Should render quiz title');
  assert.ok(markup.includes('الوحدة الأولى والثانية (4 دروس مختارة)'), 'Should render scope summary in metadata table');
  assert.ok(markup.includes('نطاق المنهاج:'), 'Should render scope curriculum label');
  assert.ok(markup.includes('45 دقيقة'), 'Should render time limit');
  assert.ok(markup.includes('3 درجات'), 'Should sum total points correctly (2 + 1 = 3)');

  // Questions rendering
  assert.ok(markup.includes('وحدة قياس الشغل والطاقة'), 'Should render question text');
  assert.ok(markup.includes('( أ ) صح'), 'Should render True/False choices');

  // Official signatures table
  assert.ok(markup.includes('معلم المادة'), 'Should include teacher signature slot');
  assert.ok(markup.includes('لجنة الكنترول والتصحيح'), 'Should include control committee slot');
  assert.ok(markup.includes('مدير المدرسة'), 'Should include principal slot');
  assert.ok(markup.includes('الدرجة النهائية'), 'Should include final grade slot');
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
        'تشبيه حُذف منه المشبه وصُرح بلفظ المشبه به صراحة في السياق', // > 35 chars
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

  // Verify single-column grid is activated for long options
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
    { ...mockCourses[0], id: 2 }, // Duplicate slug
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

  // Verify SearchableDropdown is rendered for course selection and displays active unique course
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

test('UI: QuizExamStudioTab renders create modal with unified multi-view support and draft preview trigger', () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(QuizExamStudioTab, {
        teacherId: 'teacher-test-1',
        quizzes: [],
        onRefresh: () => {},
        isCreateOpenInitial: true
      })
    )
  );

  assert.ok(markup.includes('استوديو الاختبارات والأتمتة'), 'Header title should render');
  assert.ok(markup.includes('اختبار جديد'), 'New quiz action button should render');
  assert.ok(markup.includes('min-h-[44px]'), 'Buttons should enforce 44px touch targets');

  // Verify portaled modal implementation in code
  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx'), 'utf-8');
  assert.ok(source.includes('مراجعة ومعاينة المسودة ({questions.length} أسئلة) 👁️'), 'Draft preview button with questions count should be defined');
  assert.ok(source.includes('نطاق الاختبار المنهاجي (Course Range Selection)'), 'Curriculum range section should be defined');
  assert.ok(source.includes('createPortal('), 'Modal must use createPortal for elevated viewport rendering');
});


