import { aiClient } from '../../services/aiClient';
import type { CourseLessonContext } from './deeptutor-types';
import { getLessonScopeKey } from './deeptutor-scope';

export interface LoadedPracticeQuestion {
  id?: string;
  question?: string;
  question_text?: string;
  options?: any[];
  correct_index?: number;
  correct_answer?: string;
  hint?: string;
  explanation?: string;
  __generated?: boolean;
}

const CACHE_PREFIX = 'deeptutor_ai_practice_v2_';

/** v1 keys were keyed only by the cleaned lesson_code ("l1") → shared across courses; purge them. */
function purgeLegacyPracticeCache() {
  try {
    if (typeof sessionStorage === 'undefined') return;
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('deeptutor_ai_practice_v1_')) sessionStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

function readCache(key: string): LoadedPracticeQuestion[] | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length > 0 ? arr : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, arr: LoadedPracticeQuestion[]) {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, JSON.stringify(arr));
  } catch {
    /* ignore */
  }
}

/**
 * Load lesson practice questions:
 *   1) the lesson's own questions (courseData.questions, real data)
 *   2) the official question bank (GET /api/ai/practice/questions)
 *   3) otherwise AI-generated MCQs (POST /api/ai/practice/generate, cached per lesson in sessionStorage)
 *   4) otherwise [] — callers show an empty state (NO template questions)
 */
export async function loadLessonPracticeQuestions(courseData?: CourseLessonContext, count = 5): Promise<LoadedPracticeQuestion[]> {
  purgeLegacyPracticeCache();
  const courseSlug = courseData?.subject_code;
  if (!courseSlug) return [];

  const lessonQs = (courseData as any)?.questions;
  if (Array.isArray(lessonQs) && lessonQs.length > 0) return lessonQs;

  try {
    const res = await aiClient.getPracticeQuestions({
      courseSlug,
      unitCode: courseData?.unit_code,
      lessonCode: courseData?.lesson_code,
    });
    const bank = (res as any)?.data?.questions;
    if (res.ok && Array.isArray(bank) && bank.length > 0) return bank;
  } catch {
    /* fall through to AI generation */
  }

  let scopeKey = 'general';
  try { scopeKey = getLessonScopeKey(courseData); } catch { scopeKey = courseSlug; }
  const cacheKey = CACHE_PREFIX + scopeKey;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  try {
    const gen = await aiClient.generatePracticeQuestions({
      courseSlug,
      unitCode: courseData?.unit_code,
      lessonCode: courseData?.lesson_code,
      lessonName: courseData?.lesson_name,
      lessonId: (courseData as any)?.id,
      count,
    });
    const list = (gen as any)?.data?.questions;
    if (gen.ok && Array.isArray(list) && list.length > 0) {
      const arr = list.map((q: any) => ({ ...q, __generated: true }));
      writeCache(cacheKey, arr);
      return arr;
    }
  } catch {
    /* fall through */
  }

  return [];
}
