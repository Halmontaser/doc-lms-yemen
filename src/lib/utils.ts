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

const getEnvVar = (key: string, fallback: string = ''): string => {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    return (import.meta as any).env[key] || fallback;
  }
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key] || fallback;
  }
  return fallback;
};

// Public R2 Buckets
const R2_COURSES_BASE = getEnvVar('VITE_R2_HTML_BUCKET_URL', '/courses');
export const R2_IMAGES_BASE = getEnvVar('VITE_R2_IMAGE_PAGES_BUCKET_URL', 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev');
const WORKER_BASE = getEnvVar('VITE_WORKER_URL', '');

/**
 * Clean unit and lesson codes to standard short form (e.g. u1, l1).
 * Normalizes 'bio10_u1' -> 'u1', 'c1' -> 'u1', '1' -> 'u1', 'bio10_u1l1' -> 'l1', 'c1l1' -> 'l1', '1' -> 'l1'
 */
export function cleanUnitCode(unitCode?: string | number): string {
  if (!unitCode) return 'u1';
  const str = String(unitCode).trim();
  const match = str.match(/[cu](\d+)/i);
  if (match) return `u${match[1]}`;
  const numMatch = str.match(/^\d+$/);
  if (numMatch) return `u${numMatch[0]}`;
  return str.replace(/.*_/, '') || 'u1';
}

export function cleanLessonCode(lessonCode?: string | number): string {
  if (!lessonCode) return 'l1';
  const str = String(lessonCode).trim();
  const match = str.match(/[cl](\d+)$/i);
  if (match) return `l${match[1]}`;
  const numMatch = str.match(/^\d+$/);
  if (numMatch) return `l${numMatch[0]}`;
  return str.replace(/.*_/, '') || 'l1';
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

const PUBLIC_R2_IMAGES = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

// Generate URL for raw page images from PDF (Clean structure: {subject}/{unit}/{lesson}/page-{N}-w{width}.webp)
export function generatePageImageUrl(
  arg1: any,
  arg2: any,
  arg3?: any,
  arg4?: any,
  arg5?: any
): string {
  if (typeof arg1 === 'string' && typeof arg2 === 'string' && typeof arg3 === 'string') {
    const subjectCode = arg1 || 'subject';
    const unit = cleanUnitCode(arg2);
    const lesson = cleanLessonCode(arg3);
    const pageNum = Number(arg4) || 1;
    const width = Number(arg5) || 900;
    return `${PUBLIC_R2_IMAGES}/${subjectCode}/${unit}/${lesson}/page-${pageNum}-w${width}.webp`;
  }

  const data = arg1 || {};
  const pageNum = Number(arg2) || 1;
  const width = Number(arg3) || 900;
  const baseImageUrl = typeof arg4 === 'string' ? arg4 : R2_IMAGES_BASE;
  const baseUrl = (baseImageUrl || R2_IMAGES_BASE).replace(/\/$/, '');
  const subjectCode = data.subject_code || 'subject';
  
  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  
  return `${baseUrl}/${subjectCode}/${unit}/${lesson}/page-${pageNum}-w${width}.webp`;
}

/**
 * Generate fallback URLs for page images in case of offset or relative indexing
 */
export function generatePageImageCandidates(
  subjectCode: string,
  unitCode: string,
  lessonCode: string,
  pageNum: number,
  startPage: number,
  width: 600 | 900 | 1200 = 900
): string[] {
  const s = subjectCode || 'subject';
  const u = cleanUnitCode(unitCode);
  const l = cleanLessonCode(lessonCode);
  const relPage = Math.max(1, (pageNum - startPage) + 1);

  const candidates = [
    `${PUBLIC_R2_IMAGES}/${s}/${u}/${l}/page-${pageNum}-w${width}.webp`,
    `${PUBLIC_R2_IMAGES}/${s}/${u}/${l}/page-${relPage}-w${width}.webp`,
    `${PUBLIC_R2_IMAGES}/${s}/${u}/${l}/page-${pageNum}.webp`,
    `${PUBLIC_R2_IMAGES}/${s}/${u}/${l}/page-${relPage}.webp`,
  ];

  return [...new Set(candidates)];
}

// Generate URL for Cloudflare Pages Printed Pages Viewer (Public & Clean)
export function generateCloudflarePrintedPagesUrl(
  data: any,
  customPagesUrl?: string,
  token?: string
): string {
  const pagesBase = customPagesUrl || getEnvVar('VITE_WORKER_URL') || getEnvVar('VITE_CLOUDFLARE_PAGES_URL') || '/api';
  const base = pagesBase.replace(/\/$/, '');
  if (!data?.subject_code) return '';

  const total = data.total_pages || (data.start_page && data.end_page ? (data.end_page - data.start_page + 1) : 10);
  const start = data.start_page || 1;
  const end = data.end_page || (start + total - 1);

  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';

  return `${base}/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}${tokenQuery}`;
}

// Generate URL for Printed Pages Web Viewer (Worker / Cloudflare Pages / API)
export function generatePrintedPagesUrl(data: any, customWorkerUrl?: string, token?: string): string {
  return generateCloudflarePrintedPagesUrl(data, customWorkerUrl, token);
}

// Subject to folder mapping — covers all local course directories in public/courses and R2
export const COURSE_FOLDERS: Record<string, string> = {
  // Arabic Literature & Language
  adb10p1: 'adab10', adab10: 'adab10',
  adb11p1: 'adab11', adab11: 'adab11',
  adb12p1: 'adab12p1', adab12p1: 'adab12p1',
  ar7p1: 'ara7p1', ara7p1: 'ara7p1',
  ar7p2: 'ar7p2',
  ar8p1: 'ar8p1',
  ar8p2: 'ara8p2', ara8p2: 'ara8p2',
  ar9p1: 'ar9p1',
  ar9p2: 'ar9p2',
  nhw10p1: 'nahw10p1', nahw10p1: 'nahw10p1',
  nhw10p2: 'nahw10p2', nahw10p2: 'nahw10p2',
  nhw11p1: 'nahw11p1', nahw11p1: 'nahw11p1',
  nhw11p2: 'nahw11p2', nahw11p2: 'nahw11p2',
  nhw12p2: 'nahw12p2', nahw12p2: 'nahw12p2',
  rd10p1: 'read10p1', read10p1: 'read10p1',
  rd10p2: 'read10p2', read10p2: 'read10p2',
  rd11p1: 'read11p1', read11p1: 'read11p1',
  rd11p2: 'read11p2', read11p2: 'read11p2',

  // Sciences
  sci7p1: 'sci7p1',
  sci7p2: 'sci7p2',
  sci8p: 'sci8p',
  sci8p1: 'sci8p1',
  sci8p2: 'sci8p2',
  sci9p1: 'sci9p1',
  sci9p2: 'sci9p2',
  bio10p1: 'bioearth10', bioearth10: 'bioearth10',
  bio11p1: 'bioearth11', bioearth11: 'bioearth11',
  bio12p1: 'bioearth12', bioearth12: 'bioearth12',
  chm10p1: 'chem10', chem10: 'chem10',
  chm11p1: 'chem11', chem11: 'chem11',
  chm12p1: 'chem12', chem12: 'chem12',
  phy10p1: 'phy10', phy10: 'phy10',
  phy11p1: 'phy11', phy11: 'phy11',
  phy12p1: 'phy12', phy12: 'phy12',

  // Mathematics
  math7p1: 'math7p1',
  math8p1: 'math8p1',
  math8p2: 'math8p2',
  math9p1: 'math9p1',
  math10p1: 'math10p1',
  math10p2: 'math10p2',
  math11p1: 'math11p1',
  math11p2: 'math11p2',
  math12: 'math12', math12p1: 'math12',

  // Islamic Studies
  fkh10p1: 'fiqh10', fiqh10: 'fiqh10',
  fkh11p1: 'iman11',
  fkh12p1: 'fiqh12p1', fiqh12p1: 'fiqh12p1',
  hdth10p1: 'hadith10', hdth10: 'hadith10', hadith10: 'hadith10',
  hdth11p1: 'hadith11', hdth11: 'hadith11', hadith11: 'hadith11',
  hdth12p1: 'hadith12p1', hadith12p1: 'hadith12p1',
  iman10p1: 'iman10p1',
  iman11: 'iman11', iman11p1: 'iman11',
  iman12p1: 'iman12p1',
  islm7p1: 'islamic7p1', islamic7p1: 'islamic7p1',
  islm7p2: 'islamic7p2', islamic7p2: 'islamic7p2',
  islm8p1: 'islamic8p1', islamic8p1: 'islamic8p1',
  islm8p2: 'islamic8p2', islamic8p2: 'islamic8p2',
  islm9p1: 'islamic9p1', islamic9p1: 'islamic9p1',
  qrn7p1: 'quran7p1', quran7p1: 'quran7p1',
  qrn8p1: 'quran8p1', quran8p1: 'quran8p1',
  qrn9p1: 'quran9p1', quran9p1: 'quran9p1',
  qrn10p1: 'quran10p1', quran10p1: 'quran10p1',
  qrn11p1: 'quran11p1', quran11p1: 'quran11p1',
  qrn12p1: 'quran12p1', quran12p1: 'quran12p1',
  sra10p1: 'sira10', sira10: 'sira10',
  sra11p1: 'sira11', sira11: 'sira11',
  sra11p2: 'sira11p2',
  sra12p1: 'sira12p1',

  // Social Studies & History & Geography
  geo7p1: 'geo7', geo7: 'geo7',
  geo8p1: 'geo8', geo8: 'geo8',
  geo9p1: 'geo9p1',
  geo10p1: 'geo10', geo10: 'geo10',
  hst7p1: 'hist7p1', hist7p1: 'hist7p1',
  hst7p2: 'hist7p2', hist7p2: 'hist7p2',
  hst8p1: 'hist8p1', hist8p1: 'hist8p1',
  hst8p2: 'hist8p2', hist8p2: 'hist8p2',
  hst9p1: 'hist9p1', hist9p1: 'hist9p1',
  hst9p2: 'hist9p2', hist9p2: 'hist9p2',
  hist10: 'hist10',
  soc7p1: 'geo7',
  soc8p1: 'geo8',
  soc9p1: 'geo9p1',
  soc10p1: 'soc10p1', ysoc10p1: 'soc10p1',
  ne7p0: 'ne7p0',
  ne8p1: 'ne8p1',
  ne9p1: 'ne9p1',
};

/**
 * Generate prioritized candidate URLs for rendering HTML lessons.
 * Tries local files in /courses/ first so copied files in public work immediately,
 * followed by /static-courses/, remote R2 bucket CDN, and backend API endpoints.
 */
export function generateHtmlCandidates(data: any, customBaseUrl?: string): string[] {
  const candidates: string[] = [];
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const rawLesson = String(data?.lesson_code || '').trim();
  const folder = data?.htmlfolder || COURSE_FOLDERS[data?.subject_code] || COURSE_FOLDERS[data?.course_slug] || data?.subject_code || data?.course_slug || '';

  // 1. Explicit DB / metadata paths (e.g. lesson_html, html_url)
  const explicit = data?.lesson_html || data?.html_url;
  if (explicit) {
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      candidates.push(explicit);
    } else {
      const cleanPath = explicit.replace(/\\/g, '/').replace(/^\/?(dataof\/subcourses\/|subcourses\/)/i, '').replace(/^\/+/, '');
      candidates.push(`/courses/${cleanPath}`);
      candidates.push(`/static-courses/${cleanPath}`);
      if (cleanPath.startsWith('courses/')) {
        candidates.push(`/${cleanPath}`);
      }
    }
  }

  // 2. Local public courses paths (e.g. /courses/adab10/adab10_u1l1.html)
  if (folder) {
    candidates.push(`/courses/${folder}/${folder}_${u}${l}.html`);
    candidates.push(`/courses/${folder}/${folder}_${u}${l}_premium.html`);
    candidates.push(`/courses/${folder}/${u}${l}.html`);
    if (rawLesson && rawLesson !== `${u}${l}`) {
      if (rawLesson.startsWith(folder)) {
        candidates.push(`/courses/${folder}/${rawLesson}.html`);
      } else {
        candidates.push(`/courses/${folder}/${folder}_${rawLesson}.html`);
        candidates.push(`/courses/${folder}/${rawLesson}.html`);
      }
    }
    // Fallback static-courses paths
    candidates.push(`/static-courses/${folder}/${folder}_${u}${l}.html`);
    candidates.push(`/static-courses/${folder}/${u}${l}.html`);
  }

  if (data?.subject_code && data.subject_code !== folder) {
    candidates.push(`/courses/${data.subject_code}/${data.subject_code}_${u}${l}.html`);
    candidates.push(`/courses/${data.subject_code}/${u}${l}.html`);
    candidates.push(`/static-courses/${data.subject_code}/${data.subject_code}_${u}${l}.html`);
  }

  // 3. Remote CDN / custom bucket URL
  const remoteUrl = generateHtmlUrl(data, customBaseUrl);
  if (remoteUrl && !candidates.includes(remoteUrl)) {
    candidates.push(remoteUrl);
  }

  // 4. API candidate URLs
  if (folder || data?.subject_code) {
    const f = folder || data?.subject_code;
    candidates.push(`/api/html/${f}/${f}_${u}${l}.html`);
  }
  if (data?.subject_code) {
    candidates.push(`/api/content-html?subject=${data.subject_code}&unit=${u}&lesson=${l}`);
  }

  return [...new Set(candidates.filter(Boolean))];
}

// Generate URL for HTML Lessons
export function generateHtmlUrl(data: any, customBaseUrl?: string, token?: string): string {
  const base = (customBaseUrl || R2_COURSES_BASE).replace(/\/$/, '');
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';

  // 1. Explicit DB field
  const explicit = data?.lesson_html || data?.html_url;
  if (explicit) {
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      return explicit + (token ? (explicit.includes('?') ? `&token=${encodeURIComponent(token)}` : tokenQuery) : '');
    }
    const cleanPath = explicit.replace(/\\/g, '/').replace(/^\/?(dataof\/subcourses\/|subcourses\/)/i, '').replace(/^\/+/, '');
    return `${base}/${cleanPath}${tokenQuery}`;
  }

  // 2. htmlfolder metadata + lesson_code
  if (data?.htmlfolder && data?.lesson_code) {
    const cleanFolder = data.htmlfolder.replace(/^\/+|\/+$/g, '');
    const cleanLesson = String(data.lesson_code).replace(/^\/+|\/+$/g, '');
    if (cleanLesson.startsWith(cleanFolder)) {
      return `${base}/${cleanFolder}/${cleanLesson}.html${tokenQuery}`;
    }
    return `${base}/${cleanFolder}/${cleanFolder}_${cleanLesson}.html${tokenQuery}`;
  }

  // 3. Dynamic clean coordinates fallback
  if (data?.subject_code) {
    const u = cleanUnitCode(data.unit_code || data.unit_id);
    const l = cleanLessonCode(data.lesson_code || data.lesson_id);
    const folder = data.htmlfolder || COURSE_FOLDERS[data.subject_code] || data.subject_code;
    return `${base}/${folder}/${folder}_${u}${l}.html${tokenQuery}`;
  }

  return "";
}

// Generate URL for Cloudflare Pages HTML Lesson Viewer (Public & Clean)
export function generateCloudflareHtmlViewerUrl(data: any, customPagesUrl?: string, token?: string): string {
  const base = (customPagesUrl || CLOUDFLARE_PAGES_BASE).replace(/\/$/, '');
  if (!data?.subject_code) return '';
  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  const folder = data.htmlfolder || COURSE_FOLDERS[data.subject_code] || data.subject_code;
  const fileParam = data.lesson_html || (folder ? `${folder}/${folder}_${unit}${lesson}.html` : undefined);
  const fileQuery = fileParam ? `&file=${encodeURIComponent(fileParam)}` : '';
  const folderQuery = folder ? `&folder=${encodeURIComponent(folder)}` : '';
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';
  return `${base}/html?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}${folderQuery}${fileQuery}${tokenQuery}`;
}

// Generate URL for Classroom Data
export function generateClassroomUrl(classroomItem: any, data: any, customBaseUrl?: string): string {
  const base = (customBaseUrl || R2_COURSES_BASE).replace(/\/$/, '');
  const classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id || data?.classroom_id);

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

// Cloudflare Pages base URL — resolved from env with production fallback.
export const CLOUDFLARE_PAGES_BASE = getEnvVar('VITE_CLOUDFLARE_PAGES_URL', 'https://courseviewer.lms-yemen.com');

// Generate URL for Cloudflare Pages Classroom Player (Public & Clean)
export function generateCloudflareClassroomUrl(
  classroomItem: any,
  data: any,
  customPagesUrl?: string,
  token?: string
): string {
  const base = (customPagesUrl || CLOUDFLARE_PAGES_BASE).replace(/\/$/, '');
  const classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id || data?.classroom_id);

  let subject = data?.subject_code || data?.course_slug || data?.course;
  if (subject && typeof subject === 'string') {
    subject = subject.replace(/^en(\d+)p/, 'eng$1p');
    subject = subject.replace(/^EN(\d+)P/, 'ENG$1P');
  }
  
  if (!subject) return classId ? `${base}/classroom?id=${encodeURIComponent(classId)}` : '';
  
  let rawUnit = data?.unit_code || data?.unit_id;
  if (!rawUnit && (data?.lesson_code || data?.lesson_id)) {
    const m = String(data?.lesson_code || data?.lesson_id).match(/u(\d+)/i);
    if (m) rawUnit = `u${m[1]}`;
  }
  
  const unit = cleanUnitCode(rawUnit);
  const lesson = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';
  const idQuery = classId ? `&id=${encodeURIComponent(classId)}` : '';
  
  return `${base}/classroom?subject=${encodeURIComponent(subject)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}${idQuery}${tokenQuery}`;
}


