/**
 * CSV-backed course cache.
 * Loads from public/courses_data.csv for instant first render,
 * then refreshes from Supabase in the background.
 */

import type { CourseData, CourseFeatures } from '../components/CourseCard';

function parseBool(v: string): boolean {
  const s = (v || '').trim().toLowerCase();
  return s === 'yes' || s === 'true' || s === '1';
}

function parseMaybeInt(v: string): number | null {
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { result.push(current); current = ''; }
    else { current += ch; }
  }
  result.push(current);
  return result;
}

function parseRow(row: string): CourseData | null {
  const cols = parseCSVLine(row);
  if (cols.length < 10 || !cols[0]?.trim()) return null;

  const filename = cols[0].trim();
  const fullTitle = (cols[1] || '').trim();
  const subjectCode = (cols[3] || '').trim();
  const parentCode = (cols[4] || '').trim() || null;
  const isMaster = parseBool(cols[5] || '');
  const grade = parseMaybeInt(cols[6] || '');
  const part = parseMaybeInt(cols[7] || '');
  const units = parseMaybeInt(cols[8] || '');
  const lessons = parseMaybeInt(cols[9] || '');

  const features: CourseFeatures = {
    has_content: parseBool(cols[10] || ''),
    has_html: parseBool(cols[11] || ''),
    has_printed: parseBool(cols[12] || ''),
    has_questions: parseBool(cols[13] || ''),
    has_flashcards: parseBool(cols[14] || ''),
    has_videos: parseBool(cols[15] || ''),
    has_classroom: parseBool(cols[16] || ''),
  };

  const coverImage = (cols[17] || '').trim() || null;
  const subjectFromCode = subjectCode.match(/^([a-z]+)\d/i)?.[1] || undefined;

  return {
    filename,
    title: fullTitle || filename,
    cover_image_url: coverImage,
    subject_code: subjectCode || undefined,
    parent_subject_code: parentCode,
    is_master: isMaster,
    grade,
    part,
    subject: subjectFromCode,
    units_count: units ?? undefined,
    lessons_count: lessons ?? undefined,
    features,
  };
}

let _csvCache: CourseData[] | null = null;
let _loadPromise: Promise<CourseData[]> | null = null;

/** Load CSV cache — fast, no DB needed. Works in browser and Node.js test environments. */
export async function loadCsvCache(): Promise<CourseData[]> {
  if (_csvCache && _csvCache.length > 0) return _csvCache;
  if (_loadPromise) return _loadPromise;

  const isNode = typeof process !== 'undefined' && Boolean((process as any).versions?.node);
  if (isNode) {
    try {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const csvPath = path.resolve(process.cwd(), 'public/courses_data.csv');
      if (fs.existsSync(csvPath)) {
        const text = fs.readFileSync(csvPath, 'utf-8');
        _csvCache = text
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 0)
          .map(parseRow)
          .filter((c: any): c is CourseData => c !== null);
        return _csvCache;
      }
    } catch (_) {}
  }

  _loadPromise = fetch('/courses_data.csv')
    .then(res => res.text())
    .then(text => {
      _csvCache = text
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(parseRow)
        .filter((c): c is CourseData => c !== null);
      return _csvCache!;
    })
    .catch(err => {
      console.warn('CSV cache load failed:', err);
      _loadPromise = null;
      return [] as CourseData[];
    });

  return _loadPromise;
}

/** Synchronous getter — returns cached data if loaded, else empty. */
export function getCsvCacheSync(): CourseData[] {
  return _csvCache || [];
}

/** Replace the cache with fresh Supabase data. */
export function updateCsvCache(courses: CourseData[]): void {
  _csvCache = courses;
}
