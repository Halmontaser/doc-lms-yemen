import type {
  CourseStructureData,
  LessonStructureSummary,
  UnitStructureSummary
} from '../services/courseApi';
import type { SelectedUnitContext } from '../components/DeepTutor/deeptutor-types';
import { cleanLessonCode, cleanUnitCode } from './utils';

export function buildCourseDeepTutorContexts(
  courseData: Pick<CourseStructureData, 'id' | 'slug' | 'title' | 'subject' | 'subject_code'>,
  units: UnitStructureSummary[],
  activeSubcourseSlug?: string | null
): SelectedUnitContext[] {
  const courseSlug = activeSubcourseSlug || courseData.slug || courseData.id || '';
  const subjectCode = courseData.subject_code || courseSlug;
  const subjectName = courseData.subject || courseData.title || 'المقرر';

  return units
    .filter(u => (u.lessons?.length ?? 0) > 0)
    .map((u, uIdx) => ({
      course_id: String(courseData.id || courseSlug),
      course_slug: String(courseSlug),
      subject_name: String(subjectName),
      subject_code: String(subjectCode),
      unit_name: u.unit_name || `الوحدة ${uIdx + 1}`,
      unit_code: cleanUnitCode(u.unit_code || `u${uIdx + 1}`),
      unit_id: String(u.id || u.unit_code || `u${uIdx + 1}`),
      lessons: (u.lessons || []).map((l, lIdx) => ({
        lesson_name: l.lesson_name || `الدرس ${lIdx + 1}`,
        lesson_code: cleanLessonCode(l.lesson_code || `l${lIdx + 1}`),
        lesson_id: String(l.id || l.lesson_code || `l${lIdx + 1}`)
      }))
    }));
}

export interface RecommendedLessonCandidate {
  uIdx: number;
  lIdx: number;
  unit: UnitStructureSummary;
  lesson: LessonStructureSummary;
  mastery: number;
  reason: 'weak' | 'next';
}

export function findNextRecommendedLesson(
  units: UnitStructureSummary[],
  isCompleted: (lesson: LessonStructureSummary) => boolean,
  getMastery: (lessonCode: string) => number
): RecommendedLessonCandidate | null {
  let weakestInProgress: RecommendedLessonCandidate | null = null;
  let firstIncomplete: RecommendedLessonCandidate | null = null;

  units.forEach((unit, uIdx) => {
    (unit.lessons || []).forEach((lesson, lIdx) => {
      const mastery = getMastery(lesson.lesson_code || lesson.id);
      if (mastery > 0 && mastery < 70) {
        if (!weakestInProgress || mastery < weakestInProgress.mastery) {
          weakestInProgress = { uIdx, lIdx, unit, lesson, mastery, reason: 'weak' };
        }
      }
      if (!firstIncomplete && !isCompleted(lesson)) {
        firstIncomplete = { uIdx, lIdx, unit, lesson, mastery, reason: 'next' };
      }
    });
  });

  if (weakestInProgress) return weakestInProgress;
  if (firstIncomplete) return firstIncomplete;
  if (units[0]?.lessons?.[0]) {
    const lesson = units[0].lessons[0];
    return {
      uIdx: 0,
      lIdx: 0,
      unit: units[0],
      lesson,
      mastery: getMastery(lesson.lesson_code || lesson.id),
      reason: 'next'
    };
  }
  return null;
}
