import { findRealLesson } from '../data/realPhy10';

export const R2_IMAGES_BASE = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
export const R2_HTML_BASE = 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
export const LMS_APP_BASE = 'https://lms-yemen.com';

export const cleanUnitCode = (code?: string | null) => {
  if (!code) return 'u1';
  const match = String(code).match(/(?:unit|chapter|ch|[cu])[\s_]*(\d+)/i) || String(code).match(/(\d+)/);
  return match ? `u${match[1]}` : 'u1';
};

export const cleanLessonCode = (code?: string | null) => {
  if (!code) return 'l1';
  const m = String(code).match(/(?:lesson|les|l)[\s_]*(\d+)/i);
  if (m) return `l${m[1]}`;
  const n = String(code).match(/(\d+)$/);
  return n ? `l${n[1]}` : 'l1';
};

export function printedPageUrl(subject: string, unitCode: string, lessonCode: string, page: number, width: 600 | 900 | 1200 = 900): string {
  const u = cleanUnitCode(unitCode);
  const l = cleanLessonCode(lessonCode);
  return `${R2_IMAGES_BASE}/${subject}/${u}/${l}/page-${page}-w${width}.webp`;
}

export function htmlLessonUrl(lessonId: string): string | null {
  const lesson = findRealLesson(lessonId);
  if (!lesson || !lesson.htmlPath) return null;
  return `${R2_HTML_BASE}/${lesson.htmlPath.replace(/^\//, '')}`;
}

export function classroomUrl(lessonId: string): string {
  const lesson = findRealLesson(lessonId);
  const u = lesson ? (lesson.code.match(/u(\d+)/i) || [])[1] || '2' : '2';
  const l = lesson ? (lesson.code.match(/l(\d+)/i) || [])[1] || '2' : '2';
  // The deployed ClassPlayerPage auto-resolves classrooms for a lesson from Supabase.
  return `${LMS_APP_BASE}/classplayer/phy10/u${u}/l${l}`;
}

export function sampleHtmlUrl(): string {
  // Real interactive lesson for Physics 10 (Unit 1 Lesson 2) when the selected lesson has no HTML file.
  return `${R2_HTML_BASE}/10th/physical_10th/clean/phy10u1l2.html`;
}

export function printedPageUrlForLesson(lessonId: string, page: number, width: 600 | 900 | 1200 = 900): string {
  const lesson = findRealLesson(lessonId);
  if (!lesson) return printedPageUrl('phy10', 'u2', 'l2', page, width);
  const u = cleanUnitCode(lesson.code);
  const l = cleanLessonCode(lesson.code);
  return printedPageUrl('phy10', u, l, page, width);
}

export function pageRangeForLesson(lessonId: string): { start: number; end: number } | null {
  const lesson = findRealLesson(lessonId);
  if (!lesson || lesson.startPage == null || lesson.endPage == null) return null;
  return { start: lesson.startPage, end: lesson.endPage };
}
