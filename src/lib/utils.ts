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
  const pagesBase = customPagesUrl || CLOUDFLARE_PAGES_BASE || getEnvVar('VITE_CLOUDFLARE_PAGES_URL') || 'https://courseviewer.lms-yemen.com';
  const base = pagesBase.replace(/\/$/, '');
  const subject = data?.subject_code || data?.course_slug || data?.course;
  if (!subject) return '';

  let cleanSubject = String(subject).trim();
  if (cleanSubject.startsWith('en') && !cleanSubject.startsWith('eng')) {
    cleanSubject = cleanSubject.replace(/^en(\d+)p/i, 'eng$1p');
  }

  const total = data.total_pages || (data.start_page && data.end_page ? (data.end_page - data.start_page + 1) : 10);
  const start = data.start_page || 1;
  const end = data.end_page || (start + total - 1);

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
 * Generate prioritized candidate URLs for rendering HTML lessons.
 * Tries local files in /courses/ first so copied files in public work immediately,
 * followed by /static-courses/, remote R2 bucket CDN, and backend API endpoints.
 */
export function generateHtmlCandidates(data: any, customBaseUrl?: string): string[] {
  const subject = (data?.subject_code || data?.course_slug || data?.course || '').toLowerCase().trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const rawLesson = String(data?.lesson_code || '').trim();

  const isLiterature = subject.includes('adb') || subject.includes('adab') || subject.includes('adeb');
  const mappedFolder = data?.htmlfolder || COURSE_FOLDERS[subject] || COURSE_FOLDERS[data?.course_slug] || subject;
  
  const folders = [...new Set([
    mappedFolder,
    data?.htmlfolder,
    COURSE_FOLDERS[subject],
    COURSE_FOLDERS[data?.course_slug],
    ...(isLiterature ? ['adeb', 'adab10', 'adab11', 'adab12p1', 'adab'] : []),
    subject,
    data?.course_slug,
    subject.startsWith('mth') ? subject.replace(/^mth/, 'math') : null,
    subject.startsWith('math') ? subject.replace(/^math/, 'mth') : null,
    subject.startsWith('nhw') ? subject.replace(/^nhw/, 'nahw') : null,
    subject.startsWith('ar') && !subject.startsWith('ara') ? subject.replace(/^ar/, 'ara') : null,
    subject.startsWith('ara') ? subject.replace(/^ara/, 'ar') : null,
    subject.startsWith('hst') ? subject.replace(/^hst/, 'hist') : null,
    subject.startsWith('chm') ? subject.replace(/^chm/, 'chem') : null,
    subject.startsWith('bio') ? subject.replace(/^bio/, 'bioearth') : null,
    subject.startsWith('fkh') ? subject.replace(/^fkh/, 'fiqh') : null,
    subject.startsWith('hdth') ? subject.replace(/^hdth/, 'hadith') : null,
    subject.startsWith('qrn') ? subject.replace(/^qrn/, 'quran') : null,
    subject.startsWith('rd') ? subject.replace(/^rd/, 'read') : null,
  ].filter(Boolean))] as string[];

  const uNum = u.replace(/\D+/g, '') || '1';
  const lNum = l.replace(/\D+/g, '') || '1';

  const relativePaths: string[] = [];

  // 1. Explicit DB / metadata paths (e.g. lesson_html, html_url)
  const explicit = data?.lesson_html || data?.html_url;
  if (explicit) {
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      return [explicit];
    }
    const cleanPath = explicit.replace(/\\/g, '/').replace(/^\/?(courses\/|course\/|dataof\/subcourses\/|subcourses\/)/i, '').replace(/^\/+/, '');
    relativePaths.push(cleanPath);
  }

  // 2. Standard pattern variations for all candidate folders
  for (const f of folders) {
    // If math or mth, prioritize units/unitX/lessonY.html
    if (f.startsWith('math') || f.startsWith('mth')) {
      relativePaths.push(`${f}/units/unit${uNum}/lesson${lNum}.html`);
      relativePaths.push(`${f}/units/unit${uNum}/lesson_${lNum}.html`);
      relativePaths.push(`${f}/unit${uNum}/lesson${lNum}.html`);
      relativePaths.push(`${f}/units/${u}/${l}.html`);
    }

    relativePaths.push(`${f}/${f}_${u}${l}.html`);
    relativePaths.push(`${f}/${f}${u}${l}.html`);
    relativePaths.push(`${f}/${u}${l}.html`);
    relativePaths.push(`${f}/${f}_${u}.html`);
    relativePaths.push(`${f}/${f}${u}.html`);
    relativePaths.push(`${f}/${f}_u${uNum}l${lNum}-lesson.html`);
    relativePaths.push(`${f}/${f}_${u}${l}_premium.html`);

    // Nested unit subfolders (e.g. math10p1/units/unit1/lesson1.html, sci8p2/html/u10l1.html)
    relativePaths.push(`${f}/units/unit${uNum}/lesson${lNum}.html`);
    relativePaths.push(`${f}/units/unit${uNum}/lesson_${lNum}.html`);
    relativePaths.push(`${f}/units/${u}/${l}.html`);
    relativePaths.push(`${f}/unit${uNum}/lesson${lNum}.html`);
    relativePaths.push(`${f}/html/${u}${l}.html`);
    relativePaths.push(`${f}/html/${f}_${u}${l}.html`);
    relativePaths.push(`${f}/lesson-output/unit${uNum}/lesson${lNum}.html`);

    if (rawLesson && rawLesson !== l && rawLesson !== `${u}${l}`) {
      relativePaths.push(`${f}/${rawLesson}.html`);
      relativePaths.push(`${f}/${f}_${rawLesson}.html`);
      relativePaths.push(`${f}/units/unit${uNum}/${rawLesson}.html`);
      if (rawLesson.startsWith(f)) {
        relativePaths.push(`${f}/${rawLesson}.html`);
      }
    }
  }
  const uniqueRelative = [...new Set(relativePaths.filter(Boolean))];

  const isLocalDev = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );

  const candidates: string[] = [];
  if (isLocalDev) {
    // Local dev: try /courses/ first (Vite serves from public dir)
    for (const rel of uniqueRelative) {
      candidates.push(`/courses/${rel}`);
      candidates.push(`/course/${rel}`);
    }
  }

  // Remote R2 base (always add as candidates)
  const r2Base = (R2_HTML_BASE || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev').replace(/\/$/, '');
  for (const rel of uniqueRelative) {
    candidates.push(`${r2Base}/${rel}`);
  }

  // Remote customBase fallback candidates
  if (customBaseUrl) {
    const customBase = customBaseUrl.replace(/\/$/, '');
    for (const rel of uniqueRelative) {
      candidates.push(`${customBase}/${rel}`);
      candidates.push(`${customBase}/courses/${rel}`);
    }
  }

  return [...new Set(candidates)];
}

// Global in-memory cache for validated HTML lesson URLs
// Maps cacheKey ('subject_unit_lesson_customBase') -> resolvedUrl | null
const htmlResolvedCache = new Map<string, string | null>();

/**
 * Inspects returned HTML content to determine if it is a single-page application fallback (e.g. Vercel index.html).
 */
export function isSpaFallbackHtml(text: string): boolean {
  if (!text || typeof text !== 'string') return true;
  const sample = text.slice(0, 15000);
  if (
    sample.includes('<div id="root">') ||
    sample.includes('id="splash-preloader"') ||
    sample.includes('المدرسة الرقمية الذكية') ||
    sample.includes('Smart Digital School') ||
    sample.includes('/src/main.tsx') ||
    sample.includes('name="description" content="LMS') ||
    sample.includes('تسجيل الدخول')
  ) {
    return true;
  }
  // Must contain minimal HTML structure
  if (!sample.includes('<') || (!sample.includes('<html') && !sample.includes('<!DOCTYPE') && !sample.includes('<body') && !sample.includes('<div'))) {
    return true;
  }
  return false;
}

/**
 * High-performance resolver for HTML course lessons.
 * Caches positive & negative probe results in-memory (0ms hits on subsequent checks).
 * Prioritizes local files in public/courses and public/course before any remote probing.
 */
export async function resolveValidHtmlUrl(
  data: any,
  customBaseUrl?: string,
  signal?: AbortSignal
): Promise<string | null> {
  const subject = (data?.subject_code || data?.course_slug || data?.course || '').toLowerCase().trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const rawLesson = String(data?.lesson_code || '').trim();
  const customBase = (customBaseUrl || data?.htmlbaseurl || data?.html_base_url || '').replace(/\/$/, '');

  const cacheKey = `${subject}_${u}_${l}_${rawLesson}_${customBase}`;
  if (htmlResolvedCache.has(cacheKey)) {
    return htmlResolvedCache.get(cacheKey) ?? null;
  }

  // Explicit full URL in data
  if (data?.lesson_html || data?.html_url) {
    const explicit = String(data.lesson_html || data.html_url).trim();
    if (explicit.startsWith('http://') || explicit.startsWith('https://')) {
      htmlResolvedCache.set(cacheKey, explicit);
      return explicit;
    }
  }

  // Scoped folder candidates
  const isLiterature = subject.includes('adb') || subject.includes('adab') || subject.includes('adeb');
  const mappedFolder = data?.htmlfolder || COURSE_FOLDERS[subject] || COURSE_FOLDERS[data?.course_slug] || subject;
  
  const folders = [...new Set([
    mappedFolder,
    data?.htmlfolder,
    COURSE_FOLDERS[subject],
    COURSE_FOLDERS[data?.course_slug],
    ...(isLiterature ? ['adeb', 'adab10', 'adab11', 'adab12p1', 'adab'] : []),
    subject,
    data?.course_slug,
    subject.startsWith('mth') ? subject.replace(/^mth/, 'math') : null,
    subject.startsWith('math') ? subject.replace(/^math/, 'mth') : null,
    subject.startsWith('nhw') ? subject.replace(/^nhw/, 'nahw') : null,
    subject.startsWith('ar') && !subject.startsWith('ara') ? subject.replace(/^ar/, 'ara') : null,
    subject.startsWith('ara') ? subject.replace(/^ara/, 'ar') : null,
    subject.startsWith('hst') ? subject.replace(/^hst/, 'hist') : null,
    subject.startsWith('chm') ? subject.replace(/^chm/, 'chem') : null,
    subject.startsWith('bio') ? subject.replace(/^bio/, 'bioearth') : null,
    subject.startsWith('fkh') ? subject.replace(/^fkh/, 'fiqh') : null,
    subject.startsWith('hdth') ? subject.replace(/^hdth/, 'hadith') : null,
    subject.startsWith('qrn') ? subject.replace(/^qrn/, 'quran') : null,
    subject.startsWith('rd') ? subject.replace(/^rd/, 'read') : null,
  ].filter(Boolean))] as string[];

  const uNum = u.replace(/\D+/g, '') || '1';
  const lNum = l.replace(/\D+/g, '') || '1';

  // Highly prioritized candidate list covering all local courses naming schemes
  const relativePaths: string[] = [];
  if (data?.lesson_html || data?.html_url) {
    const clean = String(data.lesson_html || data.html_url)
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/^(courses|course|dataof\/subcourses|subcourses)\//i, '');
    relativePaths.push(clean);
  }

  for (const f of folders) {
    // Direct lesson files in course folder
    relativePaths.push(`${f}/${f}_${u}${l}.html`);
    relativePaths.push(`${f}/${f}${u}${l}.html`);
    relativePaths.push(`${f}/${u}${l}.html`);
    relativePaths.push(`${f}/${f}_${u}.html`);
    relativePaths.push(`${f}/${f}${u}.html`);
    relativePaths.push(`${f}/${f}_u${uNum}l${lNum}-lesson.html`);
    relativePaths.push(`${f}/${f}_${u}${l}_premium.html`);

    // Nested unit subfolders (e.g. math10p1/units/unit1/lesson1.html, sci8p2/html/u10l1.html)
    relativePaths.push(`${f}/units/unit${uNum}/lesson${lNum}.html`);
    relativePaths.push(`${f}/units/unit${uNum}/lesson_${lNum}.html`);
    relativePaths.push(`${f}/units/${u}/${l}.html`);
    relativePaths.push(`${f}/unit${uNum}/lesson${lNum}.html`);
    relativePaths.push(`${f}/html/${u}${l}.html`);
    relativePaths.push(`${f}/html/${f}_${u}${l}.html`);
    relativePaths.push(`${f}/lesson-output/unit${uNum}/lesson${lNum}.html`);

    if (rawLesson && rawLesson !== l && rawLesson !== `${u}${l}`) {
      relativePaths.push(`${f}/${rawLesson}.html`);
      relativePaths.push(`${f}/${f}_${rawLesson}.html`);
      relativePaths.push(`${f}/units/unit${uNum}/${rawLesson}.html`);
      if (rawLesson.startsWith(f)) {
        relativePaths.push(`${f}/${rawLesson}.html`);
      }
    }
  }
  const uniqueRelative = [...new Set(relativePaths.filter(Boolean))];

  const isLocalDev = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );

  // 1. Local /courses/ candidates — only in dev (skip in production to avoid SPA fallback noise)
  const localCandidateUrls: string[] = [];
  if (isLocalDev) {
    for (const rel of uniqueRelative) {
      localCandidateUrls.push(`/courses/${rel}`);
    }
    for (const rel of uniqueRelative) {
      localCandidateUrls.push(`/course/${rel}`);
    }
  }

  async function probeCandidateUrl(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { method: 'HEAD', signal });
      if (!res.ok) return false;
      const cType = res.headers.get('content-type') || '';
      if (cType.includes('text/html') || cType === '') {
        const getRes = await fetch(url, { method: 'GET', signal });
        if (!getRes.ok) return false;
        const text = await getRes.text();
        return !isSpaFallbackHtml(text);
      }
      return true;
    } catch (e: any) {
      if (e?.name === 'AbortError') throw e;
      return false;
    }
  }

  // Probe local candidate URLs in fast parallel batches of 5
  const BATCH_SIZE = 5;
  for (let i = 0; i < localCandidateUrls.length; i += BATCH_SIZE) {
    if (signal?.aborted) return null;
    const batch = localCandidateUrls.slice(i, i + BATCH_SIZE);
    try {
      const results = await Promise.all(
        batch.map(async (url) => {
          const ok = await probeCandidateUrl(url);
          return ok ? url : null;
        })
      );
      const found = results.find(Boolean);
      if (found) {
        htmlResolvedCache.set(cacheKey, found);
        return found;
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return null;
    }
  }

  // 2. Remote candidates (customBase or default Cloudflare R2 CDN)
  const remoteBase = customBase || R2_HTML_BASE;
  if (remoteBase) {
    const remoteCandidateUrls: string[] = [];
    for (const rel of uniqueRelative) {
      remoteCandidateUrls.push(`${remoteBase}/${rel}`);
      remoteCandidateUrls.push(`${remoteBase}/courses/${rel}`);
    }

    const prioritizedRemote = [...new Set(remoteCandidateUrls)].slice(0, 15);
    for (let i = 0; i < prioritizedRemote.length; i += BATCH_SIZE) {
      if (signal?.aborted) return null;
      const batch = prioritizedRemote.slice(i, i + BATCH_SIZE);
      try {
        const results = await Promise.all(
          batch.map(async (url) => {
            const ok = await probeCandidateUrl(url);
            return ok ? url : null;
          })
        );
        const found = results.find(Boolean);
        if (found) {
          htmlResolvedCache.set(cacheKey, found);
          return found;
        }
      } catch (e: any) {
        if (e?.name === 'AbortError') return null;
      }
    }
  }

  // Not found
  htmlResolvedCache.set(cacheKey, null);
  return null;
}

// Generate URL for HTML Lessons
export function generateHtmlUrl(data: any, customBaseUrl?: string, token?: string): string {
  const isLocalDev = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );
  // In local dev, serve from /courses (Vite public dir). In production, use R2 directly.
  const defaultBase = isLocalDev ? '/courses' : (R2_HTML_BASE || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev');
  const base = (customBaseUrl || defaultBase).replace(/\/$/, '');
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';

  // 1. Explicit DB field
  const explicit = data?.lesson_html || data?.html_url;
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

// Generate URL for Cloudflare Pages HTML Lesson Viewer (Public & Clean)
export function generateCloudflareHtmlViewerUrl(data: any, customPagesUrl?: string, token?: string): string {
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


