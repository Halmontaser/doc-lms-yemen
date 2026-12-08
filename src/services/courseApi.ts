import { supabase } from '../lib/supabase';
import type { LessonActivityData } from '../components/LessonActivityViewer';
import { isHtmlDisabled, isHtmlEnabled, toApiUrl } from '../lib/utils';
import { mergeLessonClassrooms } from '../lib/classroomInventory';
export type { LessonActivityData };

export interface LessonStructureSummary {
  id: string;
  lesson_name: string;
  lesson_code: string;
  order_index: number;
  start_page: number;
  end_page: number;
  icon?: string;
  html_url?: string;
}

export interface UnitStructureSummary {
  id: string;
  unit_name: string;
  unit_code: string;
  order_index: number;
  icon?: string;
  lessons: LessonStructureSummary[];
}

export interface SubcourseStructureSummary {
  id: string;
  filename: string;
  slug: string;
  title: string;
  subject: string;
  subject_code: string;
  units: UnitStructureSummary[];
  metadata?: any;
}

export interface CourseStructureData {
  id: string;
  title: string;
  subject: string;
  subject_code: string;
  slug: string;
  metadata: any;
  /** Academic year this structure was served for (added by the year-aware API). */
  academic_year?: number;
  sub_courses: Array<{ filename: string; subject: string; subject_code: string; id?: string; slug?: string }>;
  units: UnitStructureSummary[];
  raw_subcourses: SubcourseStructureSummary[];
}

import {
  getCachedCourseStructure,
  setCachedCourseStructure,
  setSyncMemoryCourseStructure,
  getCachedLessonActivity,
  setCachedLessonActivity
} from '../lib/courseStorageCache';
import { SLIM_STRUCTURE_MODULES_SELECT, mapStructureLesson } from '../lib/courseStructureMapper';

// Coalesce concurrent structure fetches for identical slug+year
const inflightStructureRequests = new Map<string, Promise<CourseStructureData>>();

// In-memory cache for on-demand loaded lesson activity data
export const lessonCache = new Map<string, LessonActivityData>();

/**
 * 1. Fetch lightweight course structure (Navigation Skeleton)
 * Loads only course metadata, subcourses, units, and lightweight lesson summaries.
 * Avoids pulling heavy activity_data / questions / multimedia upfront.
 * Uses High-Speed Persistent Cache (Memory -> CacheStorage -> LocalStorage) for instant re-renders.
 *
 * @param courseSlug   course slug (or id)
 * @param academicYear optional year pin (`?year=`). Omitted → the server serves the
 *                     active year and the cache falls back to its legacy namespace,
 *                     so existing callers behave exactly as before.
 */
export async function fetchCourseStructure(
  courseSlug: string,
  academicYear?: number
): Promise<CourseStructureData> {
  // Check persistent cache first (instant 0ms response if visited previously)
  const cached = await getCachedCourseStructure(courseSlug, academicYear);
  if (cached) {
    return cached;
  }

  const inflightKey = `${academicYear ?? 'na'}:${courseSlug.trim().toLowerCase()}`;
  const existingReq = inflightStructureRequests.get(inflightKey);
  if (existingReq) {
    return existingReq;
  }

  const requestPromise = fetchCourseStructureFromNetwork(courseSlug, academicYear).finally(() => {
    inflightStructureRequests.delete(inflightKey);
  });
  inflightStructureRequests.set(inflightKey, requestPromise);
  return requestPromise;
}

function registerStructureInCache(
  courseSlug: string,
  structData: CourseStructureData,
  academicYear?: number
): void {
  void setCachedCourseStructure(courseSlug, structData, academicYear);
  const rootSlug = structData.slug;
  if (rootSlug && rootSlug.toLowerCase() !== courseSlug.toLowerCase()) {
    setSyncMemoryCourseStructure(rootSlug, structData, academicYear);
  }
  for (const sc of structData.sub_courses || []) {
    const scSlug = sc.slug || sc.filename;
    if (scSlug && scSlug.toLowerCase() !== courseSlug.toLowerCase()) {
      setSyncMemoryCourseStructure(scSlug, structData, academicYear);
    }
  }
}

async function fetchCourseStructureFromNetwork(
  courseSlug: string,
  academicYear?: number
): Promise<CourseStructureData> {
  // 1. Try serverless backend API first (/api/course-v2/:slug/structure)
  try {
    if (typeof window !== 'undefined') {
      const qs = academicYear !== undefined && academicYear !== null ? `?year=${academicYear}` : '';
      const res = await fetch(toApiUrl(`/api/course-v2/${encodeURIComponent(courseSlug)}/structure${qs}`));
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.course) {
          const structData: CourseStructureData = {
            id: json.course.id,
            title: json.course.title,
            subject: json.course.subject || json.course.title,
            subject_code: json.course.metadata?.subject_code || json.course.slug,
            slug: json.course.slug,
            metadata: json.course.metadata,
            academic_year: json.academic_year ?? academicYear,
            sub_courses: json.sub_courses || [],
            units: json.units || [],
            raw_subcourses: json.raw_subcourses || []
          };
          registerStructureInCache(courseSlug, structData, academicYear);
          return structData;
        }
      }
    }
  } catch (_e) {}

  // 2. Direct Supabase query fallback
  let { data: c } = await supabase
    .from('courses')
    .select('id, title, subject, slug, is_global, img_url, metadata')
    .eq('slug', courseSlug)
    .limit(1).maybeSingle();

  if (!c) {
    const { data: cAlt } = await supabase
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .ilike('slug', courseSlug)
      .limit(1).maybeSingle();
    c = cAlt;
  }

  if (!c) {
    const { data: cById } = await supabase
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .eq('id', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseSlug) ? courseSlug : '00000000-0000-0000-0000-000000000000')
      .limit(1).maybeSingle();
    c = cById;
  }

  if (!c) {
    throw new Error(`Course not found: ${courseSlug}`);
  }

  // 2. Identify the Master Code to find all siblings (acting as subcourses)
  const masterCode = c.metadata?.parent_subject_code || c.metadata?.subject_code || c.slug;

  // 3. Fetch all courses that belong to this Master Code
  const { data: relatedCourses, error: relErr } = await supabase
    .from('courses')
    .select('id, title, subject, slug, is_global, img_url, metadata')
    .or(`slug.eq.${masterCode},metadata->>parent_subject_code.eq.${masterCode}`)
    .order('slug');

  const coursesList = (relatedCourses && relatedCourses.length > 0) ? relatedCourses : [c];
  const courseIds = coursesList.map(rc => rc.id);

  // 4. Fetch lightweight modules & lessons (excludes multi-MB lesson metadata payloads)
  const { data: allMods, error: modErr } = await supabase
    .from('modules')
    .select(SLIM_STRUCTURE_MODULES_SELECT)
    .in('course_id', courseIds)
    .order('order_index');

  if (modErr) {
    console.error('Failed to fetch modules:', modErr);
  }

  const modulesList = allMods || [];

  const legacySubjectCode = c.metadata?.parent_subject_code || c.metadata?.subject_code || c.slug;

  const mapUnits = (rawModules: any[]): UnitStructureSummary[] => {
    return (rawModules || [])
      .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
      .map((m: any) => {
        const rawUnitCode = (m.slug || '').split('_').pop() || '';
        const lessons: LessonStructureSummary[] = (m.lessons || [])
          .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
          .map((l: any) => mapStructureLesson(l));

        return {
          id: m.id,
          unit_name: m.title || 'الوحدة',
          unit_code: rawUnitCode,
          order_index: m.order_index ?? 0,
          lessons: lessons
        };
      });
  };

  // Group modules into their respective courses
  const scs: SubcourseStructureSummary[] = coursesList.map(rc => {
    const mods = modulesList.filter(m => m.course_id === rc.id);
    return {
      id: rc.id,
      filename: rc.slug || rc.id,
      slug: rc.slug || rc.id,
      title: rc.title,
      subject: rc.subject || c.subject,
      subject_code: rc.metadata?.subject_code || rc.slug,
      metadata: rc.metadata,
      units: mapUnits(mods)
    };
  });

  const formattedSubcourses = scs.map(sc => ({
    id: sc.id,
    filename: sc.slug || sc.id,
    slug: sc.slug || sc.id,
    title: sc.title || c.title,
    subject: sc.title || c.subject,
    subject_code: sc.metadata?.subject_code || sc.slug
  }));

  const firstSubcourse = scs?.[0];
  const units = firstSubcourse ? firstSubcourse.units : [];

  const resultStructure: CourseStructureData = {
    id: c.id,
    title: c.title,
    subject: c.subject,
    subject_code: legacySubjectCode,
    slug: c.slug,
    metadata: c.metadata,
    academic_year: academicYear,
    sub_courses: formattedSubcourses,
    units: units,
    raw_subcourses: scs
  };

  registerStructureInCache(courseSlug, resultStructure, academicYear);
  return resultStructure;
}

/**
 * Fetch simulations linked to a lesson (from lesson_simulations + activities external_simulator).
 * Returns an empty array if the tables don't exist yet (migration not applied).
 */
async function fetchLessonSimulations(lessonId: string): Promise<any[]> {
  const sims: any[] = [];
  try {
    const { data: simRows } = await supabase
      .from('lesson_simulations')
      .select('simulations(*)')
      .eq('lesson_id', lessonId)
      .order('order_index', { ascending: true });
    sims.push(...(simRows || []).map((r: any) => r.simulations).filter(Boolean));

    const { data: actRows } = await supabase
      .from('activities')
      .select('*, activity_types(name)')
      .eq('parent_type', 'lesson')
      .eq('parent_id', lessonId)
      .order('order_index', { ascending: true });
    sims.push(
      ...(actRows || [])
        .filter((a: any) => a.activity_types?.name === 'external_simulator' && a.data)
        .map((a: any) => a.data)
    );
  } catch (_err) {
    // tables may not exist yet — ignore
  }
  return sims;
}

/**
 * Namespace a lesson cache key by academic year.
 * MANDATORY: without the year a lesson version from one year can be served in another.
 * `undefined` → the legacy `na` bucket, so year-less callers keep today's behaviour.
 */
function lessonCacheKey(lessonId: string, academicYear?: number): string {
  return `${academicYear ?? 'na'}:${lessonId}`;
}

/**
 * 2. Fetch full lesson activity data on-demand (Lazy-loaded upon opening a lesson)
 * Fetches full metadata (questions, flashcards, edu games, slides, classrooms, html, etc.)
 * for ONLY the requested lesson. Cached in persistent CacheStorage for instant subsequent renders.
 *
 * @param academicYear optional year pin (`?year=`); every cache tier is year-namespaced.
 */
export async function fetchLessonData(
  lessonId: string,
  context?: {
    subject_code?: string;
    subject_name?: string;
    unit_code?: string;
    unit_name?: string;
    course_slug?: string;
    htmlfolder?: string;
  },
  academicYear?: number
): Promise<LessonActivityData> {
  if (!lessonId) {
    throw new Error('Lesson ID is required');
  }

  // Tier 1 & 2: Return from memory or persistent storage cache if available
  const memKey = lessonCacheKey(lessonId, academicYear);
  if (lessonCache.has(memKey)) {
    const cached = lessonCache.get(memKey)!;
    return {
      ...cached,
      ...context,
      subject_code: context?.subject_code || cached.subject_code,
      unit_code: context?.unit_code || cached.unit_code,
      htmlfolder: context?.htmlfolder || cached.htmlfolder
    };
  }

  const storedLesson = await getCachedLessonActivity(lessonId, academicYear);
  if (storedLesson) {
    lessonCache.set(memKey, storedLesson);
    return {
      ...storedLesson,
      ...context,
      subject_code: context?.subject_code || storedLesson.subject_code,
      unit_code: context?.unit_code || storedLesson.unit_code,
      htmlfolder: context?.htmlfolder || storedLesson.htmlfolder
    };
  }

  // 1. Try serverless backend API first (/api/course-v2/lessons/:id)
  try {
    if (typeof window !== 'undefined') {
      const qs = academicYear !== undefined && academicYear !== null ? `?year=${academicYear}` : '';
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => { try { controller.abort(); } catch {} }, 15000) : null;
      try {
        const res = await fetch(
          toApiUrl(`/api/course-v2/lessons/${encodeURIComponent(lessonId)}${qs}`),
          controller ? { signal: controller.signal } : undefined
        );
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.lesson) {
            const fullData = { ...json.lesson, ...context };
            const sims = await fetchLessonSimulations(json.lesson.id || lessonId);
            if (sims.length > 0) fullData.simulations = sims;
            lessonCache.set(memKey, fullData);
            if (json.lesson.id && json.lesson.id !== lessonId) {
              lessonCache.set(lessonCacheKey(json.lesson.id, academicYear), fullData);
            }
            setCachedLessonActivity(lessonId, fullData, academicYear);
            return fullData;
          }
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  } catch (_e) {}

  // 2. Fetch full lesson data from Supabase fallback
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lessonId);
  let query = supabase.from('lessons').select('*');
  if (isUUID) {
    query = query.eq('id', lessonId);
  } else {
    query = query.or(`slug.eq.${lessonId},id.eq.${lessonId}`);
  }

  const { data: lesson, error } = await query.limit(1).maybeSingle();

  if (error || !lesson) {
    console.warn(`Lesson ${lessonId} not found in DB, using fallback structure`);
    const fallback: LessonActivityData = {
      lesson_code: lessonId,
      lesson_name: 'الدرس',
      subject_code: context?.subject_code,
      subject_name: context?.subject_name,
      unit_code: context?.unit_code,
      unit_name: context?.unit_name,
      htmlfolder: context?.htmlfolder,
      start_page: 1,
      end_page: 5,
      html_file_enabled: false,
      html_view_enabled: false
    };
    return fallback;
  }

  const rawLessonCode = (lesson.slug || '').split('_').pop() || '';
  const ad = lesson.metadata?.activity_data || {};
  const meta = lesson.metadata || {};

  const rawLessonHtml = meta.lesson_html || ad.lesson_html || meta.html_url || '';
  const explicitFlag = meta.html_file_enabled !== undefined ? meta.html_file_enabled : ad.html_file_enabled;
  const isHtmlEnabledFlag = explicitFlag !== undefined
    ? (!isHtmlDisabled(explicitFlag) && isHtmlEnabled(explicitFlag))
    : Boolean(rawLessonHtml);
  const lessonHtml = isHtmlEnabledFlag ? rawLessonHtml : '';

  const mergedClassrooms = mergeLessonClassrooms(ad, meta, lesson);

  const fullLessonData: LessonActivityData = {
    ...meta,
    lesson_code: rawLessonCode || ad.lesson_code || meta.lesson_code || '',
    lesson_name: lesson.title || ad.lesson_name || meta.lesson_name || 'الدرس',
    subject_code: context?.subject_code || ad.subject_code || meta.subject_code || '',
    subject_name: context?.subject_name || ad.subject_name || meta.subject_name || '',
    unit_code: context?.unit_code || ad.unit_code || meta.unit_code || '',
    unit_name: context?.unit_name || ad.unit_name || meta.unit_name || '',
    start_page: lesson.start_page || meta.start_page || ad.start_page || 1,
    end_page: lesson.end_page || meta.end_page || ad.end_page || 5,
    youtube_resources: ad.youtube_resources || meta.youtube_resources || meta.videos || [],
    html_file_enabled: isHtmlEnabledFlag,
    html_view_enabled: isHtmlEnabledFlag,
    lesson_html: lessonHtml,
    htmlfolder: context?.htmlfolder || meta.htmlfolder || ad.htmlfolder || '',
    classrooms: mergedClassrooms.classrooms,
    classroomsid: mergedClassrooms.classroomsid,
    classroom: ad.classroom || meta.classroom || null,
    classroom_id: ad.classroom_id || meta.classroom_id || null,
    content_pages: ad.content_pages || meta.content_pages || [],
    flashcards: ad.flashcards || meta.flashcards || [],
    edu_games: ad.edu_games || meta.edu_games || [],
    simulation: ad.simulation || meta.simulation || null,
    simulations: ad.simulations || meta.simulations || [],
    practices: ad.practices || meta.practices || [],
    questions: ad.questions || meta.questions || [],
    test: ad.test || meta.test || null,
    generated_video: ad.generated_video || meta.generated_video || null,
    slides: ad.slides || meta.slides || [],
    challenges: ad.challenges || meta.challenges || [],
  };

  // Fetch simulations linked to this lesson (simulations catalog & activities)
  if (lesson.id) {
    const sims = await fetchLessonSimulations(lesson.id);
    if (sims.length > 0) fullLessonData.simulations = sims;
  }

  // Cache in memory & persistent storage (year-namespaced)
  lessonCache.set(memKey, fullLessonData);
  setCachedLessonActivity(lessonId, fullLessonData, academicYear);
  if (lesson.id && lesson.id !== lessonId) {
    lessonCache.set(lessonCacheKey(lesson.id, academicYear), fullLessonData);
    setCachedLessonActivity(lesson.id, fullLessonData, academicYear);
  }

  return fullLessonData;
}

/**
 * Preload lesson data into cache in background (e.g. for next/previous lesson)
 */
export function preloadLessonData(
  lessonId: string,
  context?: {
    subject_code?: string;
    subject_name?: string;
    unit_code?: string;
    unit_name?: string;
    course_slug?: string;
    htmlfolder?: string;
  },
  academicYear?: number
) {
  if (!lessonId || lessonCache.has(lessonCacheKey(lessonId, academicYear))) return;
  fetchLessonData(lessonId, context, academicYear).catch(() => {});
}

const prefetchedCourses = new Set<string>();

/**
 * Prefetches course structure silently on hover/touch for instant Mobile navigation.
 */
export function preloadCourseStructure(courseSlug?: string | null, academicYear?: number) {
  const clean = (courseSlug || '').trim();
  if (!clean) return;
  const key = `${clean}:${academicYear ?? 'active'}`;
  if (prefetchedCourses.has(key)) return;
  prefetchedCourses.add(key);
  fetchCourseStructure(clean, academicYear).catch(() => {
    prefetchedCourses.delete(key);
  });
}

/**
 * Clear the lesson cache (e.g. on full course reload).
 * @param academicYear when given, only that year's keys are removed; omitted → clear all.
 */
export function clearLessonCache(academicYear?: number) {
  if (academicYear === undefined || academicYear === null) {
    lessonCache.clear();
    return;
  }
  const prefix = `${academicYear}:`;
  for (const key of Array.from(lessonCache.keys())) {
    if (key.startsWith(prefix)) lessonCache.delete(key);
  }
}

/**
 * Backwards compatibility alias
 */
export const fetchCourseFromSupabase = fetchCourseStructure;

// ══════════════════════════════════════════════════════════════
// Course Flashcards & Questions Types and Helper (OpenLesson / Process)
// ══════════════════════════════════════════════════════════════

export interface ProcessedFlashcard {
  id: string;
  front: string;
  back: string;
  termAr?: string;
  termEn?: string;
  definition?: string;
  example?: string;
  hint?: string;
  card_type?: string;
  unit_code: string;
  unit_name: string;
  lesson_code: string;
  lesson_name: string;
  lesson_id: string;
  is_completed?: boolean;
}

export interface ProcessedQuestion {
  id: string;
  question: string;
  type: string;
  options: string[];
  correctAnswer?: any;
  explanation?: string;
  modelAnswer?: string;
  difficulty?: string;
  category: string;
  unit_code: string;
  unit_name: string;
  lesson_code: string;
  lesson_name: string;
  lesson_id: string;
  is_completed?: boolean;
}

export interface CourseFlashcardsAndQuestionsResponse {
  success: boolean;
  mode: string;
  course: {
    id: string;
    title: string;
    subject: string;
    subject_code: string;
    slug: string;
    metadata?: any;
  };
  stats: {
    total_units: number;
    total_lessons: number;
    completed_lessons?: number;
    total_flashcards: number;
    completed_flashcards?: number;
    total_questions: number;
    completed_questions?: number;
    lessons_with_flashcards: number;
    lessons_with_questions: number;
    question_types: Record<string, number>;
  };
  flashcards: ProcessedFlashcard[];
  questions: ProcessedQuestion[];
  units?: Array<{
    id: string;
    unit_name: string;
    unit_code: string;
    order_index: number;
    lessons_count: number;
    lessons: Array<{
      lesson_id: string;
      lesson_code: string;
      lesson_name: string;
      order_index: number;
      start_page: number;
      end_page: number;
      flashcard_count: number;
      question_count: number;
      has_flashcards: boolean;
      has_questions: boolean;
      flashcards: ProcessedFlashcard[];
      questions: ProcessedQuestion[];
    }>;
  }>;
}

/**
 * Fetch all flashcards and questions for all lessons in a course,
 * structured for openlesson interactive view or aggregated process study.
 */
export async function fetchCourseFlashcardsAndQuestions(
  courseSlugOrId: string,
  options?: {
    mode?: 'all' | 'process' | 'openlesson' | 'flat' | 'grouped';
    type?: 'all' | 'flashcards' | 'questions';
    unitCode?: string;
    lessonCode?: string;
    search?: string;
  }
): Promise<CourseFlashcardsAndQuestionsResponse | null> {
  const params = new URLSearchParams();
  if (options?.mode) params.set('mode', options.mode);
  if (options?.type) params.set('type', options.type);
  if (options?.unitCode) params.set('unit_code', options.unitCode);
  if (options?.lessonCode) params.set('lesson_code', options.lessonCode);
  if (options?.search) params.set('search', options.search);

  const queryStr = params.toString() ? `?${params.toString()}` : '';

  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(toApiUrl(`/api/course-v2/${encodeURIComponent(courseSlugOrId)}/flashcards-questions${queryStr}`));
      if (res.ok) {
        return await res.json();
      }
    }
  } catch (_e) {}

  return null;
}
