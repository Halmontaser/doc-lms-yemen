import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  if (seconds < 60) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} د`;
  if (hours < 24) return `منذ ${hours} س`;
  if (days < 7) return `منذ ${days} ي`;
  return date.toLocaleDateString('ar-YE', { month: 'short', day: 'numeric' });
}

// Public R2 Buckets
const APP_ENV = (import.meta.env ?? {}) as Record<string, string | undefined>;
const R2_COURSES_BASE = APP_ENV.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
const R2_IMAGES_BASE = APP_ENV.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
const WORKER_BASE = APP_ENV.VITE_WORKER_URL || '';

/**
 * Clean unit and lesson codes to standard short form (e.g. u1, l1).
 * Normalizes 'bio10_u1' -> 'u1', 'c1' -> 'u1', 'bio10_u1l1' -> 'l1', 'c1l1' -> 'l1'
 */
export function cleanUnitCode(unitCode?: string): string {
  if (!unitCode) return 'u1';
  const match = unitCode.match(/[cu](\d+)/i);
  return match ? `u${match[1]}` : unitCode.replace(/.*_/, '');
}

export function cleanLessonCode(lessonCode?: string): string {
  if (!lessonCode) return 'l1';
  const match = lessonCode.match(/[cl](\d+)$/i);
  return match ? `l${match[1]}` : lessonCode.replace(/.*_/, '');
}

// Generate URL for images — uses clean short structure: {subject}/{unit}/{lesson}/{filename}
export function generateImageUrl(img: any, baseImageUrl: string, data: any): string {
  if (!img) return '/placeholder-image.jpg';
  
  let url = typeof img === 'string' ? img : img.url;
  if (!url) return '/placeholder-image.jpg';
  
  url = url.replace('{width}', '900');
  
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  if (url.startsWith('/')) {
    url = url.substring(1);
  }
  
  if (url.includes('/') || url.includes('\\')) {
    const parts = url.split(/[/\\]/);
    url = parts[parts.length - 1];
  }

  const baseUrl = (baseImageUrl || R2_IMAGES_BASE).replace(/\/$/, '');
  
  if (data?.subject_code) {
    const unit = cleanUnitCode(data.unit_code || data.unit_id);
    const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);

    if (unit && lesson) {
      return `${baseUrl}/${data.subject_code}/${unit}/${lesson}/${url}`;
    } else if (unit) {
      return `${baseUrl}/${data.subject_code}/${unit}/${url}`;
    } else {
      return `${baseUrl}/${data.subject_code}/${url}`;
    }
  }
  
  return `${baseUrl}/${url}`;
}

function uniqueUrls(urls: Array<string | undefined>): string[] {
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
}

/**
 * The course exporter stores lesson pages as a lesson-relative sequence. Convert a
 * printed book page back to that sequence before asking R2 for `page-{n}`.
 */
export function getLessonRelativePageNumber(data: any, pageNum: number): number {
  const startPage = Number(data?.start_page) || 1;
  return Math.max(1, pageNum - startPage + 1);
}

// Generate page-image candidates. Relative numbering is canonical; absolute numbering is retained only for legacy exports.
export function getPageImageCandidates(data: any, pageNum: number, width: number, baseImageUrl: string): string[] {
  const baseUrl = (baseImageUrl || R2_IMAGES_BASE).replace(/\/$/, '');
  const subjectCode = data.subject_code || 'subject';
  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);

  const relativePage = getLessonRelativePageNumber(data, pageNum);
  const folder = `${baseUrl}/${subjectCode}/${unit}/${lesson}`;
  return uniqueUrls([
    `${folder}/page-${relativePage}-w${width}.webp`,
    relativePage !== pageNum ? `${folder}/page-${pageNum}-w${width}.webp` : undefined,
    `${baseUrl}/${subjectCode}/${subjectCode}_${unit}/${subjectCode}_${lesson}/page-${pageNum}-w${width}.webp`,
  ]);
}

// Generate the canonical first page-image URL.
export function generatePageImageUrl(data: any, pageNum: number, width: number, baseImageUrl: string): string {
  return getPageImageCandidates(data, pageNum, width, baseImageUrl)[0] || '';
}

// Generate URL for Printed Pages Web Viewer (Worker / API)
export function generatePrintedPagesUrl(data: any, customWorkerUrl?: string): string {
  if (!data?.subject_code) return '';

  const start = data.start_page || 1;
  const total = data.total_pages || (data.start_page && data.end_page ? (data.end_page - data.start_page + 1) : 10);
  const end = data.end_page || (start + total - 1);
  const pageOffset = Number(data.page_offset) || 0;

  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);

  const base = (customWorkerUrl || WORKER_BASE || '').replace(/\/$/, '');
  if (base) {
    return `${base}/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}&offset=relative&pageOffset=${pageOffset}`;
  }
  return `/api/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}&offset=relative&pageOffset=${pageOffset}`;
}

function asHtmlFilename(value?: string): string | undefined {
  if (!value) return undefined;
  const withoutQuery = value.split(/[?#]/)[0].replace(/\\/g, '/');
  const name = withoutQuery.split('/').filter(Boolean).pop();
  if (!name) return undefined;
  return name.toLowerCase().endsWith('.html') ? name : `${name}.html`;
}

function readHtmlFolder(data: any): string {
  const value = data?.htmlfolder
    || data?.course_metadata?.htmlfolder
    || data?.course?.metadata?.htmlfolder
    || data?.metadata?.htmlfolder
    || data?.subject_code
    || data?.subjectCode
    || '';
  return String(value).trim().replace(/^\/+|\/+$/g, '');
}

function readCompleteLessonCode(data: any): string {
  const raw = String(data?.lesson_code || data?.lessonCode || '').trim().replace(/[^a-z0-9]/gi, '');
  const combined = raw.match(/u\d+l\d+/i)?.[0];
  if (combined) return combined.toLowerCase();
  return `${cleanUnitCode(data?.unit_code || data?.unit_id)}${cleanLessonCode(data?.lesson_code || data?.lesson_id)}`;
}

/**
 * HTML lessons are stored inside the course folder recorded in `htmlfolder`.
 * The subject code remains the filename identity, while explicit lesson files
 * are constrained to that same folder to prevent cross-course path guesses.
 */
export function getHtmlUrlCandidates(data: any, customBaseUrl?: string): string[] {
  const base = (customBaseUrl || R2_COURSES_BASE).replace(/\/$/, '');
  const subjectCode = String(data?.subject_code || data?.subjectCode || '').trim().replace(/^\/+|\/+$/g, '');
  const htmlFolder = readHtmlFolder(data);
  if (!base || !subjectCode || !htmlFolder) return [];

  const completeLessonCode = readCompleteLessonCode(data);
  const canonicalName = `${subjectCode}${completeLessonCode}.html`;
  const underscoredName = `${subjectCode}_${completeLessonCode}.html`;
  const folderPrefixedName = `${htmlFolder}${completeLessonCode}.html`;
  const explicitName = asHtmlFilename(data?.lesson_html || data?.html_url);

  return uniqueUrls([
    explicitName ? `${base}/${htmlFolder}/${explicitName}` : undefined,
    `${base}/${htmlFolder}/${canonicalName}`,
    underscoredName !== canonicalName ? `${base}/${htmlFolder}/${underscoredName}` : undefined,
    folderPrefixedName !== canonicalName ? `${base}/${htmlFolder}/${folderPrefixedName}` : undefined,
  ]);
}

// Generate the canonical metadata-folder HTML URL.
export function generateHtmlUrl(data: any, customBaseUrl?: string): string {
  return getHtmlUrlCandidates(data, customBaseUrl)[0] || '';
}

// Generate URL for Classroom Data (Clean structure: classrooms/{subject}/{unit}/{lesson}/{classId}/classdata.json)
export function generateClassroomUrl(classroomItem: any, data: any, customBaseUrl?: string): string {
  const base = (customBaseUrl || R2_COURSES_BASE).replace(/\/$/, '');
  const classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id);

  if (classId && data?.subject_code) {
    const unit = cleanUnitCode(data.unit_code || data.unit_id);
    const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
    return `${base}/classrooms/${data.subject_code}/${unit}/${lesson}/${classId}/classdata.json`;
  }

  if (classId) {
    return `${base}/classrooms/${classId}/classdata.json`;
  }

  return "";
}
