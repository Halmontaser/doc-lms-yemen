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

// Public Cloudflare & R2 Services
export const R2_IMAGES_BASE = getEnvVar('VITE_R2_IMAGE_PAGES_BUCKET_URL', 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev');
export const R2_HTML_BASE = getEnvVar('VITE_R2_HTML_BUCKET_URL', 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev');
export const R2_COURSES_BASE = R2_HTML_BASE;
export const CLOUDFLARE_PAGES_BASE = getEnvVar('VITE_CLOUDFLARE_PAGES_URL', 'https://courseviewer.lms-yemen.com');
const WORKER_BASE = getEnvVar('VITE_WORKER_URL', '');

/**
 * Clean unit and lesson codes to standard canonical form (u{N} for unit/chapter, l{M} for lesson).
 * Rule: NO abbreviations other than 'u' for chapter/unit and 'l' for lesson.
 * Normalizes: 'c1' -> 'u1', 'ch1' -> 'u1', 'chapter1' -> 'u1', 'unit1' -> 'u1', '1' -> 'u1'
 * Normalizes: 'c1l4' -> 'l4', 'u1l4' -> 'l4', 'l4' -> 'l4', 'lesson4' -> 'l4', 'c4' -> 'l4', '4' -> 'l4'
 */
export function cleanUnitCode(unitCode?: string | number): string {
  if (!unitCode) return 'u1';
  const str = String(unitCode).trim();
  const match = str.match(/(?:unit|chapter|ch|[cu])[\s_]*(\d+)/i) || str.match(/(\d+)/);
  if (match) return `u${match[1]}`;
  return 'u1';
}

export function cleanLessonCode(lessonCode?: string | number): string {
  if (!lessonCode) return 'l1';
  const str = String(lessonCode).trim();
  // 1. If compound notation like 'c1l4', 'u1l4', 'c1_l4', 'nhw10p1_u1l4', extract lesson after 'l' or 'lesson'
  const lessonMatch = str.match(/(?:lesson|les|l)[\s_]*(\d+)/i);
  if (lessonMatch) return `l${lessonMatch[1]}`;
  // 2. If 'c4', 'ch4' (when used as lesson identifier) or trailing digits
  const numMatch = str.match(/(?:[c]|_|^)(\d+)$/i) || str.match(/(\d+)$/);
  if (numMatch) return `l${numMatch[1]}`;
  return 'l1';
}

// Generate URL for images — uses clean short structure: {subject}/{unit}/{lesson}/{filename}
export function generateImageUrl(img: any, baseImageUrl: string, data: any): string {
  if (!img) return '/placeholder-image.jpg';
  
  let url = typeof img === 'string' ? img : img.url;
  if (!url) return '/placeholder-image.jpg';
  
  url = url.replace('{width}', '900');
  
  // If the image URL references external legacy servers like open.maic.chat,
  // do NOT query the external server. Route it directly to Cloudflare R2!
  if (url.includes('open.maic.chat')) {
    const parts = url.split(/[/\\]/);
    url = parts[parts.length - 1];
  } else if (url.startsWith('http://') || url.startsWith('https://')) {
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
  const pagesBase = customPagesUrl || CLOUDFLARE_PAGES_BASE || getEnvVar('VITE_CLOUDFLARE_PAGES_URL') || 'https://courseviewer.lms-yemen.com';
  const base = pagesBase.replace(/\/$/, '');
  const subject = data?.subject_code || data?.course_slug || data?.course;
  if (!subject) return '';

  let cleanSubject = String(subject).trim();
  if (cleanSubject.startsWith('en') && !cleanSubject.startsWith('eng')) {
    cleanSubject = cleanSubject.replace(/^en(\d+)p/i, 'eng$1p');
  }

  const totalInput = Math.trunc(Number(data?.total_pages) || 0);
  const start = Math.max(1, Math.trunc(Number(data?.start_page) || 1));
  const rawEnd = Math.trunc(Number(data?.end_page) || 0);
  const end =
    rawEnd >= start
      ? rawEnd
      : totalInput > 0
        ? start + totalInput - 1
        : start + 9;
  const total = Math.max(1, end - start + 1);

  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';

  return `${base}/printed-pages?subject=${encodeURIComponent(cleanSubject)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}&start=${start}&end=${end}&total=${total}${tokenQuery}`;
}

// Generate URL for Printed Pages Web Viewer (Cloudflare Pages Frame / Worker / API)
export function generatePrintedPagesUrl(data: any, customWorkerUrl?: string, token?: string): string {
  return generateCloudflarePrintedPagesUrl(data, customWorkerUrl, token);
}

// Subject to folder mapping — covers all local course directories in public/courses and R2
export const COURSE_FOLDERS: Record<string, string> = {
  // Arabic Literature & Language
  adb10: 'adab10', adb10p1: 'adab10',
  adb11: 'adab11', adb11p1: 'adab11',
  adb12: 'adab12p1', adb12p1: 'adab12p1',
  ar7: 'ara7p1', ar7p1: 'ara7p1', ara7p1: 'ara7p1',
  ar7p2: 'ar7p2',
  ar8: 'ar8p1', ar8p1: 'ar8p1',
  ar8p2: 'ara8p2', ara8p2: 'ara8p2',
  ar9: 'ar9p1', ar9p1: 'ar9p1',
  ar9p2: 'ar9p2',
  nhw10: 'nahw10p1', nhw10p1: 'nahw10p1',
  nhw10p2: 'nahw10p2',
  nhw11: 'nahw11p1', nhw11p1: 'nahw11p1',
  nhw11p2: 'nahw11p2',
  nhw12: 'nahw12p2', nhw12p2: 'nahw12p2',
  rd10: 'read10p1', rd10p1: 'read10p1',
  rd10p2: 'read10p2',
  rd11: 'read11p1', rd11p1: 'read11p1',
  rd11p2: 'read11p2',

  // Sciences
  sci7: 'sci7p1', sci7p1: 'sci7p1',
  sci7p2: 'sci7p2',
  sci8: 'sci8p1', sci8p: 'sci8p1', sci8p1: 'sci8p1',
  sci8p2: 'sci8p2',
  sci9: 'sci9p1', sci9p1: 'sci9p1',
  sci9p2: 'sci9p2',
  bio10: 'bioearth10', bio10p1: 'bioearth10', bioearth10: 'bioearth10',
  bio11: 'bioearth11', bio11p1: 'bioearth11', bioearth11: 'bioearth11',
  bio12: 'bioearth12', bio12p1: 'bioearth12', bioearth12: 'bioearth12',
  chm10: 'chem10', chm10p1: 'chem10', chem10: 'chem10',
  chm11: 'chem11', chm11p1: 'chem11', chem11: 'chem11',
  chm12: 'chem12', chm12p1: 'chem12', chem12: 'chem12',
  phy10: 'phy10', phy10p1: 'phy10',
  phy11: 'phy11', phy11p1: 'phy11',
  phy12: 'phy12', phy12p1: 'phy12',

  // Mathematics
  math7: 'math7p1', math7p1: 'math7p1', mth7p1: 'math7p1',
  math8: 'math8p1', math8p1: 'math8p1', mth8p1: 'math8p1',
  math8p2: 'math8p2', mth8p2: 'math8p2',
  math9: 'math9p1', math9p1: 'math9p1', mth9p1: 'math9p1',
  math9p2: 'math9p2', mth9p2: 'math9p2',
  math10: 'math10p1', math10p1: 'math10p1', mth10p1: 'math10p1',
  math10p2: 'math10p2', mth10p2: 'math10p2',
  math11: 'math11p1', math11p1: 'math11p1', mth11p1: 'math11p1',
  math11p2: 'math11p2', mth11p2: 'math11p2',
  math12: 'math12', math12p1: 'math12', mth12: 'math12', mth12p1: 'math12',

  // Islamic Studies
  fkh10: 'fiqh10', fkh10p1: 'fiqh10', fiqh10: 'fiqh10',
  fkh11: 'iman11', fkh11p1: 'iman11',
  fkh12: 'fiqh12p1', fkh12p1: 'fiqh12p1', fiqh12: 'fiqh12p1',
  hdth10: 'hadith10', hdth10p1: 'hadith10', hadith10: 'hadith10',
  hdth11: 'hadith11', hdth11p1: 'hadith11', hadith11: 'hadith11',
  hdth12: 'hadith12p1', hdth12p1: 'hadith12p1', hadith12: 'hadith12p1',
  iman10: 'iman10p1', iman10p1: 'iman10p1',
  iman11: 'iman11', iman11p1: 'iman11',
  iman12: 'iman12p1', iman12p1: 'iman12p1',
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
  sra10: 'sira10', sra10p1: 'sira10', sira10: 'sira10',
  sra11: 'sira11', sra11p1: 'sira11', sira11: 'sira11',
  sra11p2: 'sira11p2',
  sra12: 'sira12p1', sra12p1: 'sira12p1',

  // Social Studies & History & Geography
  geo7: 'geo7', geo7p1: 'geo7',
  geo8: 'geo8', geo8p1: 'geo8',
  geo9: 'geo9p1', geo9p1: 'geo9p1',
  geo10: 'geo10', geo10p1: 'geo10',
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
  soc10: 'soc10p1', soc10p1: 'soc10p1', ysoc10p1: 'soc10p1',
  ne7p0: 'ne7p0',
  ne8p1: 'ne8p1',
  ne9p1: 'ne9p1',
};
/**
 * Helper to determine if HTML interactive activity is explicitly disabled.
 * Handles boolean false, string "false", number 0, and string "0".
 */
export function isHtmlDisabled(val: any): boolean {
  return val === false || val === 'false' || val === 0 || val === '0';
}

/**
 * Helper to determine if HTML interactive activity is explicitly enabled.
 * Handles boolean true, string "true", number 1, and string "1".
 */
export function isHtmlEnabled(val: any): boolean {
  return val === true || val === 'true' || val === 1 || val === '1';
}

// Generate URL for HTML Lessons
export function generateHtmlUrl(data: any, customBaseUrl?: string, token?: string): string {
  if (!data) return "";
  if (isHtmlDisabled(data.html_file_enabled)) return "";

  const explicit = data.lesson_html || data.html_url;
  const isEnabled = isHtmlEnabled(data.html_file_enabled);
  if (!explicit && !isEnabled) {
    return "";
  }

  const isLocalDev = typeof window !== 'undefined' && Boolean(window.location?.hostname) && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );
  // In local dev, serve from /courses (Vite public dir). In production, use R2 directly.
  const defaultBase = isLocalDev ? '/courses' : (R2_HTML_BASE || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev');
  const base = (customBaseUrl || defaultBase).replace(/\/$/, '');
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';

  // 1. Explicit DB field
  if (explicit) {
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      return explicit + (token ? (explicit.includes('?') ? `&token=${encodeURIComponent(token)}` : tokenQuery) : '');
    }
    const cleanPath = explicit.replace(/\\/g, '/').replace(/^\/?(courses\/|course\/|dataof\/subcourses\/|subcourses\/)/i, '').replace(/^\/+/, '');
    return `${base}/${cleanPath}${tokenQuery}`;
  }

  // 2. Canonical Coordinates & Folder Resolution
  const subject = (data?.subject_code || data?.course_slug || data?.course || '').toLowerCase().trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const uNum = u.replace(/\D+/g, '') || '1';
  const lNum = l.replace(/\D+/g, '') || '1';

  const rawFolder = data?.htmlfolder || COURSE_FOLDERS[subject] || COURSE_FOLDERS[data?.course_slug] || subject;
  const folder = (COURSE_FOLDERS[rawFolder] || rawFolder || subject).replace(/^\/+|\/+$/g, '');

  if (!folder) return "";

  // Math courses follow units/unitX/lessonY.html
  if (folder.startsWith('math') || folder.startsWith('mth')) {
    return `${base}/${folder}/units/unit${uNum}/lesson${lNum}.html${tokenQuery}`;
  }

  // If raw lesson code is already a complete filename prefixed by folder (e.g. nahw10p1_u1l1)
  const rawLesson = String(data?.lesson_code || '').trim();
  if (rawLesson && rawLesson.startsWith(folder) && (rawLesson.includes('u') || rawLesson.includes('l'))) {
    return `${base}/${folder}/${rawLesson}.html${tokenQuery}`;
  }

  // Standard interactive HTML lessons: {folder}/{folder}_u{X}l{Y}.html
  return `${base}/${folder}/${folder}_${u}${l}.html${tokenQuery}`;
}

/**
 * Backward compatibility wrapper for callers requesting HTML candidates.
 * Strictly resolves to verified generateHtmlUrl without speculative probing.
 */
export function generateHtmlCandidates(data: any, customBaseUrl?: string): string[] {
  const url = generateHtmlUrl(data, customBaseUrl);
  return url ? [url] : [];
}

// Generate URL for Cloudflare Pages HTML Lesson Viewer (Public & Clean)
export function generateCloudflareHtmlViewerUrl(data: any, customPagesUrl?: string, token?: string): string {
  if (!data) return '';
  if (isHtmlDisabled(data.html_file_enabled)) return '';

  const explicit = data.lesson_html || data.html_url;
  const isEnabled = isHtmlEnabled(data.html_file_enabled);
  if (!explicit && !isEnabled) {
    return '';
  }

  const base = (customPagesUrl || CLOUDFLARE_PAGES_BASE).replace(/\/$/, '');
  const subject = (data?.subject_code || data?.course_slug || data?.course || '').toLowerCase().trim();
  if (!subject) return '';
  const unit = cleanUnitCode(data.unit_code || data.unit_id);
  const lesson = cleanLessonCode(data.lesson_code || data.lesson_id);
  const uNum = unit.replace(/\D+/g, '') || '1';
  const lNum = lesson.replace(/\D+/g, '') || '1';

  const rawFolder = data?.htmlfolder || COURSE_FOLDERS[subject] || COURSE_FOLDERS[data?.course_slug] || subject;
  const folder = (COURSE_FOLDERS[rawFolder] || rawFolder || subject).replace(/^\/+|\/+$/g, '');

  let fileParam = data?.lesson_html;
  if (!fileParam && folder) {
    if (folder.startsWith('math') || folder.startsWith('mth')) {
      fileParam = `${folder}/units/unit${uNum}/lesson${lNum}.html`;
    } else {
      fileParam = `${folder}/${folder}_${unit}${lesson}.html`;
    }
  }

  const fileQuery = fileParam ? `&file=${encodeURIComponent(String(fileParam).replace(/\\/g, '/').replace(/^\/?(courses\/|course\/)/i, ''))}` : '';
  const folderQuery = folder ? `&folder=${encodeURIComponent(folder)}` : '';
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';
  return `${base}/html?subject=${encodeURIComponent(subject)}&unit=${encodeURIComponent(unit)}&lesson=${encodeURIComponent(lesson)}${folderQuery}${fileQuery}${tokenQuery}`;
}

// Generate URL for Classroom Data
export function generateClassroomUrl(classroomItem: any, data: any, customBaseUrl?: string): string {
  const base = (customBaseUrl || '/courses').replace(/\/$/, '');
  let classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id || data?.classroom_id);

  // If classId is empty or points to open.maic.chat/classroom/{id}, extract the ID directly
  if (!classId && typeof classroomItem?.url === 'string') {
    const match = classroomItem.url.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (match) classId = match[1];
  } else if (typeof classId === 'string' && classId.includes('open.maic.chat')) {
    const match = classId.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (match) classId = match[1];
  }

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


// Generate URL for Cloudflare Pages Classroom Player (Public & Clean)
export function generateCloudflareClassroomUrl(
  classroomItem: any,
  data: any,
  customPagesUrl?: string,
  token?: string
): string {
  const base = (customPagesUrl || CLOUDFLARE_PAGES_BASE).replace(/\/$/, '');
  let classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id || data?.classroom_id);

  // If classId is empty or points to open.maic.chat/classroom/{id}, extract the ID directly
  if (!classId && typeof classroomItem?.url === 'string') {
    const match = classroomItem.url.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (match) classId = match[1];
  } else if (typeof classId === 'string' && classId.includes('open.maic.chat')) {
    const match = classId.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (match) classId = match[1];
  }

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

export { getAppOrigin, toApiUrl, toSafeAssetUrl, getSafeCurrentPath, PRODUCTION_ORIGIN } from './apiConfig';


