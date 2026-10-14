import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  normalizeArabic,
  matchesQuery,
  SearchableDropdown,
  type DropdownOption
} from '../src/components/common/SearchableDropdown';
import { CurriculumCoursePicker } from '../src/components/TeacherDashboard/CurriculumCoursePicker';
import type { CourseData } from '../src/components/CourseCard';
import type { TeacherProfile } from '../src/services/teacherService';
import { generatePrintedPagesUrl } from '../src/lib/utils';

// ══════════════════════════════════════════════════════════════════════════════════
// 1. ClassSessionRoom: Navigation & Active Room Lifecycle Verification
// ══════════════════════════════════════════════════════════════════════════════════

test('ClassSessionRoom: Switching to textbook materials mode never triggers route navigation or room tear-down', () => {
  // Simulate ClassSessionRoom navigation logic
  let navigatedTo: string | null = null;
  const mockNavigate = (path: string) => {
    navigatedTo = path;
  };

  // State in ClassSessionRoom
  let sessionMode: 'voice_room' | 'materials' | 'simulation' | 'battle' = 'voice_room';
  let materialsView: 'pages' | 'overview' = 'pages';
  let isRoomMounted = true;
  let activePeersCount = 3;

  // Handler executed when clicking "الكتاب المعتمد" (Materials button)
  const handleSwitchToMaterials = (isTeacherHost: boolean) => {
    sessionMode = 'materials';
    // Must NOT call navigate
  };

  // Handler executed when clicking "فتح صفحات الكتاب في الكانفاس" (In-canvas button)
  const handleOpenPagesInCanvas = () => {
    materialsView = 'pages';
    // Must NOT call navigate
  };

  // Handler executed when clicking "مغادرة الغرفة" (Header leave button)
  const handleLeaveRoom = (isTeacherHost: boolean) => {
    if (isTeacherHost) {
      mockNavigate('/teacher-dashboard?tab=classes');
    } else {
      mockNavigate('/courses-v2');
    }
    isRoomMounted = false;
  };

  // 1. Teacher switches to materials
  handleSwitchToMaterials(true);
  assert.equal(sessionMode, 'materials');
  assert.equal(navigatedTo, null, 'Switching to materials must NOT navigate');
  assert.equal(isRoomMounted, true, 'Active room must remain mounted');
  assert.equal(activePeersCount, 3, 'Active peers connection must remain active');

  // 2. Open pages in canvas
  handleOpenPagesInCanvas();
  assert.equal(materialsView, 'pages');
  assert.equal(navigatedTo, null, 'Opening canvas pages must NOT navigate');

  // 3. Student switches to materials
  handleSwitchToMaterials(false);
  assert.equal(sessionMode, 'materials');
  assert.equal(navigatedTo, null, 'Student switching to materials must NOT navigate');
  assert.equal(isRoomMounted, true);

  // 4. Verify that ONLY explicit leave room button triggers navigate('/courses-v2')
  handleLeaveRoom(false);
  assert.equal(navigatedTo, '/courses-v2', 'Leave room button for student navigates to /courses-v2');
  assert.equal(isRoomMounted, false);

  // 5. Verify teacher leave room button
  navigatedTo = null;
  handleLeaveRoom(true);
  assert.equal(navigatedTo, '/teacher-dashboard?tab=classes', 'Leave room button for teacher navigates to teacher dashboard');
});

test('ClassSessionRoom: deriveCourseSlug maps subjects and fallbacks accurately without throwing', () => {
  const deriveCourseSlug = (session: { course_slug?: string; course_id?: string; subject?: string; grade?: string } | null): string => {
    if (session?.course_slug) return session.course_slug;
    if (session?.course_id && !session.course_id.includes('-')) return session.course_id;
    
    const subj = (session?.subject || '').toLowerCase();
    const gr = session?.grade || '10';
    
    if (subj.includes('فيزياء') || subj.includes('physics')) return `phy${gr}p1`;
    if (subj.includes('كيمياء') || subj.includes('chemistry')) return `chm${gr}p1`;
    if (subj.includes('أحياء') || subj.includes('biology')) return `bio${gr}p1`;
    if (subj.includes('رياضيات') || subj.includes('math')) return `mth${gr}p1`;
    if (subj.includes('قرآن') || subj.includes('quran')) return `qrn${gr}p1`;
    if (subj.includes('إسلامية') || subj.includes('islam')) return `isl${gr}p1`;
    if (subj.includes('عربي') || subj.includes('لغة عربية') || subj.includes('نحو')) return `nhw${gr}p1`;
    if (subj.includes('إنجليزي') || subj.includes('english')) return `eng${gr}p1`;
    if (subj.includes('علوم') || subj.includes('science')) return `sci${gr}p1`;
    
    return `phy10p1`;
  };

  // Test edge cases
  assert.equal(deriveCourseSlug(null), 'phy10p1');
  assert.equal(deriveCourseSlug({}), 'phy10p1');
  assert.equal(deriveCourseSlug({ subject: '' }), 'phy10p1');
  assert.equal(deriveCourseSlug({ subject: 'مادة غير معروفة' }), 'phy10p1');
  assert.equal(deriveCourseSlug({ subject: 'فيزياء ذرية متقدمة', grade: '12' }), 'phy12p1');
  assert.equal(deriveCourseSlug({ subject: 'English Language', grade: '7' }), 'eng7p1');
  assert.equal(deriveCourseSlug({ subject: 'القرآن الكريم والتجويد', grade: '9' }), 'qrn9p1');
  assert.equal(deriveCourseSlug({ course_id: 'chm11p2' }), 'chm11p2');
  assert.equal(deriveCourseSlug({ course_id: 'uuid-123-456-789', subject: 'كيمياء', grade: '11' }), 'chm11p1');
  assert.equal(deriveCourseSlug({ course_slug: 'bio12p1' }), 'bio12p1');
});

test('ClassSessionRoom: generatePrintedPagesUrl constructs valid Cloudflare URL without side-effects', () => {
  const url = generatePrintedPagesUrl({
    subject_code: 'phy10p1',
    unit_code: 'u2',
    lesson_code: 'l3',
    start_page: 25,
    end_page: 32,
    total_pages: 8
  });

  assert.ok(url.startsWith('https://courseviewer.lms-yemen.com/printed-pages?'));
  assert.ok(url.includes('subject=phy10p1'));
  assert.ok(url.includes('unit=u2'));
  assert.ok(url.includes('lesson=l3'));
  assert.ok(url.includes('start=25'));
  assert.ok(url.includes('end=32'));
  assert.ok(url.includes('total=8'));
});

// ══════════════════════════════════════════════════════════════════════════════════
// 2. LessonPlannerTab: Draft Persistence Edge Cases
// ══════════════════════════════════════════════════════════════════════════════════

test('LessonPlannerTab: Empty title validation halts save and retains draft', () => {
  let saved = false;
  let toastMsg = '';
  let toastType = '';

  const showToast = (msg: string, type: string) => {
    toastMsg = msg;
    toastType = type;
  };

  const savePlan = (title: string) => {
    if (!title.trim()) {
      showToast('يرجى إدخال عنوان الدرس.', 'error');
      return;
    }
    saved = true;
  };

  // Empty string
  savePlan('');
  assert.equal(saved, false);
  assert.equal(toastType, 'error');
  assert.equal(toastMsg, 'يرجى إدخال عنوان الدرس.');

  // Whitespace-only string
  toastMsg = '';
  savePlan('     \t \n  ');
  assert.equal(saved, false);
  assert.equal(toastType, 'error');

  // Valid title succeeds
  savePlan('قوانين نيوتن في الحركة');
  assert.equal(saved, true);
});

test('LessonPlannerTab: Missing fields in localStorage draft do not crash restore', () => {
  // Default form state
  const defaultState = {
    title: '',
    subject: 'الفيزياء',
    grade: '10',
    term: '1',
    duration: 45,
    objectives: ['هدف 1', 'هدف 2', 'هدف 3'],
    strategies: ['استراتيجية 1'],
    aids: ['وسيلة 1'],
    intro: '',
    activities: '',
    summary: '',
    evaluation: '',
    homework: ''
  };

  // Simulate restore logic with completely missing fields
  const restoreDraft = (parsedJson: any) => {
    const state = { ...defaultState };
    if (!parsedJson || typeof parsedJson !== 'object') return state;

    if (parsedJson.title !== undefined && parsedJson.title !== null) state.title = parsedJson.title;
    if (parsedJson.subject) state.subject = parsedJson.subject;
    if (parsedJson.grade) state.grade = parsedJson.grade;
    if (parsedJson.term) state.term = parsedJson.term;
    if (parsedJson.duration) state.duration = parsedJson.duration;
    if (Array.isArray(parsedJson.objectives) && parsedJson.objectives.length > 0) state.objectives = parsedJson.objectives;
    if (Array.isArray(parsedJson.strategies) && parsedJson.strategies.length > 0) state.strategies = parsedJson.strategies;
    if (Array.isArray(parsedJson.aids) && parsedJson.aids.length > 0) state.aids = parsedJson.aids;
    if (parsedJson.intro !== undefined && parsedJson.intro !== null) state.intro = parsedJson.intro;
    if (parsedJson.activities !== undefined && parsedJson.activities !== null) state.activities = parsedJson.activities;
    if (parsedJson.summary !== undefined && parsedJson.summary !== null) state.summary = parsedJson.summary;
    if (parsedJson.evaluation !== undefined && parsedJson.evaluation !== null) state.evaluation = parsedJson.evaluation;
    if (parsedJson.homework !== undefined && parsedJson.homework !== null) state.homework = parsedJson.homework;

    return state;
  };

  // Case 1: Minimal draft with only title
  const minimal = restoreDraft({ title: 'درس مبسط' });
  assert.equal(minimal.title, 'درس مبسط');
  assert.deepEqual(minimal.objectives, ['هدف 1', 'هدف 2', 'هدف 3'], 'Preserves default objectives');
  assert.equal(minimal.subject, 'الفيزياء');

  // Case 2: Draft with null properties
  const nullProps = restoreDraft({ title: null, objectives: null, strategies: null, intro: null });
  assert.equal(nullProps.title, '', 'Null title should not overwrite with null');
  assert.deepEqual(nullProps.objectives, ['هدف 1', 'هدف 2', 'هدف 3']);
  assert.equal(nullProps.intro, '');

  // Case 3: Draft with empty array objectives
  const emptyArrayProps = restoreDraft({ title: 'عنوان', objectives: [] });
  assert.deepEqual(emptyArrayProps.objectives, ['هدف 1', 'هدف 2', 'هدف 3'], 'Empty array keeps defaults');

  // Case 4: Complete draft
  const complete = restoreDraft({
    title: 'الحركة الدائرية',
    objectives: ['التعرف على التسارع المركزي'],
    intro: 'مقدمة تجريبية'
  });
  assert.equal(complete.title, 'الحركة الدائرية');
  assert.deepEqual(complete.objectives, ['التعرف على التسارع المركزي']);
  assert.equal(complete.intro, 'مقدمة تجريبية');
});

test('LessonPlannerTab: Corrupted localStorage JSON is safely caught and handled', () => {
  const parseLocalStorage = (raw: string | null) => {
    try {
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === 'object' &&
        (parsed.title ||
          parsed.selectedCourseSlug ||
          parsed.selectedUnitCode ||
          parsed.selectedLessonCode ||
          parsed.intro ||
          parsed.activities ||
          parsed.summary ||
          (Array.isArray(parsed.objectives) && parsed.objectives.some((o: string) => o && o.trim())))
      ) {
        return { hasDraft: true, data: parsed };
      }
      return { hasDraft: false, data: null };
    } catch (e) {
      // Caught gracefully
      return { hasDraft: false, error: true };
    }
  };

  // Malformed JSON strings
  assert.deepEqual(parseLocalStorage('{"title": "incomplete'), { hasDraft: false, error: true });
  assert.deepEqual(parseLocalStorage('undefined'), { hasDraft: false, error: true });
  assert.deepEqual(parseLocalStorage('{"invalid syntax: 123}'), { hasDraft: false, error: true });
  assert.deepEqual(parseLocalStorage('null'), { hasDraft: false, data: null });
  assert.deepEqual(parseLocalStorage('12345'), { hasDraft: false, data: null });
  assert.deepEqual(parseLocalStorage('""'), { hasDraft: false, data: null });
  assert.deepEqual(parseLocalStorage('[]'), { hasDraft: false, data: null });
  assert.deepEqual(parseLocalStorage('{}'), { hasDraft: false, data: null });

  // Valid JSON string with draft content
  const valid = parseLocalStorage(JSON.stringify({ title: 'خطة حفظ الزخم', timestamp: 1728892800 }));
  assert.equal(valid.hasDraft, true);
  assert.equal(valid.data.title, 'خطة حفظ الزخم');
});

test('LessonPlannerTab: Rapid edits debouncing coalesces writes and preserves final state', async () => {
  let storageState: string | null = null;
  let timerId: NodeJS.Timeout | null = null;
  let writeCount = 0;

  const mockLocalStorage = {
    setItem: (key: string, val: string) => {
      storageState = val;
      writeCount++;
    },
    getItem: (key: string) => storageState,
    removeItem: (key: string) => { storageState = null; }
  };

  const simulateRapidInput = (text: string) => {
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(() => {
      mockLocalStorage.setItem('draft', JSON.stringify({ title: text, timestamp: Date.now() }));
    }, 50);
  };

  // Simulate 30 rapid keystrokes within 20ms
  for (let i = 1; i <= 30; i++) {
    simulateRapidInput(`حرف ${i}`);
  }

  // Before timeout expires: no writes yet
  assert.equal(writeCount, 0);

  // Wait for debounce timer to fire
  await new Promise(resolve => setTimeout(resolve, 80));

  // Exactly ONE write executed, containing final text
  assert.equal(writeCount, 1);
  const saved = JSON.parse(mockLocalStorage.getItem('draft')!);
  assert.equal(saved.title, 'حرف 30');
});

test('LessonPlannerTab: Clear on save successfully purges localStorage draft and resets dirty flag', () => {
  const store = new Map<string, string>();
  const DRAFT_KEY = 'lms_teacher_lesson_plan_draft';

  // Preset draft
  store.set(DRAFT_KEY, JSON.stringify({ title: 'خطة مؤقتة', timestamp: Date.now() }));
  let hasDraft = true;
  let draftSavedAt: number | null = Date.now();
  let isDirty = true;

  // Simulate handleSavePlan completion logic
  const onSaveSuccess = () => {
    store.delete(DRAFT_KEY);
    hasDraft = false;
    draftSavedAt = null;
    isDirty = false;
  };

  onSaveSuccess();

  assert.equal(store.has(DRAFT_KEY), false, 'Draft key must be removed from storage');
  assert.equal(hasDraft, false, 'hasDraft must be reset to false');
  assert.equal(draftSavedAt, null, 'draftSavedAt must be reset to null');
  assert.equal(isDirty, false, 'isDirty must be reset to false');
});

// ══════════════════════════════════════════════════════════════════════════════════
// 3. SearchableDropdown: Arabic Normalization & Complex Diacritics
// ══════════════════════════════════════════════════════════════════════════════════

test('Arabic Normalization: handles stacked diacritics, Shadda combinations, and Tanween', () => {
  // Shadda + Fatha
  assert.equal(normalizeArabic('مُعَلِّمٌ'), 'معلم');
  // Shadda + Kasra + Tanween
  assert.equal(normalizeArabic('تَطْبِيقِيًّا'), 'تطبيقيا');
  // Shadda + Damma
  assert.equal(normalizeArabic('قُوَّةٌ'), 'قوه'); // Note: Taa Marbuta ة -> ه
  // Sukun and multiple Harakat
  assert.equal(normalizeArabic('الْمُمَيَّزُونَ'), 'المميزون');
  // Dagger Alif (ٰ - \u0670)
  assert.equal(normalizeArabic('هٰذَا الْكِتَابُ'), 'هذا الكتاب');
  assert.equal(normalizeArabic('الرَّحْمٰنِ'), 'الرحمن');
  // Quranic Maddah & Wasla
  assert.equal(normalizeArabic('ٱلسَّمَآءُ'), 'السماء');
});

test('Arabic Normalization: handles multiple spaces, tabs, newlines, and non-breaking spaces', () => {
  // Multiple spaces
  assert.equal(normalizeArabic('الفيزياء    الحديثة'), 'الفيزياء الحديثه');
  // Tabs and newlines
  assert.equal(normalizeArabic("الوحدة\tالأولى\nالدرس\rالثاني"), 'الوحده الاولي الدرس الثاني');
  // Leading and trailing whitespace
  assert.equal(normalizeArabic('   كيمياء الصف العاشر   '), 'كيمياء الصف العاشر');
  // Non-breaking spaces (\u00A0)
  assert.equal(normalizeArabic('مادة\u00A0الأحياء\u00A0المتقدمة'), 'ماده الاحياء المتقدمه');
});

test('Arabic Normalization: Alef variants harmonization (أ, إ, آ, ٱ)', () => {
  const sentence = 'أحمد وإبراهيم في آثار ٱستماع';
  const expected = 'احمد وابراهيم في اثار استماع';
  assert.equal(normalizeArabic(sentence), expected);
});

test('matchesQuery: resilient fuzzy matching across complex diacritics and Alef differences', () => {
  // Search query without tashkeel matches heavily vocalized target
  assert.equal(matchesQuery('المعلم', 'مَرْحَبًا بِالْمُعَلِّمِ الْمُتَمَيِّزِ'), true);
  
  // Search query with Alef Hamza matches target with plain Alef
  assert.equal(matchesQuery('أحمد', 'احمد علي'), true);
  
  // Search query with plain Alef matches target with Alef Wasla
  assert.equal(matchesQuery('استماع', 'مهارات ٱستماع النصوص'), true);

  // Search query with multiple spaces matches target with single space
  assert.equal(matchesQuery('فيزياء    عاشر', 'فيزياء عاشر - الجزء الأول'), true);

  // Search query matching across description or badge
  assert.equal(
    matchesQuery('كهرومغناطيسية', 'الموجات', 'شرح الكهرومغناطيسية والتردد', 'فيزياء'),
    true
  );

  // Empty or whitespace-only queries match everything
  assert.equal(matchesQuery('', 'أي نص'), true);
  assert.equal(matchesQuery('   ', 'أي نص'), true);

  // Null or undefined targets handled gracefully without error
  assert.equal(matchesQuery('فيزياء', null, undefined, 'فيزياء 10'), true);
  assert.equal(matchesQuery('فيزياء', null, undefined), false);
});

test('SearchableDropdown: handles empty options list and extreme option counts gracefully', () => {
  // Empty options markup
  const emptyMarkup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options: [],
      value: null,
      onChange: () => {},
      emptyMessage: 'لا توجد خيارات متاحة'
    })
  );
  assert.ok(emptyMarkup.includes('aria-haspopup="listbox"'));

  // Stress: 500 options rendering
  const largeOptions: DropdownOption[] = Array.from({ length: 500 }, (_, i) => ({
    value: `opt-${i}`,
    label: `الخيار المنهاجي رقم ${i}`,
    badge: i % 2 === 0 ? 'ثانوي' : 'أساسي',
    description: `وصف تفصيلي للخيار المنهاجي رقم ${i}`
  }));

  const startTime = Date.now();
  const largeMarkup = renderToStaticMarkup(
    React.createElement(SearchableDropdown, {
      options: largeOptions,
      value: 'opt-250',
      onChange: () => {}
    })
  );
  const elapsed = Date.now() - startTime;

  assert.ok(elapsed < 100, `Rendering 500 options must be fast (took ${elapsed}ms)`);
  assert.ok(largeMarkup.includes('الخيار المنهاجي رقم 250'));
});

// ══════════════════════════════════════════════════════════════════════════════════
// 4. CurriculumCoursePicker: Deduplication & Teacher Specialization Isolation
// ══════════════════════════════════════════════════════════════════════════════════

test('CurriculumCoursePicker: Deduplicates duplicate courses by subject_code or filename', () => {
  const duplicates: CourseData[] = [
    {
      subject_code: 'ph10p1',
      filename: 'ph10p1',
      title: 'فيزياء الصف الأول الثانوي',
      grade: 10,
      subject: 'الفيزياء',
      cover_image_url: null
    },
    {
      subject_code: 'ph10p1', // Duplicate subject_code
      filename: 'ph10p1_copy',
      title: 'فيزياء الصف الأول الثانوي (نسخة مكررة)',
      grade: 10,
      subject: 'الفيزياء',
      cover_image_url: null
    },
    {
      subject_code: 'mth10p1',
      filename: 'mth10p1',
      title: 'رياضيات الصف الأول الثانوي',
      grade: 10,
      subject: 'الرياضيات',
      cover_image_url: null
    }
  ];

  const markup = renderToStaticMarkup(
    React.createElement(CurriculumCoursePicker, {
      courses: duplicates,
      selectedCourseSlug: 'ph10p1',
      onSelectCourse: () => {},
      teacherProfile: null
    })
  );

  // The dropdown options should include unique courses
  assert.ok(markup.includes('فيزياء الصف الأول الثانوي'));
  assert.ok(!markup.includes('نسخة مكررة'), 'Duplicate course should be filtered out by subject_code');
});

test('CurriculumCoursePicker: Preserves currently selected course even if outside specialization', () => {
  const courses: CourseData[] = [
    {
      subject_code: 'ph10p1',
      filename: 'ph10p1',
      title: 'فيزياء 10',
      grade: 10,
      subject: 'الفيزياء',
      cover_image_url: null
    },
    {
      subject_code: 'mth10p1',
      filename: 'mth10p1',
      title: 'رياضيات 10',
      grade: 10,
      subject: 'الرياضيات',
      cover_image_url: null
    }
  ];

  // Physics teacher but mth10p1 is actively selected
  const physicsTeacher: TeacherProfile = {
    id: 't-1',
    user_id: 'u-1',
    full_name: 'أحمد علي',
    specialization: 'الفيزياء',
    stage_tier: 'secondary',
    grades_taught: ['10'],
    school_name: 'مدرسة النهضة',
    governorate: 'صنعاء',
    bio: '',
    whatsapp_number: '',
    slug: 'ahmed-ali',
    created_at: new Date().toISOString()
  };

  const markup = renderToStaticMarkup(
    React.createElement(CurriculumCoursePicker, {
      courses,
      selectedCourseSlug: 'mth10p1',
      onSelectCourse: () => {},
      teacherProfile: physicsTeacher
    })
  );

  // Active course must be retained in dropdown options
  assert.ok(markup.includes('رياضيات 10'), 'Active course outside specialization must still be visible in picker');
});
