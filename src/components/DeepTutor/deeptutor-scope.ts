import type { CourseLessonContext } from './deeptutor-types';

/**
 * Collision-free key for the current course → unit → lesson route.
 * NOTE: courseData.lesson_code / unit_code are CLEANED to short local codes
 * (e.g. 'l1' / 'u1') that repeat in EVERY course — never use them alone as a cache key.
 */
export function getLessonScopeKey(courseData?: CourseLessonContext): string {
  const c = courseData as any;
  const course = String(c?.course_slug || '').trim() || String(c?.subject_code || '').trim();
  const subject = String(c?.subject_code || '').trim();
  const unit = String(courseData?.unit_code || '').trim();
  const lesson = String(courseData?.lesson_code || '').trim();
  // include subject_code too when it differs from course_slug (extra disambiguation)
  return [course, subject && subject !== course ? subject : '', unit, lesson].filter(Boolean).join('::') || 'general';
}
