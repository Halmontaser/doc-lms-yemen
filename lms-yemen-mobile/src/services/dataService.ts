import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { MOCK_COURSE, MOCK_LESSON_ACTIVITIES, Course, LessonActivity } from '../data/mockCourse';
import { REAL_PHY10, findRealLesson } from '../data/realPhy10';
import { apiRequest } from './apiClient';
import { getSubjectEmoji } from '../theme/icons';

const COURSES_CACHE_KEY = 'lms_mobile_courses_cache_v1';
const STRUCTURE_CACHE_PREFIX = 'lms_mobile_course_struct_v1:';

export type DataSource = 'live' | 'cache' | 'mock';

export interface LoadResult<T> {
  data: T;
  source: DataSource;
  error?: string;
}

export interface MobileCourseSummary {
  id: string;
  slug: string;
  title: string;
  grade: string;
  subject: string;
  emoji: string;
  tint: string;
  progress: number;
  lessonsCount: number;
  unitsCount?: number;
}

const FALLBACK_COURSES: MobileCourseSummary[] = [
  { id: 'phy10', slug: 'phy10', title: 'الفيزياء — الصف العاشر', grade: 'الأول ثانوي', subject: 'الفيزياء', emoji: '⚛️', tint: 'rgba(14,165,233,0.16)', progress: 62, lessonsCount: 24, unitsCount: 6 },
  { id: 'chem10', slug: 'chem10', title: 'الكيمياء — الصف العاشر', grade: 'الأول ثانوي', subject: 'الكيمياء', emoji: '🧪', tint: 'rgba(16,185,129,0.16)', progress: 45, lessonsCount: 18, unitsCount: 5 },
  { id: 'math10', slug: 'math10', title: 'الرياضيات — الصف العاشر', grade: 'الأول ثانوي', subject: 'الرياضيات', emoji: '🔢', tint: 'rgba(251,191,36,0.16)', progress: 38, lessonsCount: 22, unitsCount: 6 },
  { id: 'bio10', slug: 'bio10', title: 'الأحياء — الصف العاشر', grade: 'الأول ثانوي', subject: 'الأحياء', emoji: '🧬', tint: 'rgba(167,139,250,0.16)', progress: 25, lessonsCount: 16, unitsCount: 4 },
];

const SUBJECT_TINTS = [
  'rgba(14,165,233,0.16)',
  'rgba(16,185,129,0.16)',
  'rgba(251,191,36,0.16)',
  'rgba(167,139,250,0.16)',
  'rgba(244,63,94,0.16)',
];

function mapApiCourse(raw: any, index: number): MobileCourseSummary {
  const title = String(raw.title || raw.name || 'مقرر دراسي');
  const subject = String(raw.subject || title.split('—')[0]?.trim() || 'العلوم');
  const slug = String(raw.slug || raw.id || `course-${index}`);
  return {
    id: String(raw.id || slug),
    slug,
    title,
    grade: String(raw.grade || raw.grade_name || 'عام'),
    subject,
    emoji: raw.emoji || getSubjectEmoji(subject),
    tint: raw.tint || SUBJECT_TINTS[index % SUBJECT_TINTS.length],
    progress: Number(raw.progress ?? 0),
    lessonsCount: Number(raw.lessons_count ?? raw.lessonsCount ?? 0),
    unitsCount: Number(raw.units_count ?? raw.unitsCount ?? 0) || undefined,
  };
}

export async function loadCourses(opts?: { search?: string }): Promise<LoadResult<MobileCourseSummary[]>> {
  const q = opts?.search ? `?limit=40&search=${encodeURIComponent(opts.search)}` : '?limit=40';
  const apiRes = await apiRequest<any>(`/api/search/courses${q}`, { method: 'GET' });

  if (apiRes.ok && Array.isArray(apiRes.data?.data) && apiRes.data.data.length > 0) {
    const mapped = apiRes.data.data.map(mapApiCourse);
    await AsyncStorage.setItem(COURSES_CACHE_KEY, JSON.stringify(mapped)).catch(() => {});
    return { data: mapped, source: 'live' };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('id, slug, title, grade, emoji, tint, progress, lessons_count')
        .order('title');
      if (!error && data && data.length > 0) {
        const mapped = data.map(mapApiCourse);
        await AsyncStorage.setItem(COURSES_CACHE_KEY, JSON.stringify(mapped)).catch(() => {});
        return { data: mapped, source: 'live' };
      }
    } catch {}
  }

  try {
    const cached = await AsyncStorage.getItem(COURSES_CACHE_KEY);
    if (cached) {
      return {
        data: JSON.parse(cached) as MobileCourseSummary[],
        source: 'cache',
        error: apiRes.error,
      };
    }
  } catch {}

  return { data: FALLBACK_COURSES, source: 'mock', error: apiRes.error };
}

export async function loadCourseStructure(slug: string): Promise<LoadResult<Course>> {
  const safeSlug = slug || 'phy10';
  const apiRes = await apiRequest<any>(`/api/course-v2/${encodeURIComponent(safeSlug)}/structure`, {
    method: 'GET',
    auth: false,
  });

  if (apiRes.ok && apiRes.data) {
    const payload = apiRes.data.course || apiRes.data;
    const rawUnits: any[] = Array.isArray(apiRes.data.units)
      ? apiRes.data.units
      : Array.isArray(payload.units)
      ? payload.units
      : [];

    if (rawUnits.length > 0) {
      const mapped: Course = {
        id: String(payload.slug || payload.id || safeSlug),
        title: String(payload.title || payload.name || MOCK_COURSE.title),
        grade: String(payload.grade || payload.grade_name || 'المنهج اليمني'),
        emoji: getSubjectEmoji(String(payload.subject || payload.title || '')),
        tint: 'rgba(14,165,233,0.16)',
        progress: Number(payload.progress ?? 0),
        lessonsCount: rawUnits.reduce((sum, u) => sum + (Array.isArray(u.lessons) ? u.lessons.length : 0), 0),
        units: rawUnits.map((u, ui) => ({
          id: String(u.id || u.unit_code || u.code || `u${ui + 1}`),
          title: String(u.unit_name || u.title || u.name || `الوحدة ${ui + 1}`),
          lessons: Array.isArray(u.lessons)
            ? u.lessons.map((l: any, li: number) => ({
                id: String(l.id || l.lesson_code || l.code || `${safeSlug}-u${ui + 1}-l${li + 1}`),
                title: String(l.lesson_name || l.title || l.name || `الدرس ${li + 1}`),
                duration: String(
                  l.start_page && l.end_page
                    ? `ص ${l.start_page}–${l.end_page}`
                    : l.duration || 'درس تفاعلي'
                ),
                status: l.status === 'done' ? 'done' : l.status === 'locked' ? 'locked' : 'current',
                progress: Number(l.progress ?? 0),
              }))
            : [],
        })),
      };
      await AsyncStorage.setItem(`${STRUCTURE_CACHE_PREFIX}${safeSlug}`, JSON.stringify(mapped)).catch(() => {});
      return { data: mapped, source: 'live' };
    }
  }

  try {
    const cached = await AsyncStorage.getItem(`${STRUCTURE_CACHE_PREFIX}${safeSlug}`);
    if (cached) return { data: JSON.parse(cached) as Course, source: 'cache', error: apiRes.error };
  } catch {}

  return { data: MOCK_COURSE, source: 'mock', error: apiRes.error };
}

export async function fetchCourses(): Promise<any[]> {
  const res = await loadCourses();
  return res.data;
}

export async function fetchCourseDetail(slug: string): Promise<any> {
  const res = await loadCourseStructure(slug);
  return res.data;
}

export async function fetchLessonActivities(lessonId: string): Promise<LessonActivity[]> {
  if (!isSupabaseConfigured) return MOCK_LESSON_ACTIVITIES;
  try {
    const { data, error } = await supabase!
      .from('lesson_activities')
      .select('id, type, phase, title, meta, emoji, tint, locked, hidden')
      .eq('lesson_id', lessonId)
      .order('sort_order');
    if (error || !data || data.length === 0) return MOCK_LESSON_ACTIVITIES;
    return data as LessonActivity[];
  } catch {
    return MOCK_LESSON_ACTIVITIES;
  }
}

export function getRealLessonMeta(lessonId: string) {
  const lesson = findRealLesson(lessonId);
  return lesson || null;
}

export { REAL_PHY10, MOCK_COURSE, MOCK_LESSON_ACTIVITIES };
