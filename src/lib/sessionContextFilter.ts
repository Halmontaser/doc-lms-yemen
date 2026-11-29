import { cleanUnitCode, cleanLessonCode } from './utils';

export type SimCategory = 'physics' | 'chemistry' | 'biology' | 'math' | 'science';

export interface SimLike {
  id: string;
  sim_key: string;
  title: string;
  subject?: string | null;
  grade_low?: number | null;
  grade_high?: number | null;
  url?: string;
  description?: string;
  category: SimCategory;
}

export interface SessionLike {
  id?: string;
  class_course_id?: string | null;
  teacher_id?: string | null;
  class_title?: string | null;
  subject?: string | null;
  grade?: string | number | null;
  course_slug?: string | null;
  course_id?: string | null;
}

export interface TeacherCourseLike {
  id?: string;
  course_slug?: string | null;
  course_id?: string | null;
  title?: string | null;
  subject?: string | null;
  grade?: string | number | null;
}

export interface SessionContextCourseOption {
  course_slug: string;
  title: string;
  subject: string;
  grade: string;
}

export interface ResolvedSessionContext {
  activeCourseSlug: string;
  activeSubject: string;
  activeGrade: string;
  gradeNum: number | null;
  allowedCategories: SimCategory[];
  teacherCourseOptions: SessionContextCourseOption[];
}

const NON_STEM_SLUG_PREFIXES = [
  'arb',
  'nhw',
  'nahw',
  'lit',
  'adb',
  'isl',
  'qur',
  'eng',
  'his',
  'geo',
  'soc',
  'wat'
];

/**
 * Normalizes Arabic/English subject names or course slug prefixes into a STEM simulation category.
 * Returns null for humanities/languages or unrecognized subjects.
 */
export function normalizeSessionSubjectCategory(raw?: string | null): SimCategory | null {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;

  if (
    s.includes('فيزياء') ||
    s.includes('physics') ||
    /^phy(?:\d|$|[-_])/.test(s)
  ) {
    return 'physics';
  }
  if (
    s.includes('كيمياء') ||
    s.includes('chemistry') ||
    /^(?:chm|chem)(?:\d|$|[-_])/.test(s)
  ) {
    return 'chemistry';
  }
  if (
    s.includes('أحياء') ||
    s.includes('احياء') ||
    s.includes('biology') ||
    /^bio(?:\d|$|[-_])/.test(s)
  ) {
    return 'biology';
  }
  if (
    s.includes('رياضيات') ||
    s.includes('جبر') ||
    s.includes('هندسة') ||
    s.includes('تفاضل') ||
    s.includes('تكامل') ||
    s.includes('math') ||
    /^(?:mth|math)(?:\d|$|[-_])/.test(s)
  ) {
    return 'math';
  }
  if (
    s.includes('علوم') ||
    s.includes('science') ||
    /^sci(?:\d|$|[-_])/.test(s)
  ) {
    return 'science';
  }

  return null;
}

function isExplicitNonStem(raw?: string | null): boolean {
  if (!raw) return false;
  const s = String(raw).trim().toLowerCase();
  if (!s) return false;
  if (normalizeSessionSubjectCategory(s)) return false;

  if (
    s.includes('عربي') ||
    s.includes('نحو') ||
    s.includes('صرف') ||
    s.includes('أدب') ||
    s.includes('بلاغة') ||
    s.includes('قراءة') ||
    s.includes('إسلام') ||
    s.includes('قرآن') ||
    s.includes('فقه') ||
    s.includes('توحيد') ||
    s.includes('حديث') ||
    s.includes('سيرة') ||
    s.includes('إنجليز') ||
    s.includes('english') ||
    s.includes('تاريخ') ||
    s.includes('جغرافيا') ||
    s.includes('اجتماعيات') ||
    s.includes('وطنية')
  ) {
    return true;
  }

  return NON_STEM_SLUG_PREFIXES.some(prefix => s.startsWith(prefix));
}

/**
 * Extracts a numeric school grade (1-12) from a grade string, number, or course slug.
 */
export function parseGradeNumber(
  rawGrade?: string | number | null,
  courseSlug?: string | null
): number | null {
  if (typeof rawGrade === 'number' && Number.isFinite(rawGrade)) {
    return rawGrade >= 1 && rawGrade <= 12 ? Math.trunc(rawGrade) : null;
  }

  if (typeof rawGrade === 'string' && rawGrade.trim()) {
    const normalized = rawGrade
      .trim()
      .replace(/[٠-٩]/g, ch => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
    const match = normalized.match(/\d{1,2}/);
    if (match) {
      const parsed = parseInt(match[0], 10);
      if (parsed >= 1 && parsed <= 12) return parsed;
    }
  }

  if (courseSlug) {
    const slugMatch = courseSlug.trim().toLowerCase().match(/^[a-z]+(\d{1,2})/);
    if (slugMatch) {
      const parsed = parseInt(slugMatch[1], 10);
      if (parsed >= 1 && parsed <= 12) return parsed;
    }
  }

  return null;
}

function deriveCourseSlugFromSubject(subject?: string | null, gradeNum?: number | null): string {
  const g = gradeNum ?? 10;
  const cat = normalizeSessionSubjectCategory(subject);
  if (cat === 'physics') return `phy${g}p1`;
  if (cat === 'chemistry') return `chm${g}p1`;
  if (cat === 'biology') return `bio${g}p1`;
  if (cat === 'math') return `mth${g}p1`;
  if (cat === 'science') return `sci${g}p1`;

  const s = (subject || '').toLowerCase();
  if (s.includes('عربي') || s.includes('نحو') || s.includes('أدب')) return `nhw${g}p1`;
  if (s.includes('إسلام') || s.includes('قرآن')) return `isl${g}p1`;
  if (s.includes('إنجليز') || s.includes('english')) return `eng${g}p1`;
  return `phy${g}p1`;
}

function resolveOptionSlug(c: TeacherCourseLike): string {
  if (c.course_slug) return c.course_slug;
  if (c.course_id && !c.course_id.includes('-')) return c.course_id;
  const gradeNum = parseGradeNumber(c.grade);
  return deriveCourseSlugFromSubject(c.subject || c.title, gradeNum);
}

/**
 * Resolves the effective course, grade, teacher course switcher options, and allowed simulation categories
 * from the live session metadata and the hosting teacher's registered class courses.
 */
export function resolveSessionContext(params: {
  session: SessionLike | null | undefined;
  teacherCourses?: TeacherCourseLike[] | null;
  selectedCourseSlug?: string | null;
}): ResolvedSessionContext {
  const { session, teacherCourses = [], selectedCourseSlug = null } = params;
  const list = Array.isArray(teacherCourses) ? teacherCourses : [];

  // Deduplicate teacher's courses into clean options
  const seenSlugs = new Set<string>();
  const teacherCourseOptions: SessionContextCourseOption[] = [];
  for (const c of list) {
    const slug = resolveOptionSlug(c);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    teacherCourseOptions.push({
      course_slug: slug,
      title: c.title || c.subject || slug,
      subject: c.subject || '',
      grade: c.grade != null ? String(c.grade) : ''
    });
  }

  const sessionDirectSlug =
    session?.course_slug ||
    (session?.course_id && !session.course_id.includes('-') ? session.course_id : '') ||
    '';

  const matchedCourse =
    (selectedCourseSlug &&
      teacherCourseOptions.find(opt => opt.course_slug === selectedCourseSlug)) ||
    (sessionDirectSlug &&
      teacherCourseOptions.find(opt => opt.course_slug === sessionDirectSlug)) ||
    (session?.class_course_id &&
      list.find(c => c.id === session.class_course_id)
      ? teacherCourseOptions.find(
          opt =>
            opt.course_slug ===
            resolveOptionSlug(list.find(c => c.id === session.class_course_id)!)
        )
      : undefined) ||
    (session?.subject
      ? teacherCourseOptions.find(
          opt => opt.subject === session.subject && (!session.grade || opt.grade === String(session.grade))
        )
      : undefined);

  const activeSubject = matchedCourse?.subject || session?.subject || session?.class_title || '';
  const activeGrade = matchedCourse?.grade || (session?.grade != null ? String(session.grade) : '');
  const candidateSlug = selectedCourseSlug || matchedCourse?.course_slug || sessionDirectSlug;
  const gradeNum = parseGradeNumber(activeGrade, candidateSlug);
  const activeCourseSlug =
    candidateSlug || deriveCourseSlugFromSubject(activeSubject, gradeNum);

  // If the active course option is not yet in teacherCourseOptions, keep teacherCourseOptions strict to teacher's courses
  // unless teacherCourses was empty and we have an active session course.
  if (teacherCourseOptions.length === 0 && activeCourseSlug) {
    teacherCourseOptions.push({
      course_slug: activeCourseSlug,
      title: session?.class_title || activeSubject || activeCourseSlug,
      subject: activeSubject,
      grade: activeGrade
    });
  }

  // Determine allowed STEM simulation categories strictly by context
  const directCat =
    normalizeSessionSubjectCategory(activeSubject) ||
    normalizeSessionSubjectCategory(activeCourseSlug);

  let allowedCategories: SimCategory[] = [];

  if (directCat) {
    if (directCat === 'science') {
      allowedCategories = ['science', 'physics', 'chemistry', 'biology'];
    } else {
      allowedCategories = [directCat];
    }
  } else if (
    isExplicitNonStem(activeSubject) ||
    isExplicitNonStem(activeCourseSlug)
  ) {
    // Explicitly non-STEM course (e.g. Arabic, Islamic, English) -> zero simulation labs
    allowedCategories = [];
  } else if (list.length > 0) {
    // Generic tutoring session with no specific course subject -> intersect STEM categories taught by this teacher
    const set = new Set<SimCategory>();
    for (const c of list) {
      const cat =
        normalizeSessionSubjectCategory(c.subject) ||
        normalizeSessionSubjectCategory(c.course_slug);
      if (cat === 'science') {
        set.add('science');
        set.add('physics');
        set.add('chemistry');
        set.add('biology');
      } else if (cat) {
        set.add(cat);
      }
    }
    allowedCategories = Array.from(set);
  }

  return {
    activeCourseSlug,
    activeSubject,
    activeGrade,
    gradeNum,
    allowedCategories,
    teacherCourseOptions
  };
}

/**
 * Filters simulation entries by allowed session categories, compatible grade bounds,
 * and optional user-selected category pill when multiple categories are allowed.
 */
export function filterSimulationsByContext<T extends SimLike>(
  simulations: T[],
  ctx: ResolvedSessionContext,
  selectedCategory: 'all' | SimCategory = 'all'
): T[] {
  if (!ctx || ctx.allowedCategories.length === 0) return [];

  const allowedSet = new Set<SimCategory>(ctx.allowedCategories);
  const effectiveFilter =
    ctx.allowedCategories.length > 1 &&
    selectedCategory !== 'all' &&
    allowedSet.has(selectedCategory)
      ? selectedCategory
      : 'all';

  return simulations.filter(sim => {
    if (!allowedSet.has(sim.category)) return false;

    if (ctx.gradeNum !== null) {
      if (typeof sim.grade_low === 'number' && ctx.gradeNum < sim.grade_low) return false;
      if (typeof sim.grade_high === 'number' && ctx.gradeNum > sim.grade_high) return false;
    }

    if (effectiveFilter !== 'all' && sim.category !== effectiveFilter) {
      return false;
    }

    return true;
  });
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pickNonUuidCode(...candidates: Array<string | null | undefined>): string {
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const val = raw.trim();
    if (!val || UUID_REGEX.test(val)) continue;
    return val;
  }
  return '';
}

export interface SessionSubcourseEntry {
  id: string;
  slug: string;
  title: string;
  subject: string;
  subject_code: string;
  htmlfolder: string;
  units: any[];
}

/**
 * Normalizes courseStructure.raw_subcourses (for composite courses such as Arabic or Islamic)
 * or falls back cleanly to a single entry containing courseStructure.units.
 */
export function resolveSessionSubcourses(
  courseStructure: any | null | undefined,
  fallbackUnits: any[] = []
): SessionSubcourseEntry[] {
  if (!courseStructure) return [];

  if (Array.isArray(courseStructure.raw_subcourses) && courseStructure.raw_subcourses.length > 0) {
    return courseStructure.raw_subcourses.map((sc: any) => ({
      id: sc.id || sc.slug || sc.filename || '',
      slug: sc.slug || sc.filename || sc.id || '',
      title: sc.title || sc.subject || courseStructure.title || '',
      subject: sc.subject || courseStructure.subject || '',
      subject_code: sc.subject_code || sc.metadata?.subject_code || sc.slug || sc.filename || '',
      htmlfolder: sc.metadata?.htmlfolder || sc.subject_code || sc.slug || '',
      units: Array.isArray(sc.units) ? sc.units : []
    }));
  }

  const units =
    Array.isArray(courseStructure.units) && courseStructure.units.length > 0
      ? courseStructure.units
      : fallbackUnits;

  return [
    {
      id: courseStructure.id || courseStructure.slug || '',
      slug: courseStructure.slug || courseStructure.subject_code || '',
      title: courseStructure.title || courseStructure.subject || '',
      subject: courseStructure.subject || '',
      subject_code: courseStructure.subject_code || courseStructure.metadata?.subject_code || courseStructure.slug || '',
      htmlfolder: courseStructure.metadata?.htmlfolder || courseStructure.subject_code || courseStructure.slug || '',
      units
    }
  ];
}

export interface SessionPrintedPagesPayload {
  subject_code: string;
  course_slug: string;
  unit_code: string;
  lesson_code: string;
  lesson_name?: string;
  start_page: number;
  end_page: number;
  total_pages: number;
}

/**
 * Resolves authoritative printed-pages parameters for any lesson inside ClassSessionRoom,
 * keeping non-UUID subject_code, canonical u/l coordinates, and end_page >= start_page bounds.
 */
export function resolveSessionPrintedPagesData(params: {
  courseStructure?: any | null;
  activeSubcourse?: SessionSubcourseEntry | null;
  activeUnit?: any | null;
  activeLesson?: any | null;
  lessonData?: any | null;
  fallbackCourseSlug?: string | null;
  unitCode?: string | null;
  lessonCode?: string | null;
  startPageOverride?: number | null;
  endPageOverride?: number | null;
}): SessionPrintedPagesPayload {
  const {
    courseStructure,
    activeSubcourse,
    activeUnit,
    activeLesson,
    lessonData,
    fallbackCourseSlug,
    unitCode,
    lessonCode,
    startPageOverride,
    endPageOverride
  } = params;

  const subjectCode =
    pickNonUuidCode(
      lessonData?.subject_code,
      activeSubcourse?.subject_code,
      courseStructure?.subject_code,
      activeSubcourse?.slug,
      courseStructure?.slug,
      fallbackCourseSlug
    ) || 'phy10p1';

  const courseSlug =
    pickNonUuidCode(
      lessonData?.course_slug,
      activeSubcourse?.slug,
      courseStructure?.slug,
      fallbackCourseSlug,
      subjectCode
    ) || subjectCode;

  const canonicalUnit = cleanUnitCode(
    unitCode || lessonData?.unit_code || activeUnit?.unit_code || 'u1'
  );
  const canonicalLesson = cleanLessonCode(
    lessonCode || lessonData?.lesson_code || activeLesson?.lesson_code || 'l1'
  );

  const rawLessonStart = Math.trunc(
    Number(lessonData?.start_page || activeLesson?.start_page || 0)
  );
  const lessonStart = rawLessonStart >= 1 ? rawLessonStart : 1;

  const rawLessonEnd = Math.trunc(
    Number(lessonData?.end_page || activeLesson?.end_page || 0)
  );
  const rawLessonTotal = Math.trunc(Number(lessonData?.total_pages || 0));
  const lessonEnd =
    rawLessonEnd >= lessonStart
      ? rawLessonEnd
      : rawLessonTotal > 0
        ? lessonStart + rawLessonTotal - 1
        : lessonStart + 9;
  const lessonSpan = Math.max(1, lessonEnd - lessonStart + 1);

  const hasStartOverride =
    typeof startPageOverride === 'number' &&
    Number.isFinite(startPageOverride) &&
    startPageOverride >= 1;

  const start = hasStartOverride ? Math.trunc(startPageOverride!) : lessonStart;

  const parsedEndOverride =
    typeof endPageOverride === 'number' && Number.isFinite(endPageOverride)
      ? Math.trunc(endPageOverride)
      : 0;

  let end: number;
  if (parsedEndOverride >= start) {
    end = parsedEndOverride;
  } else if (hasStartOverride && lessonEnd >= start && start >= lessonStart) {
    end = lessonEnd;
  } else if (hasStartOverride) {
    end = start + lessonSpan - 1;
  } else {
    end = lessonEnd;
  }

  const total = Math.max(1, end - start + 1);

  return {
    subject_code: subjectCode,
    course_slug: courseSlug,
    unit_code: canonicalUnit,
    lesson_code: canonicalLesson,
    lesson_name: lessonData?.lesson_name || activeLesson?.lesson_name || undefined,
    start_page: start,
    end_page: end,
    total_pages: total
  };
}

