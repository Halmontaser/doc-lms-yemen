/**
 * CSV-backed course cache.
 * Loads from public/courses_data.csv for instant first render,
 * then refreshes from Supabase in the background.
 */

import type { CourseData, CourseFeatures } from '../components/CourseCard';
import { supabase } from '../lib/supabase';
import { toSafeAssetUrl } from '../lib/apiConfig';
import { resolveK12Course } from '../lib/k12CourseResolver';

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
  if (cols.length < 10) return null;

  const filename = (cols[0] || '').replace(/^\uFEFF/, '').trim();
  if (!filename || filename.toLowerCase() === 'filename') return null;
  const fullTitle = (cols[1] || '').trim();
  const subjectCell = (cols[2] || '').trim();
  const subjectCode = (cols[3] || '').trim();
  const parentCode = (cols[4] || '').trim() || null;
  const isMaster = parseBool(cols[5] || '');
  const rawGrade = parseMaybeInt(cols[6] || '');
  const rawPart = parseMaybeInt(cols[7] || '');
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
  const resolved = resolveK12Course({
    courseSlug: subjectCode,
    subjectCode,
    filename,
    title: fullTitle,
    subject: subjectCell,
    explicitGrade: rawGrade,
    explicitPart: rawPart,
  });

  return {
    filename,
    title: resolved.canonicalArabicTitle || fullTitle || filename,
    cover_image_url: coverImage,
    subject_code: subjectCode || resolved.courseSlug,
    parent_subject_code: parentCode,
    is_master: isMaster,
    grade: resolved.grade,
    part: resolved.part ?? rawPart,
    subject: resolved.canonicalArabicSubject || subjectCode.match(/^([a-z]+)\d/i)?.[1] || undefined,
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

  const isNode = typeof window === 'undefined' && typeof process !== 'undefined' && Boolean((process as any).versions?.node);
  if (isNode) {
    try {
      const fsMod = 'node:fs';
      const pathMod = 'node:path';
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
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

  _loadPromise = (async () => {
    try {
      const res = await fetch(toSafeAssetUrl('/courses_data.csv'));
      if (res.ok) {
        const text = await res.text();
        if (!text.trim().startsWith('<!DOCTYPE') && !text.trim().startsWith('<html')) {
          const parsed = text
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .map(parseRow)
            .filter((c): c is CourseData => c !== null);
          if (parsed.length > 0) {
            _csvCache = parsed;
            return _csvCache;
          }
        }
      }
    } catch (err) {
      console.warn('CSV fetch failed, trying Supabase courses:', err);
    }

    try {
      const { data, error } = await supabase.from('courses').select('*');
      if (!error && data && data.length > 0) {
        _csvCache = data.map((row: any) => ({
          filename: `${row.slug || row.id}.json`,
          title: row.title || row.slug,
          cover_image_url: row.img_url || null,
          subject_code: row.slug || undefined,
          parent_subject_code: row.metadata?.parent_subject_code || null,
          is_master: row.metadata?.is_master ?? true,
          grade: row.grade ? parseInt(String(row.grade).replace(/\D/g, ''), 10) : null,
          part: row.metadata?.part ?? 1,
          subject: row.subject || (row.slug ? row.slug.match(/^([a-z]+)\d/i)?.[1] : undefined),
          units_count: row.metadata?.units_count || 6,
          lessons_count: row.metadata?.lessons_count || 30,
          features: {
            has_content: true,
            has_html: true,
            has_printed: true,
            has_questions: true,
            has_flashcards: true,
            has_videos: true,
            has_classroom: false,
          }
        }));
        return _csvCache;
      }
    } catch (dbErr) {
      console.warn('Supabase courses query failed:', dbErr);
    }

    _loadPromise = null;
    return [] as CourseData[];
  })();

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
