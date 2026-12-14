// Rendered check for the implemented teacher-role lesson view.
//
// There is no browser in this environment, so this renders the real component
// tree to static markup with react-dom/server and asserts the implemented
// structure — the sticky teaching cockpit, the spotlight launch strip, the tab
// navigation and the activity grid — is actually present in the output.

const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (k: string) => (mockStorage[k] !== undefined ? mockStorage[k] : null),
    setItem: (k: string, v: string) => { mockStorage[k] = String(v); },
    removeItem: (k: string) => { delete mockStorage[k]; },
    clear: () => { Object.keys(mockStorage).forEach((k) => delete mockStorage[k]); }
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
};

import test from 'node:test';
import assert from 'node:assert';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { TeacherLessonStudio } from '../src/components/TeacherDashboard/TeacherLessonStudio';
import { generatePlanFromLessonActivity, generateSmartLessonPlanWithAI } from '../src/services/lessonPlanGenerator';
import type { LessonPlan } from '../src/services/teacherService';

const plan: LessonPlan = {
  id: 'plan-1',
  teacher_id: 'teacher-1',
  title: 'قوانين نيوتن للحركة',
  grade: '10',
  subject: 'الفيزياء',
  term: '1',
  duration_minutes: 45,
  learning_objectives: ['أن يشرح الطالب قوانين نيوتن الثلاثة', 'أن يطبق الطالب القانون الثاني'],
  teaching_strategies: ['التعلم النشط'],
  teaching_aids: ['السبورة الذكية'],
  lesson_flow: { intro: 'مقدمة', activities: 'أنشطة', summary: 'ملخص' },
  evaluation: 'تقويم',
  homework: 'واجب',
  is_public: true
};

const data = {
  id: 'lesson-1',
  lesson_code: 'PHY-10-03',
  lesson_name: 'قوانين نيوتن للحركة وتطبيقاتها',
  subject_name: 'الفيزياء',
  start_page: 15,
  end_page: 22,
  has_printed: true,
  has_html: true,
  has_videos: true,
  has_classrooms: false,
  has_flashcards: true,
  has_simulations: true,
  has_questions: true
} as any;

const noop = () => {};
const props = {
  data,
  plan,
  isMaster: true,
  effectiveFlashcards: [{ front: 'القوة', back: 'مؤثر' }],
  effectiveQuestions: [{ question_text: 'سؤال', options: ['أ', 'ب'], correct_option: 0 }],
  effectiveYoutube: [{ video_id: 'abc123', title: 'شرح' }],
  customCounts: { flashcards: 1, questions: 1, youtube: 1 },
  activityVisibility: {},
  teacherAnnouncement: 'توجيهات الأستاذ',
  recommendedActivity: 'printed' as string | null,
  onPreviewAsStudent: noop,
  onLaunchActivity: noop,
  onPrintPlan: noop,
  onStartLiveSession: noop,
  onSavePlan: async () => ({})
};

const markup = renderToStaticMarkup(
  React.createElement(TeacherLessonStudio, props as any)
);

test('lesson view renders the sticky teaching cockpit shell', () => {
  // Sticky command bar introduced by the approved redesign.
  assert.match(markup, /sticky top-0 sm:top-2/, 'command bar + tabs must be one sticky block');
  assert.ok(markup.includes('لوحة واستوديو المعلم'), 'studio identity line must render');
  assert.ok(markup.includes('قوانين نيوتن للحركة وتطبيقاتها'), 'lesson title must render');
});

test('lesson view renders the dominant live-session action', () => {
  assert.ok(markup.includes('حصة مباشرة'), 'live session action must render');
  assert.ok(markup.includes('معاينة كطالب'), 'student preview must still be available');
  assert.ok(markup.includes('طباعة التحضير A4'), 'A4 print must still be available');
});

test('lesson view renders the recommended activity spotlight badge', () => {
  assert.ok(markup.includes('موصى به'), 'recommended badge must render');
  // The recommended activity ('printed') is the spotlight target.
  assert.ok(markup.includes('الكتاب المدرسي'), 'recommended activity must be featured');
});

test('lesson view renders studio tabs with touch affordances', () => {
  for (const label of ['الأنشطة', 'مسار الحصة', 'المحتوى', 'التحضير الوزاري']) {
    assert.ok(markup.includes(label), `tab "${label}" must render`);
  }
  assert.ok(markup.includes('min-h-[44px]'), 'tabs must carry the 44px touch target');
});

test('lesson view renders every activity card and launch control', () => {
  for (const title of [
    'الكتاب المدرسي',
    'الدرس التفاعلي',
    'شروحات الفيديو المنتقاة',
    'الحصة الافتراضية',
    'البطاقات التعليمية والمفاهيم',
    'المعمل الافتراضي',
    'حلول الكتاب',
    'اختبار المتأهب الوزاري المؤتمت'
  ]) {
    assert.ok(markup.includes(title), `activity "${title}" must be rendered`);
  }
  // 8 grid cards with launch controls.
  const launches = (markup.match(/تشغيل ومعاينة/g) || []).length;
  assert.ok(launches >= 8, `expected at least 8 launch buttons, got ${launches}`);
});

test('mobile: the health-chip row is hidden on phones and duration moved into the meta line', () => {
  assert.match(markup, /hidden sm:flex[^"]*no-scrollbar/, 'chip row must be phone-hidden');
  assert.ok(/\d+\s*دقيقة/.test(markup), 'duration must still be visible to the teacher');
});

test('Task 5 (TDD): generatePlanFromLessonActivity supports traditional vs lms_yemen modes cleanly', () => {
  const tradPlan = generatePlanFromLessonActivity(data, 'teacher-1', false, {
    teachingMode: 'traditional',
    schoolName: 'ثانوية الكويت'
  });
  assert.strictEqual(tradPlan.teaching_mode, 'traditional');
  assert.strictEqual(tradPlan.school_name, 'ثانوية الكويت');
  const joined = JSON.stringify({
    objectives: tradPlan.learning_objectives,
    strategies: tradPlan.teaching_strategies,
    aids: tradPlan.teaching_aids,
    flow: tradPlan.lesson_flow,
    evaluation: tradPlan.evaluation,
    homework: tradPlan.homework
  });
  assert.ok(!/lms|PhET|QR|منصة مدرستي|إلكتروني|رقمي/i.test(joined), `Traditional plan must not reference LMS/digital tools: ${joined}`);
  assert.ok(tradPlan.teaching_aids.some((a) => /السبورة|الكتاب/.test(a)), 'Traditional plan must cite classic classroom aids');

  const digitalPlan = generatePlanFromLessonActivity(data, 'teacher-1', false, {
    teachingMode: 'lms_yemen'
  });
  assert.strictEqual(digitalPlan.teaching_mode, 'lms_yemen');
  assert.strictEqual(typeof generateSmartLessonPlanWithAI, 'function');
});

test('Task 5 (TDD): LessonPlannerTab implements 3-step Wizard, Grades 1-12, AI/Traditional mode, SchoolName override, mobile autohide & clean cards', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/LessonPlannerTab.tsx'), 'utf-8');
  assert.ok(src.includes('الدرس والمنهاج'), 'Must have Step 1 label');
  assert.ok(src.includes('الأهداف وسير الحصة'), 'Must have Step 2 label');
  assert.ok(src.includes('المراجعة والحفظ'), 'Must have Step 3 label');
  assert.ok(src.includes("teachingMode === 'traditional'") || src.includes("'traditional'"), 'Must support traditional mode');
  assert.ok(src.includes('منصة المدرسة الرقمية (LMS Yemen)') && src.includes('صف تقليدي (بدون المنصة)'), 'Must present mode cards');
  assert.ok(src.includes('generateSmartLessonPlanWithAI'), 'Must call AI/smart lesson generator');
  assert.ok(src.includes('customSchoolName') && src.includes("(teacherProfile?.school_name || '').trim()"), 'Must only send custom school_name metadata when changed vs teacherProfile');
  assert.ok(src.includes('resolvedSchoolName'), 'Must resolve school_name for PrintableLessonPlan');
  assert.ok(src.includes("value: '1'") && src.includes("value: '6'") && src.includes("value: '12'"), 'Must support Grades 1-12');
  assert.ok(src.includes('useAutoHideHeader'), 'Must include mobile smart autohide bar');
  assert.ok(src.includes('TeacherItemActionSheet'), 'Must declutter mobile plan cards via TeacherItemActionSheet');
  assert.ok(src.includes('printMoeDocument'), 'Must print via printMoeDocument');
  assert.ok(src.includes('z-[10001]'), 'Toast must stay above z-[9999] modals');
  assert.ok(src.includes('Escape'), 'Modal/wizard must handle Escape');
});

test('Task 5 (TDD): TeacherLessonPlanModal uses createPortal, Light+Dark contrast, isDirty guard, inline toast, title/evaluation & unified T/F', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherLessonPlanModal.tsx'), 'utf-8');
  assert.ok(src.includes('createPortal('), 'TeacherLessonPlanModal must render via createPortal');
  assert.ok(src.includes('bg-white dark:bg-slate-900'), 'Must support Light Mode + Dark Mode');
  assert.ok(!src.includes('window.alert('), 'Must use inline toast rather than blocking window.alert');
  assert.ok(src.includes('isDirty') && src.includes('handleCloseModal'), 'Must implement unsaved-change isDirty guard');
  assert.ok(src.includes('pb-safe') && src.includes('min-h-[44px]'), 'Must enforce mobile safe-area bottom padding and 44px touch targets');
  assert.ok(src.includes("['صح', 'خطأ']") || src.includes("'صح'"), 'Must unify T/F options');
});
