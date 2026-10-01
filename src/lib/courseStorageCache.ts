/**
 * High-Speed Persistent Cache for Course Structures & Lesson Activities.
 * Uses Memory Cache -> CacheStorage (Service Worker compatible) -> LocalStorage fallback.
 * Guarantees zero-downtime and 0ms instant re-renders once downloaded.
 */

import type { CourseStructureData, LessonActivityData } from '../services/courseApi';

const STRUCTURE_CACHE_NAME = 'lms-course-structures-v3';
const LESSON_CACHE_NAME = 'lms-lesson-activities-v3';
const CACHE_EXPIRY_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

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

export async function getCachedCourseStructure(courseSlug: string): Promise<CourseStructureData | null> {
  const normalizedKey = courseSlug.trim().toLowerCase();

  // Tier 1: In-Memory (0ms)
  const mem = memoryStructureCache.get(normalizedKey);
  if (mem && (Date.now() - mem.timestamp < CACHE_EXPIRY_MS)) {
    return mem.data;
  }

  // Tier 2: CacheStorage API (Standard Web / Service Worker storage)
  if (hasCacheStorage()) {
    try {
      const cache = await caches.open(STRUCTURE_CACHE_NAME);
      const cachedResponse = await cache.match(`/cache/structure/${encodeURIComponent(normalizedKey)}`);
      if (cachedResponse && cachedResponse.ok) {
        const data: CourseStructureData = await cachedResponse.json();
        memoryStructureCache.set(normalizedKey, { data, timestamp: Date.now() });
        return data;
      }
    } catch (_e) {}
  }

  // Tier 3: LocalStorage fallback
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`course_struct_${normalizedKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          memoryStructureCache.set(normalizedKey, { data: parsed.data, timestamp: parsed.timestamp || Date.now() });
          return parsed.data;
        }
      }
    } catch (_e) {}
  }

  return null;
}

export async function setCachedCourseStructure(courseSlug: string, data: CourseStructureData): Promise<void> {
  if (!courseSlug || !data) return;
  const normalizedKey = courseSlug.trim().toLowerCase();
  const timestamp = Date.now();

  // Save to Memory
  memoryStructureCache.set(normalizedKey, { data, timestamp });

  // Save to CacheStorage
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
      await cache.put(`/cache/structure/${encodeURIComponent(normalizedKey)}`, response);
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

export async function clearCourseStructureCache(courseSlug?: string): Promise<void> {
  if (courseSlug) {
    const normalizedKey = courseSlug.trim().toLowerCase();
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
  } else {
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
}

// ══════════════════════════════════════════════════════════════
// LESSON ACTIVITY DATA CACHING
// ══════════════════════════════════════════════════════════════

export async function getCachedLessonActivity(lessonId: string): Promise<LessonActivityData | null> {
  const normalizedKey = lessonId.trim();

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

export async function setCachedLessonActivity(lessonId: string, data: LessonActivityData): Promise<void> {
  if (!lessonId || !data) return;
  const normalizedKey = lessonId.trim();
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
