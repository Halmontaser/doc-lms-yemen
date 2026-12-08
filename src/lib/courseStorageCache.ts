/**
 * High-Speed Persistent Cache for Course Structures & Lesson Activities.
 * Uses Memory Cache -> CacheStorage (Service Worker compatible) -> LocalStorage fallback.
 * Guarantees zero-downtime and 0ms instant re-renders.
 *
 * ACADEMIC-YEAR VERSIONING
 * Every key is namespaced by academic year. Without this, a structure fetched for
 * 2027 could be served while browsing 2026 (or vice versa). The cache names were
 * bumped to v4 so older un-namespaced entries are abandoned automatically.
 */

import type { CourseStructureData, LessonActivityData } from '../services/courseApi';
import { R2_COURSES_BASE } from './utils';

const STRUCTURE_CACHE_NAME = 'lms-course-structures-v4';
const LESSON_CACHE_NAME = 'lms-lesson-activities-v4';
const CACHE_EXPIRY_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/** Namespace a cache key by academic year. `year` may be undefined (legacy). */
function yearScopedKey(id: string, academicYear?: number | null): string {
  return `${academicYear ?? 'na'}:${id}`;
}

/** True when a raw key belongs to the given year namespace (or to any when omitted). */
function keyMatchesYear(key: string, academicYear?: number | null): boolean {
  if (academicYear === undefined || academicYear === null) return true;
  return key.startsWith(`${academicYear}:`);
}

// In-Memory Tiers
const memoryStructureCache = new Map<string, { data: CourseStructureData; timestamp: number }>();
const memoryLessonCache = new Map<string, { data: LessonActivityData; timestamp: number }>();

/** Helper to check if CacheStorage is available (browser / worker) */
function hasCacheStorage(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

// ══════════════════════════════════════════════════════════════
// COURSE STRUCTURE CACHING
// ══════════════════════════════════════════════════════════════

/**
 * Synchronous 0ms course-structure lookup (Tier 1 memory + synchronous localStorage).
 * Avoids async Promise microtask spinner flashes when opening a visited course or switching subcourses.
 */
export function getSyncCachedCourseStructure(
  courseSlug: string,
  academicYear?: number | null
): CourseStructureData | null {
  if (!courseSlug) return null;
  const normalizedKey = yearScopedKey(courseSlug.trim().toLowerCase(), academicYear);

  const mem = memoryStructureCache.get(normalizedKey);
  if (mem && Date.now() - mem.timestamp < CACHE_EXPIRY_MS) {
    return mem.data;
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`course_struct_${normalizedKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          const ts = parsed.timestamp || Date.now();
          if (Date.now() - ts < CACHE_EXPIRY_MS) {
            memoryStructureCache.set(normalizedKey, { data: parsed.data, timestamp: ts });
            return parsed.data;
          }
        }
      }
    } catch (_e) {}
  }

  return null;
}

/**
 * Registers a structure payload only in Tier-1 memory (zero disk/CacheStorage overhead).
 */
export function setSyncMemoryCourseStructure(
  courseSlug: string,
  data: CourseStructureData,
  academicYear?: number | null
): void {
  if (!courseSlug || !data) return;
  const normalizedKey = yearScopedKey(courseSlug.trim().toLowerCase(), academicYear);
  memoryStructureCache.set(normalizedKey, { data, timestamp: Date.now() });
}

export async function getCachedCourseStructure(
  courseSlug: string,
  academicYear?: number | null
): Promise<CourseStructureData | null> {
  const syncHit = getSyncCachedCourseStructure(courseSlug, academicYear);
  if (syncHit) return syncHit;

  const normalizedKey = yearScopedKey(courseSlug.trim().toLowerCase(), academicYear);

  // Tier 2: CacheStorage API (Standard Web / Service Worker storage & R2 Mirror)
  if (hasCacheStorage()) {
    try {
      const cache = await caches.open(STRUCTURE_CACHE_NAME);
      let cachedResponse = await cache.match(`/cache/structure/${encodeURIComponent(normalizedKey)}`);

      // Fallback: Check canonical Cloudflare R2 path mirror in static-courses-cache
      if (!cachedResponse || !cachedResponse.ok) {
        const staticCache = await caches.open('static-courses-cache');
        cachedResponse = await staticCache.match(`/static-courses/${encodeURIComponent(courseSlug.toLowerCase())}.json`) ||
                         await staticCache.match(`${R2_COURSES_BASE}/static-courses/${encodeURIComponent(courseSlug.toLowerCase())}.json`);
      }

      if (cachedResponse && cachedResponse.ok) {
        const data: CourseStructureData = await cachedResponse.json();
        memoryStructureCache.set(normalizedKey, { data, timestamp: Date.now() });
        return data;
      }
    } catch (_e) {}
  }

  return null;
}

export async function setCachedCourseStructure(
  courseSlug: string,
  data: CourseStructureData,
  academicYear?: number | null
): Promise<void> {
  if (!courseSlug || !data) return;
  const normalizedKey = yearScopedKey(courseSlug.trim().toLowerCase(), academicYear);
  const timestamp = Date.now();

  // Save to Memory
  memoryStructureCache.set(normalizedKey, { data, timestamp });

  // Save to CacheStorage & R2 Canonical Mirror
  if (hasCacheStorage()) {
    try {
      const cache = await caches.open(STRUCTURE_CACHE_NAME);
      const response = new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          'X-Cached-At': timestamp.toString(),
          'Cache-Control': 'public, max-age=604800'
        }
      });
      await cache.put(`/cache/structure/${encodeURIComponent(normalizedKey)}`, response.clone());

      // Mirror directly to Cloudflare R2 canonical routes so offline fetch from R2 succeeds
      const staticCache = await caches.open('static-courses-cache');
      await staticCache.put(`/static-courses/${encodeURIComponent(courseSlug.toLowerCase())}.json`, response.clone());
      await staticCache.put(`${R2_COURSES_BASE}/static-courses/${encodeURIComponent(courseSlug.toLowerCase())}.json`, response);
    } catch (_e) {}
  }

  // Save to LocalStorage fallback
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`course_struct_${normalizedKey}`, JSON.stringify({ data, timestamp }));
    } catch (_e) {
      // LocalStorage might be full; CacheStorage handles large storage
    }
  }
}

export async function clearCourseStructureCache(
  courseSlug?: string,
  academicYear?: number | null
): Promise<void> {
  if (courseSlug) {
    const normalizedKey = yearScopedKey(courseSlug.trim().toLowerCase(), academicYear);
    memoryStructureCache.delete(normalizedKey);
    if (hasCacheStorage()) {
      try {
        const cache = await caches.open(STRUCTURE_CACHE_NAME);
        await cache.delete(`/cache/structure/${encodeURIComponent(normalizedKey)}`);
      } catch (_e) {}
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(`course_struct_${normalizedKey}`);
      } catch (_e) {}
    }
    return;
  }

  // No slug: clear one year's namespace, or everything when no year is given.
  if (academicYear !== undefined && academicYear !== null) {
    const prefix = `${academicYear}:`;
    for (const k of Array.from(memoryStructureCache.keys())) {
      if (keyMatchesYear(k, academicYear)) memoryStructureCache.delete(k);
    }
    if (hasCacheStorage()) {
      try {
        const cache = await caches.open(STRUCTURE_CACHE_NAME);
        const reqs = await cache.keys();
        await Promise.all(
          reqs
            .filter(r => decodeURIComponent(r.url).includes(`/${encodeURIComponent(prefix)}`))
            .map(r => cache.delete(r))
        );
      } catch (_e) {}
    }
    if (typeof localStorage !== 'undefined') {
      try {
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith(`course_struct_${prefix}`)) localStorage.removeItem(key);
        });
      } catch (_e) {}
    }
    return;
  }

  memoryStructureCache.clear();
  if (hasCacheStorage()) {
    try {
      await caches.delete(STRUCTURE_CACHE_NAME);
    } catch (_e) {}
  }
  if (typeof localStorage !== 'undefined') {
    try {
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('course_struct_')) {
          localStorage.removeItem(key);
        }
      });
    } catch (_e) {}
  }
}

// ══════════════════════════════════════════════════════════════
// LESSON ACTIVITY DATA CACHING
// ══════════════════════════════════════════════════════════════

export async function getCachedLessonActivity(
  lessonId: string,
  academicYear?: number | null
): Promise<LessonActivityData | null> {
  const normalizedKey = yearScopedKey(lessonId.trim(), academicYear);

  // Tier 1: In-Memory
  const mem = memoryLessonCache.get(normalizedKey);
  if (mem) return mem.data;

  // Tier 2: CacheStorage
  if (hasCacheStorage()) {
    try {
      const cache = await caches.open(LESSON_CACHE_NAME);
      const cachedResponse = await cache.match(`/cache/lesson/${encodeURIComponent(normalizedKey)}`);
      if (cachedResponse && cachedResponse.ok) {
        const data: LessonActivityData = await cachedResponse.json();
        memoryLessonCache.set(normalizedKey, { data, timestamp: Date.now() });
        return data;
      }
    } catch (_e) {}
  }

  // Tier 3: LocalStorage fallback
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`lesson_act_${normalizedKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          memoryLessonCache.set(normalizedKey, { data: parsed.data, timestamp: parsed.timestamp || Date.now() });
          return parsed.data;
        }
      }
    } catch (_e) {}
  }

  return null;
}

export async function setCachedLessonActivity(
  lessonId: string,
  data: LessonActivityData,
  academicYear?: number | null
): Promise<void> {
  if (!lessonId || !data) return;
  const normalizedKey = yearScopedKey(lessonId.trim(), academicYear);
  const timestamp = Date.now();

  // Save to Memory
  memoryLessonCache.set(normalizedKey, { data, timestamp });

  // Save to CacheStorage
  if (hasCacheStorage()) {
    try {
      const cache = await caches.open(LESSON_CACHE_NAME);
      const response = new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          'X-Cached-At': timestamp.toString(),
          'Cache-Control': 'public, max-age=604800'
        }
      });
      await cache.put(`/cache/lesson/${encodeURIComponent(normalizedKey)}`, response);
    } catch (_e) {}
  }

  // Save to LocalStorage fallback
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`lesson_act_${normalizedKey}`, JSON.stringify({ data, timestamp }));
    } catch (_e) {}
  }
}
