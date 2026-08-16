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
const R2_COURSES_BASE = import.meta.env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
const R2_IMAGES_BASE = import.meta.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
const WORKER_BASE = import.meta.env.VITE_WORKER_URL || '';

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

// Generate URL for raw page images from PDF (Clean structure: {subject}/{unit}/{lesson}/page-{N}-w{width}.webp)
export function generatePageImageUrl(data: any, pageNum: number, width: number, baseImageUrl: string): string {
  const baseUrl = (baseImageUrl || R2_IMAGES_BASE).replace(/\/$/, '');
  const subjectCode = data.subject_code || 'subject';
  
  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  
  return `${baseUrl}/${subjectCode}/${unit}/${lesson}/page-${pageNum}-w${width}.webp`;
}

// Generate URL for Printed Pages Web Viewer (Worker / API)
export function generatePrintedPagesUrl(data: any, customWorkerUrl?: string): string {
  if (!data?.subject_code) return '';

  const total = data.total_pages || (data.start_page && data.end_page ? (data.end_page - data.start_page + 1) : 10);
  const start = data.start_page || 1;
  const end = data.end_page || total;

  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);

  const base = (customWorkerUrl || WORKER_BASE || '').replace(/\/$/, '');
  if (base) {
    return `${base}/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}`;
  }
  return `/api/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}`;
}

// Generate URL for HTML Lessons
export function generateHtmlUrl(data: any, customBaseUrl?: string): string {
  const base = (customBaseUrl || R2_COURSES_BASE).replace(/\/$/, '');

  // 1. Explicit DB field (e.g. "bioearth10_u1l1.html", "subcourses/bio10/bio10_u1l1.html", or full https:// URL)
  const explicit = data?.lesson_html || data?.html_url;
  if (explicit) {
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      return explicit;
    }
    const cleanPath = explicit.replace(/\\/g, '/').replace(/^\/?(dataof\/subcourses\/|subcourses\/)/i, '').replace(/^\/+/, '');
    return `${base}/${cleanPath}`;
  }

  // 2. htmlfolder metadata + lesson_code
  if (data?.htmlfolder && data?.lesson_code) {
    const cleanFolder = data.htmlfolder.replace(/^\/+|\/+$/g, '');
    const cleanLesson = String(data.lesson_code).replace(/^\/+|\/+$/g, '');
    if (cleanLesson.startsWith(cleanFolder)) {
      return `${base}/${cleanFolder}/${cleanLesson}.html`;
    }
    return `${base}/${cleanFolder}/${cleanFolder}_${cleanLesson}.html`;
  }

  // 3. Dynamic clean coordinates fallback
  if (data?.subject_code) {
    const u = cleanUnitCode(data.unit_code || data.unit_id);
    const l = cleanLessonCode(data.lesson_code || data.lesson_id);
    return `${base}/${data.subject_code}/${data.subject_code}_${u}${l}.html`;
  }

  return "";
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
