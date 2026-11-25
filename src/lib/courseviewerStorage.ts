/**
 * CourseViewer Offline Storage Engine
 * Interoperable with Cloudflare Pages CourseViewer (courseviewer.lms-yemen.com)
 * 
 * Provides:
 * 1. IndexedDB 'CourseViewerLocalDB' (v1) with stores: lessons, units, download_queue.
 * 2. CacheStorage 'courseviewer-media-v1' for audio TTS voiceovers, visual media, and strictly 900px WebP printed pages.
 */

import { cleanUnitCode, cleanLessonCode } from './utils';

export const COURSEVIEWER_DB_NAME = 'CourseViewerLocalDB';
export const COURSEVIEWER_DB_VERSION = 1;

export const STORE_CV_LESSONS = 'lessons';
export const STORE_CV_UNITS = 'units';
export const STORE_CV_DOWNLOAD_QUEUE = 'download_queue';

export const COURSEVIEWER_MEDIA_CACHE_NAME = 'courseviewer-media-v1';

export interface LocalLessonRecord {
  lessonKey: string; // e.g. "bio10p1/u1/l1/1v_nRmh_wh"
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  title: string;
  description?: string;
  scenesCount: number;
  sizeBytes: number;
  classroomData: any;
  downloadedAt: number;
  mediaFiles: string[];
  hasPrintedPages?: boolean;
  printedPagesRange?: { start: number; end: number };
  isComplete: boolean;
}

export interface LocalUnitRecord {
  unitKey: string; // e.g. "bio10p1/u1"
  subject: string;
  unit: string;
  title?: string;
  totalLessons: number;
  downloadedLessons: number;
  updatedAt: number;
}

export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'completed' | 'error';

export interface DownloadTaskRecord {
  taskId: string;
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  title: string;
  zipUrl?: string;
  status: DownloadStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  errorMessage?: string;
  createdAt: number;
  completedAt?: number;
}

export function buildCvLessonKey(subject: string, unit: string, lesson: string, classroomId: string): string {
  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();
  const c = (classroomId || '').trim();
  return `${s}/${u}/${l}/${c}`;
}

export function buildCvUnitKey(subject: string, unit: string): string {
  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  return `${s}/${u}`;
}

export function normalizeCvMediaKey(key: string): string {
  const trimmed = (key || '').trim().split('?')[0];
  return trimmed.replace(/^\/+/, '');
}

// ══════════════════════════════════════════════════════════════
// IndexedDB: CourseViewerLocalDB
// ══════════════════════════════════════════════════════════════

let cvDbPromise: Promise<IDBDatabase | null> | null = null;

export function openCourseViewerDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (cvDbPromise) return cvDbPromise;

  cvDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(COURSEVIEWER_DB_NAME, COURSEVIEWER_DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(STORE_CV_LESSONS)) {
          const store = db.createObjectStore(STORE_CV_LESSONS, { keyPath: 'lessonKey' });
          store.createIndex('by_subject', 'subject', { unique: false });
          store.createIndex('by_unit', 'unit', { unique: false });
          store.createIndex('by_subject_unit', ['subject', 'unit'], { unique: false });
          store.createIndex('by_downloaded_at', 'downloadedAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_CV_UNITS)) {
          const store = db.createObjectStore(STORE_CV_UNITS, { keyPath: 'unitKey' });
          store.createIndex('by_subject', 'subject', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_CV_DOWNLOAD_QUEUE)) {
          const store = db.createObjectStore(STORE_CV_DOWNLOAD_QUEUE, { keyPath: 'taskId' });
          store.createIndex('by_status', 'status', { unique: false });
          store.createIndex('by_created_at', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        cvDbPromise = null;
        resolve(null);
      };
    } catch {
      cvDbPromise = null;
      resolve(null);
    }
  });

  return cvDbPromise;
}

export async function saveCvLocalLesson(record: LocalLessonRecord): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_CV_LESSONS, STORE_CV_UNITS], 'readwrite');
      const lessonStore = tx.objectStore(STORE_CV_LESSONS);
      const unitStore = tx.objectStore(STORE_CV_UNITS);

      lessonStore.put(record);

      const uKey = buildCvUnitKey(record.subject, record.unit);
      const unitReq = unitStore.get(uKey);
      unitReq.onsuccess = () => {
        const existing = unitReq.result as LocalUnitRecord | undefined;
        const unitRecord: LocalUnitRecord = existing || {
          unitKey: uKey,
          subject: record.subject,
          unit: cleanUnitCode(record.unit),
          title: `الوحدة ${cleanUnitCode(record.unit)}`,
          totalLessons: 0,
          downloadedLessons: 0,
          updatedAt: Date.now(),
        };
        unitRecord.downloadedLessons = (unitRecord.downloadedLessons || 0) + 1;
        unitRecord.updatedAt = Date.now();
        unitStore.put(unitRecord);
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getCvLocalLesson(
  subject: string,
  unit: string,
  lesson: string,
  classroomId: string
): Promise<LocalLessonRecord | null> {
  const db = await openCourseViewerDB();
  if (!db) return null;

  const key = buildCvLessonKey(subject, unit, lesson, classroomId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_LESSONS, 'readonly');
      const store = tx.objectStore(STORE_CV_LESSONS);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listCvLocalLessons(subject?: string, unit?: string): Promise<LocalLessonRecord[]> {
  const db = await openCourseViewerDB();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_LESSONS, 'readonly');
      const store = tx.objectStore(STORE_CV_LESSONS);
      let req: IDBRequest;

      if (subject && unit) {
        const idx = store.index('by_subject_unit');
        req = idx.getAll(IDBKeyRange.only([subject.trim().toLowerCase(), cleanUnitCode(unit).toLowerCase()]));
      } else if (subject) {
        const idx = store.index('by_subject');
        req = idx.getAll(IDBKeyRange.only(subject.trim().toLowerCase()));
      } else {
        req = store.getAll();
      }

      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteCvLocalLesson(
  subject: string,
  unit: string,
  lesson: string,
  classroomId: string
): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db) return;

  const key = buildCvLessonKey(subject, unit, lesson, classroomId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_LESSONS, 'readwrite');
      tx.objectStore(STORE_CV_LESSONS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteCvLocalUnit(subject: string, unit: string): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db) return;

  const lessons = await listCvLocalLessons(subject, unit);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_CV_LESSONS, STORE_CV_UNITS], 'readwrite');
      const lessonStore = tx.objectStore(STORE_CV_LESSONS);
      const unitStore = tx.objectStore(STORE_CV_UNITS);

      for (const l of lessons) {
        lessonStore.delete(l.lessonKey);
      }
      unitStore.delete(buildCvUnitKey(subject, unit));

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllCvStorage(): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_CV_LESSONS, STORE_CV_UNITS, STORE_CV_DOWNLOAD_QUEUE], 'readwrite');
      tx.objectStore(STORE_CV_LESSONS).clear();
      tx.objectStore(STORE_CV_UNITS).clear();
      tx.objectStore(STORE_CV_DOWNLOAD_QUEUE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ══════════════════════════════════════════════════════════════
// CacheStorage: courseviewer-media-v1
// ══════════════════════════════════════════════════════════════

export async function openCvMediaCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(COURSEVIEWER_MEDIA_CACHE_NAME);
  } catch {
    return null;
  }
}

export async function storeCvMediaBlob(urlOrKey: string, blob: Blob, mimeType?: string): Promise<void> {
  const cache = await openCvMediaCache();
  if (!cache) return;

  const cleanKey = normalizeCvMediaKey(urlOrKey);
  const cacheUrl = `https://local-media.courseviewer.internal/${cleanKey}`;
  const contentType = mimeType || blob.type || 'application/octet-stream';

  const response = new Response(blob, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(blob.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-CourseViewer-Cached': 'true',
    },
  });

  try {
    // Put under both internal protocol and raw/direct key if it was a full URL
    await cache.put(cacheUrl, response.clone());
    if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      await cache.put(urlOrKey, response.clone());
    }
  } catch (err) {
    console.warn('[courseviewerStorage] storeCvMediaBlob failed:', err);
  }
}

export async function getCvMediaBlob(urlOrKey: string): Promise<Blob | null> {
  const cache = await openCvMediaCache();
  if (!cache) return null;

  const cleanKey = normalizeCvMediaKey(urlOrKey);
  const cacheUrl = `https://local-media.courseviewer.internal/${cleanKey}`;

  let response = await cache.match(cacheUrl);
  if (!response && (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://'))) {
    response = await cache.match(urlOrKey);
  }

  if (response && response.ok) {
    return await response.blob();
  }

  const basename = cleanKey.split('/').pop();
  if (basename && basename !== cleanKey) {
    const baseMatch = await cache.match(`https://local-media.courseviewer.internal/${basename}`);
    if (baseMatch && baseMatch.ok) {
      return await baseMatch.blob();
    }
  }

  return null;
}

export function buildCvPageImageKey(subject: string, unit: string, lesson: string, pageNum: number): string {
  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();
  return `pages/${s}/${u}/${l}/page-${pageNum}-w900.webp`;
}

export async function storeCvPageImageBlob(
  subject: string,
  unit: string,
  lesson: string,
  pageNum: number,
  blob: Blob
): Promise<void> {
  const key = buildCvPageImageKey(subject, unit, lesson, pageNum);
  await storeCvMediaBlob(key, blob, 'image/webp');
  // Also cache under direct /pages/ URL for seamless edge proxy parity
  const directPath = `/pages/${subject.trim().toLowerCase()}/pages/page-${pageNum}-w900.webp`;
  await storeCvMediaBlob(directPath, blob, 'image/webp');
}

export async function deleteCvLessonMedia(mediaKeys: string[]): Promise<void> {
  const cache = await openCvMediaCache();
  if (!cache) return;

  for (const k of mediaKeys) {
    const cleanKey = normalizeCvMediaKey(k);
    await cache.delete(`https://local-media.courseviewer.internal/${cleanKey}`);
    const basename = cleanKey.split('/').pop();
    if (basename && basename !== cleanKey) {
      await cache.delete(`https://local-media.courseviewer.internal/${basename}`);
    }
  }
}

export async function deleteCvPagesRange(
  subject: string,
  unit: string,
  lesson: string,
  startPage: number,
  endPage: number
): Promise<void> {
  const cache = await openCvMediaCache();
  if (!cache) return;

  for (let p = startPage; p <= endPage; p++) {
    const key = buildCvPageImageKey(subject, unit, lesson, p);
    await cache.delete(`https://local-media.courseviewer.internal/${key}`);
    const directPath = `/pages/${subject.trim().toLowerCase()}/pages/page-${p}-w900.webp`;
    await cache.delete(`https://local-media.courseviewer.internal/${directPath}`);
  }
}

export async function checkCvPagesRangeCached(
  subject: string,
  unit: string,
  lesson: string,
  startPage: number,
  endPage: number
): Promise<{ cachedPages: number[]; totalPages: number; isFullyCached: boolean }> {
  const cache = await openCvMediaCache();
  if (!cache) {
    return { cachedPages: [], totalPages: Math.max(0, endPage - startPage + 1), isFullyCached: false };
  }

  const cachedPages: number[] = [];
  const totalPages = Math.max(0, endPage - startPage + 1);

  for (let p = startPage; p <= endPage; p++) {
    const key = buildCvPageImageKey(subject, unit, lesson, p);
    const directPath = `/pages/${subject.trim().toLowerCase()}/pages/page-${p}-w900.webp`;

    const matchInternal = await cache.match(`https://local-media.courseviewer.internal/${key}`);
    const matchDirect = matchInternal || (await cache.match(`https://local-media.courseviewer.internal/${directPath}`));

    if (matchDirect && matchDirect.ok) {
      cachedPages.push(p);
    }
  }

  return {
    cachedPages,
    totalPages,
    isFullyCached: cachedPages.length === totalPages && totalPages > 0,
  };
}
