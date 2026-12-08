/**
 * Local Offline Media & Lesson Storage Engine
 * Persists lesson classroom manifests, audio voiceovers, images, and printed pages
 * in IndexedDB (including binary media_blobs for file:// Android WebView compatibility)
 * with CacheStorage mirroring on secure HTTPS contexts.
 */

import { cleanUnitCode, cleanLessonCode } from './utils';

export const COURSEVIEWER_DB_NAME = 'CourseViewerLocalDB';
export const COURSEVIEWER_DB_VERSION = 2;

export const STORE_CV_LESSONS = 'lessons';
export const STORE_CV_UNITS = 'units';
export const STORE_CV_DOWNLOAD_QUEUE = 'download_queue';
export const STORE_CV_MEDIA_BLOBS = 'media_blobs';

export const COURSEVIEWER_MEDIA_CACHE_NAME = 'courseviewer-media-v1';

export interface MediaBlobRecord {
  key: string;
  mimeType: string;
  data: ArrayBuffer;
  size: number;
  updatedAt: number;
}

export interface LocalLessonRecord {
  lessonKey: string; // e.g. "bio10p1/u1/l1/1v_nRmh_wh"
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  version?: number;
  basePrefix?: string;
  title: string;
  description?: string;
  scenesCount: number;
  sizeBytes: number;
  classroomData: any;
  downloadedAt: number;
  mediaFiles: string[];
  hasPrintedPages?: boolean;
  printedPagesRange?: { start: number; end: number };
  expectedAudioCount?: number;
  verifiedAudioCount?: number;
  expectedMediaCount?: number;
  verifiedMediaCount?: number;
  missingAssets?: string[];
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

        if (!db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) {
          const store = db.createObjectStore(STORE_CV_MEDIA_BLOBS, { keyPath: 'key' });
          store.createIndex('by_updated_at', 'updatedAt', { unique: false });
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

export const COURSEVIEWER_ASSETS_CHANGED_EVENT = 'lms:courseviewer-assets-changed';

function emitCvAssetsChanged(detail: {
  action: 'saved' | 'deleted' | 'cleared';
  subject?: string;
  unit?: string;
  lesson?: string;
}): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    const evt =
      typeof CustomEvent !== 'undefined'
        ? new CustomEvent(COURSEVIEWER_ASSETS_CHANGED_EVENT, { detail })
        : ({ type: COURSEVIEWER_ASSETS_CHANGED_EVENT, detail } as any);
    window.dispatchEvent(evt);
  } catch {
    // Ignore in headless/non-DOM environments
  }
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

      tx.oncomplete = () => {
        emitCvAssetsChanged({ action: 'saved', subject: record.subject, unit: record.unit, lesson: record.lesson });
        resolve();
      };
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
      tx.oncomplete = () => {
        emitCvAssetsChanged({ action: 'deleted', subject, unit, lesson });
        resolve();
      };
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

      tx.oncomplete = () => {
        emitCvAssetsChanged({ action: 'deleted', subject, unit });
        resolve();
      };
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveCvDownloadTask(task: DownloadTaskRecord): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_DOWNLOAD_QUEUE)) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_DOWNLOAD_QUEUE, 'readwrite');
      tx.objectStore(STORE_CV_DOWNLOAD_QUEUE).put(task);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listCvDownloadTasks(): Promise<DownloadTaskRecord[]> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_DOWNLOAD_QUEUE)) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_DOWNLOAD_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_CV_DOWNLOAD_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as DownloadTaskRecord[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteCvDownloadTask(taskId: string): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_DOWNLOAD_QUEUE)) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_DOWNLOAD_QUEUE, 'readwrite');
      tx.objectStore(STORE_CV_DOWNLOAD_QUEUE).delete(taskId);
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
      const storeNames = [STORE_CV_LESSONS, STORE_CV_UNITS, STORE_CV_DOWNLOAD_QUEUE];
      if (db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) {
        storeNames.push(STORE_CV_MEDIA_BLOBS);
      }
      const tx = db.transaction(storeNames, 'readwrite');
      tx.objectStore(STORE_CV_LESSONS).clear();
      tx.objectStore(STORE_CV_UNITS).clear();
      tx.objectStore(STORE_CV_DOWNLOAD_QUEUE).clear();
      if (db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) {
        tx.objectStore(STORE_CV_MEDIA_BLOBS).clear();
      }
      tx.oncomplete = () => {
        emitCvAssetsChanged({ action: 'cleared' });
        resolve();
      };
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ══════════════════════════════════════════════════════════════
// Binary Media Storage: IndexedDB media_blobs + CacheStorage
// ══════════════════════════════════════════════════════════════

async function putIdbMediaBlob(key: string, buffer: ArrayBuffer, mimeType: string): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_MEDIA_BLOBS, 'readwrite');
      const record: MediaBlobRecord = {
        key,
        mimeType,
        data: buffer,
        size: buffer.byteLength,
        updatedAt: Date.now(),
      };
      tx.objectStore(STORE_CV_MEDIA_BLOBS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function getIdbMediaBlob(key: string): Promise<Blob | null> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_MEDIA_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_CV_MEDIA_BLOBS).get(key);
      req.onsuccess = () => {
        const rec = req.result as MediaBlobRecord | undefined;
        if (rec && rec.data) {
          resolve(new Blob([rec.data], { type: rec.mimeType || 'application/octet-stream' }));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function deleteIdbMediaBlob(key: string): Promise<void> {
  const db = await openCourseViewerDB();
  if (!db || !db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CV_MEDIA_BLOBS, 'readwrite');
      tx.objectStore(STORE_CV_MEDIA_BLOBS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteCvMediaExactKeys(keys: string[]): Promise<void> {
  const uniqueKeys = new Set<string>();
  for (const rawKey of keys) {
    if (typeof rawKey !== 'string') continue;
    const trimmed = rawKey.trim();
    if (!trimmed) continue;
    uniqueKeys.add(trimmed);
    const norm = normalizeCvMediaKey(trimmed);
    if (norm) uniqueKeys.add(norm);
  }
  if (uniqueKeys.size === 0) return;

  const db = await openCourseViewerDB();
  if (db && db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_CV_MEDIA_BLOBS, 'readwrite');
        const store = tx.objectStore(STORE_CV_MEDIA_BLOBS);
        for (const k of uniqueKeys) {
          store.delete(k);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const cache = await openCvMediaCache();
  if (cache) {
    try {
      const reqs = await cache.keys();
      for (const r of reqs) {
        const reqNorm = normalizeCvMediaKey(r.url);
        if (uniqueKeys.has(r.url) || (reqNorm && uniqueKeys.has(reqNorm))) {
          await cache.delete(r);
        }
      }
    } catch {}
  }
}

export function matchesSegmentFragments(candidateKey: string, fragments: string[]): boolean {
  const lower = String(candidateKey || '').toLowerCase();
  const cleanFrags = fragments.map((f) => String(f || '').trim().toLowerCase()).filter(Boolean);
  if (!lower || cleanFrags.length === 0) return false;
  return cleanFrags.every((frag) => {
    const escaped = frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[/\\\\?&=_-])${escaped}(?=$|[/\\\\?&=_-])`, 'i');
    return re.test(lower);
  });
}

export async function deleteCvMediaByPrefix(prefixFragments: string[]): Promise<void> {
  const lowerFrags = prefixFragments.map(f => f.toLowerCase()).filter(Boolean);
  if (lowerFrags.length === 0) return;

  const matchesAll = (key: string) => matchesSegmentFragments(key, lowerFrags);

  const db = await openCourseViewerDB();
  if (db && db.objectStoreNames.contains(STORE_CV_MEDIA_BLOBS)) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_CV_MEDIA_BLOBS, 'readwrite');
        const store = tx.objectStore(STORE_CV_MEDIA_BLOBS);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          const keys = (req.result || []) as string[];
          for (const k of keys) {
            if (typeof k === 'string' && matchesAll(k)) {
              store.delete(k);
            }
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const cache = await openCvMediaCache();
  if (cache) {
    try {
      const reqs = await cache.keys();
      for (const r of reqs) {
        if (matchesAll(r.url)) {
          await cache.delete(r);
        }
      }
    } catch {}
  }
}

export async function openCvMediaCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(COURSEVIEWER_MEDIA_CACHE_NAME);
  } catch {
    return null;
  }
}

export async function storeCvMediaBlob(urlOrKey: string, blob: Blob, mimeType?: string): Promise<void> {
  const cleanKey = normalizeCvMediaKey(urlOrKey);
  if (!cleanKey || !blob || blob.size === 0) return;
  const contentType = mimeType || blob.type || 'application/octet-stream';

  // 1. Always store in IndexedDB media_blobs (works on file:// Android WebView & all browsers)
  try {
    const buffer = await blob.arrayBuffer();
    await putIdbMediaBlob(cleanKey, buffer, contentType);
    if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      await putIdbMediaBlob(urlOrKey, buffer, contentType);
    }
  } catch (err) {
    console.warn('[courseviewerStorage] IDB storeCvMediaBlob failed:', err);
  }

  // 2. Also mirror into CacheStorage when available (secure HTTPS contexts)
  const cache = await openCvMediaCache();
  if (!cache) return;

  const cacheUrl = `https://local-media.courseviewer.internal/${cleanKey}`;
  const response = new Response(blob, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(blob.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Local-Cached': 'true',
    },
  });

  try {
    await cache.put(cacheUrl, response.clone());
    if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      await cache.put(urlOrKey, response.clone());
    }
  } catch (err) {
    console.warn('[courseviewerStorage] CacheStorage storeCvMediaBlob failed:', err);
  }
}

export async function getCvMediaBlob(urlOrKey: string): Promise<Blob | null> {
  const cleanKey = normalizeCvMediaKey(urlOrKey);
  if (!cleanKey) return null;
  const basename = cleanKey.split('/').pop();

  // 1. Try IndexedDB media_blobs first (works in Android WebView file:// & browsers)
  const idbBlob =
    (await getIdbMediaBlob(cleanKey)) ||
    ((urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) ? await getIdbMediaBlob(urlOrKey) : null) ||
    (basename && basename !== cleanKey ? await getIdbMediaBlob(basename) : null);
  if (idbBlob && idbBlob.size > 0) {
    return idbBlob;
  }

  // 2. Fallback to CacheStorage
  const cache = await openCvMediaCache();
  if (!cache) return null;

  const cacheUrl = `https://local-media.courseviewer.internal/${cleanKey}`;
  let response = await cache.match(cacheUrl);
  if (!response && (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://'))) {
    response = await cache.match(urlOrKey);
  }

  if (response && response.ok) {
    return await response.blob();
  }

  if (basename && basename !== cleanKey) {
    const baseMatch = await cache.match(`https://local-media.courseviewer.internal/${basename}`);
    if (baseMatch && baseMatch.ok) {
      return await baseMatch.blob();
    }
  }

  return null;
}

/**
 * Exact scoped existence check (NEVER falls back to bare filename) so version 1 / version 2
 * or sibling classrooms cannot falsely satisfy each other's verification gate.
 */
export async function hasCvMediaBlobExact(urlOrKey: string): Promise<boolean> {
  const cleanKey = normalizeCvMediaKey(urlOrKey);
  if (!cleanKey) return false;

  const idbBlob = await getIdbMediaBlob(cleanKey);
  if (idbBlob && idbBlob.size > 0) return true;

  const cache = await openCvMediaCache();
  if (!cache) return false;

  const cacheUrl = `https://local-media.courseviewer.internal/${cleanKey}`;
  const response = await cache.match(cacheUrl);
  if (response && response.ok) {
    try {
      const blob = await response.blob();
      return blob.size > 0;
    } catch {
      return false;
    }
  }
  return false;
}

export async function getCvMediaObjectUrl(urlOrKey: string): Promise<string | null> {
  const blob = await getCvMediaBlob(urlOrKey);
  if (!blob || blob.size === 0) return null;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  return URL.createObjectURL(blob);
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
  // Scoped alias for fast direct lookups without cross-lesson collisions
  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();
  const scopedPath = `pages/${s}/${u}/${l}/${pageNum}`;
  await storeCvMediaBlob(scopedPath, blob, 'image/webp');
}

export async function getCvPageImageBlob(
  subject: string,
  unit: string,
  lesson: string,
  pageNum: number
): Promise<Blob | null> {
  const key = buildCvPageImageKey(subject, unit, lesson, pageNum);
  const direct = await getCvMediaBlob(key);
  if (direct) return direct;

  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();
  return await getCvMediaBlob(`pages/${s}/${u}/${l}/${pageNum}`);
}

export async function getCvPageImageObjectUrl(
  subject: string,
  unit: string,
  lesson: string,
  pageNum: number
): Promise<string | null> {
  const blob = await getCvPageImageBlob(subject, unit, lesson, pageNum);
  if (!blob || blob.size === 0) return null;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  return URL.createObjectURL(blob);
}

export async function deleteCvLessonMedia(mediaKeys: string[]): Promise<void> {
  const cache = await openCvMediaCache();

  for (const k of mediaKeys) {
    const cleanKey = normalizeCvMediaKey(k);
    const basename = cleanKey.split('/').pop();
    await deleteIdbMediaBlob(cleanKey);
    if (basename && basename !== cleanKey) {
      await deleteIdbMediaBlob(basename);
    }
    if (cache) {
      await cache.delete(`https://local-media.courseviewer.internal/${cleanKey}`);
      if (basename && basename !== cleanKey) {
        await cache.delete(`https://local-media.courseviewer.internal/${basename}`);
      }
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
  const s = (subject || '').trim().toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();

  for (let p = startPage; p <= endPage; p++) {
    const key = buildCvPageImageKey(subject, unit, lesson, p);
    const scopedPath = `pages/${s}/${u}/${l}/${p}`;
    await deleteIdbMediaBlob(key);
    await deleteIdbMediaBlob(scopedPath);
    if (cache) {
      await cache.delete(`https://local-media.courseviewer.internal/${key}`);
      await cache.delete(`https://local-media.courseviewer.internal/${scopedPath}`);
      const directPath = `/pages/${s}/pages/page-${p}-w900.webp`;
      await cache.delete(`https://local-media.courseviewer.internal/${directPath}`);
    }
  }
}

export async function checkCvPagesRangeCached(
  subject: string,
  unit: string,
  lesson: string,
  startPage: number,
  endPage: number
): Promise<{ cachedPages: number[]; totalPages: number; isFullyCached: boolean }> {
  const cachedPages: number[] = [];
  const start = Math.min(startPage, endPage);
  const end = Math.max(startPage, endPage);
  const totalPages = Math.max(0, end - start + 1);

  for (let p = start; p <= end; p++) {
    const blob = await getCvPageImageBlob(subject, unit, lesson, p);
    if (blob && blob.size > 0) {
      cachedPages.push(p);
    }
  }

  return {
    cachedPages,
    totalPages,
    isFullyCached: cachedPages.length === totalPages && totalPages > 0,
  };
}

export async function getCvInventorySummary(): Promise<
  Array<{
    courseSlug: string;
    unitCode: string;
    lessonCode: string;
    classroomId: string;
    title: string;
    hasClassroom: boolean;
    hasPages: boolean;
    hasHtml: boolean;
    pagesCount: number;
    sizeBytes: number;
    isComplete: boolean;
    lastVerifiedAt: string;
  }>
> {
  const lessons = await listCvLocalLessons();
  return (lessons || []).map((rec) => ({
    courseSlug: rec.subject,
    unitCode: rec.unit,
    lessonCode: rec.lesson,
    classroomId: rec.classroomId || '',
    title: rec.title || rec.lesson,
    hasClassroom: Boolean(rec.classroomData && (rec.scenesCount > 0 || rec.classroomId)),
    hasPages: Boolean(rec.hasPrintedPages),
    hasHtml: false,
    pagesCount: rec.printedPagesRange
      ? Math.max(0, rec.printedPagesRange.end - rec.printedPagesRange.start + 1)
      : 0,
    sizeBytes: Number(rec.sizeBytes || 0),
    isComplete: Boolean(rec.isComplete),
    lastVerifiedAt: new Date(rec.downloadedAt || Date.now()).toISOString(),
  }));
}
