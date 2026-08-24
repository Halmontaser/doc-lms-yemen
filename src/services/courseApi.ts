import { supabase } from '../lib/supabase';
import type { LessonActivityData } from '../components/LessonActivityViewer';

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
  sub_courses: Array<{ filename: string; subject: string; subject_code: string; id?: string; slug?: string }>;
  units: UnitStructureSummary[];
  raw_subcourses: SubcourseStructureSummary[];
}

// In-memory cache for on-demand loaded lesson activity data
export const lessonCache = new Map<string, LessonActivityData>();

/**
 * 1. Fetch lightweight course structure (Navigation Skeleton)
 * Loads only course metadata, subcourses, units, and lightweight lesson summaries.
 * Avoids pulling heavy activity_data / questions / multimedia upfront.
 */
export async function fetchCourseStructure(courseSlug: string): Promise<CourseStructureData> {
  // 1. Try serverless backend API first (/api/course-v2/:slug/structure)
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(`/api/course-v2/${encodeURIComponent(courseSlug)}/structure`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.course) {
          return {
            id: json.course.id,
            title: json.course.title,
            subject: json.course.subject || json.course.title,
            subject_code: json.course.metadata?.subject_code || json.course.slug,
            slug: json.course.slug,
            metadata: json.course.metadata,
            sub_courses: json.sub_courses || [],
            units: json.units || [],
            raw_subcourses: json.raw_subcourses || []
          };
        }
      }
    }
  } catch (_e) {}

  // 2. Direct Supabase query fallback
  let { data: c } = await supabase
    .from('courses')
    .select('id, title, subject, slug, is_global, img_url, metadata')
    .eq('slug', courseSlug)
    .maybeSingle();

  if (!c) {
    const { data: cAlt } = await supabase
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .ilike('slug', courseSlug)
      .maybeSingle();
    c = cAlt;
  }

  if (!c) {
    const { data: cById } = await supabase
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .eq('id', courseSlug)
      .maybeSingle();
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

  // 4. Fetch lightweight modules & lessons
  const { data: allMods, error: modErr } = await supabase
    .from('modules')
    .select('id, course_id, title, slug, order_index, lessons(id, module_id, title, slug, order_index, metadata)')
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
          .map((l: any) => {
            const rawLessonCode = (l.slug || l.metadata?.lesson_code || '').split('_').pop() || '';
            const startPage = l.metadata?.start_page || l.metadata?.activity_data?.start_page || 1;
            const endPage = l.metadata?.end_page || l.metadata?.activity_data?.end_page || 5;

            return {
              id: l.id,
              lesson_name: l.title || l.metadata?.activity_data?.lesson_name || 'درس',
              lesson_code: rawLessonCode || '',
              start_page: startPage,
              end_page: endPage,
              order_index: l.order_index ?? 0,
            };
          });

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

  return {
    id: c.id,
    title: c.title,
    subject: c.subject,
    subject_code: legacySubjectCode,
    slug: c.slug,
    metadata: c.metadata,
    sub_courses: formattedSubcourses,
    units: units,
    raw_subcourses: scs
  };
}

/**
 * 2. Fetch full lesson activity data on-demand (Lazy-loaded upon opening a lesson)
 * Fetches full metadata (questions, flashcards, edu games, slides, classrooms, html, etc.)
 * for ONLY the requested lesson. Cached in memory for instant subsequent renders.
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
  }
): Promise<LessonActivityData> {
  if (!lessonId) {
    throw new Error('Lesson ID is required');
  }

  // Return from memory cache if available
  if (lessonCache.has(lessonId)) {
    const cached = lessonCache.get(lessonId)!;
    return {
      ...cached,
      ...context,
      subject_code: context?.subject_code || cached.subject_code,
      unit_code: context?.unit_code || cached.unit_code,
      htmlfolder: context?.htmlfolder || cached.htmlfolder
    };
  }

  // 1. Try serverless backend API first (/api/course-v2/lessons/:id)
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(`/api/course-v2/lessons/${encodeURIComponent(lessonId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.lesson) {
          const fullData = { ...json.lesson, ...context };
          lessonCache.set(lessonId, fullData);
          if (json.lesson.id && json.lesson.id !== lessonId) {
            lessonCache.set(json.lesson.id, fullData);
          }
          return fullData;
        }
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

  const { data: lesson, error } = await query.maybeSingle();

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
      html_file_enabled: true,
      html_view_enabled: true
    };
    return fallback;
  }

  const rawLessonCode = (lesson.slug || '').split('_').pop() || '';
  const ad = lesson.metadata?.activity_data || {};
  const meta = lesson.metadata || {};

  const fullLessonData: LessonActivityData = {
    lesson_code: rawLessonCode || ad.lesson_code || meta.lesson_code || '',
    lesson_name: lesson.title || ad.lesson_name || meta.lesson_name || 'الدرس',
    subject_code: context?.subject_code || ad.subject_code || meta.subject_code || '',
    subject_name: context?.subject_name || ad.subject_name || meta.subject_name || '',
    unit_code: context?.unit_code || ad.unit_code || meta.unit_code || '',
    unit_name: context?.unit_name || ad.unit_name || meta.unit_name || '',
    start_page: lesson.start_page || meta.start_page || ad.start_page || 1,
    end_page: lesson.end_page || meta.end_page || ad.end_page || 5,
    youtube_resources: ad.youtube_resources || meta.youtube_resources || meta.videos || [],
    html_file_enabled: meta.html_file_enabled ?? ad.html_file_enabled ?? true,
    html_view_enabled: meta.html_view_enabled ?? ad.html_view_enabled ?? true,
    lesson_html: lesson.html_url || meta.lesson_html || ad.lesson_html || meta.html_url || '',
    htmlfolder: context?.htmlfolder || meta.htmlfolder || ad.htmlfolder || '',
    classrooms: ad.classrooms || meta.classrooms || lesson.classrooms || [],
    classroomsid: ad.classroomsid || meta.classroomsid || lesson.classroomsid || [],
    classroom: ad.classroom || meta.classroom || null,
    classroom_id: ad.classroom_id || meta.classroom_id || null,
    content_pages: ad.content_pages || meta.content_pages || [],
    flashcards: ad.flashcards || meta.flashcards || [],
    edu_games: ad.edu_games || meta.edu_games || [],
    simulation: ad.simulation || meta.simulation || null,
    practices: ad.practices || meta.practices || [],
    questions: ad.questions || meta.questions || [],
    test: ad.test || meta.test || null,
    generated_video: ad.generated_video || meta.generated_video || null,
    slides: ad.slides || meta.slides || [],
    challenges: ad.challenges || meta.challenges || [],
    ...meta
  };

  // Cache in memory
  lessonCache.set(lessonId, fullLessonData);
  if (lesson.id && lesson.id !== lessonId) {
    lessonCache.set(lesson.id, fullLessonData);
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
  }
) {
  if (!lessonId || lessonCache.has(lessonId)) return;
  fetchLessonData(lessonId, context).catch(() => {});
}

/**
 * Clear the lesson cache (e.g. on full course reload)
 */
export function clearLessonCache() {
  lessonCache.clear();
}

/**
 * Backwards compatibility alias
 */
export const fetchCourseFromSupabase = fetchCourseStructure;
