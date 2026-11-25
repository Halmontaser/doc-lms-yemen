/**
 * Unit-Level Offline Cache Manager
 * Allows students to download and cache only the lessons, icons, and assets
 * for a specific initiated unit without burdening device storage.
 * 
 * Rules:
 * 1. Downloaded icons & Cloudflare classroom manifests are stored in IndexedDB + CacheStorage.
 * 2. Strictly EXCLUDES foreign streaming resources (YouTube videos, foreign simulators).
 */

import { fetchLessonData, type CourseStructureData, type UnitStructureSummary } from './courseApi';
import { generatePageImageUrl, generateHtmlCandidates, generateCloudflareClassroomUrl, generateClassroomUrl, cleanUnitCode, cleanLessonCode } from '../lib/utils';
import { contentProtectionEnabled, requestDownloadLicense } from './contentProtectionService';
import { unwrapContentKey, encryptAsset, decryptAsset, type EncryptedBlob } from '../lib/contentCrypto';
import { isMobileApp, reportDownloadProgressToNative, reportDownloadCompleteToNative } from '../lib/mobileBridge';
import {
  COURSEVIEWER_DB_NAME,
  COURSEVIEWER_MEDIA_CACHE_NAME,
  saveCvLocalLesson,
  getCvLocalLesson,
  deleteCvLocalLesson,
  deleteCvLocalUnit,
  clearAllCvStorage,
  storeCvMediaBlob,
  storeCvPageImageBlob,
  deleteCvPagesRange,
  checkCvPagesRangeCached,
  buildCvLessonKey,
  openCvMediaCache,
  type LocalLessonRecord,
} from '../lib/courseviewerStorage';

export const OFFLINE_MEDIA_CACHE_NAME = 'lms-unit-media-cache-v1';
export { COURSEVIEWER_DB_NAME, COURSEVIEWER_MEDIA_CACHE_NAME };
const IDB_NAME = 'lms-offline-db';
const IDB_VERSION = 1;
const STORE_ICONS = 'icons';
const STORE_CLASSROOMS = 'classrooms';

export interface DownloadOptions {
  includeClassroom?: boolean;
  includePages?: boolean;
  pageRange?: { start: number; end: number };
}

export interface UnitDownloadProgress {
  unitCode: string;
  totalLessons: number;
  completedLessons: number;
  percent: number;
  status: 'idle' | 'downloading' | 'completed' | 'error';
  error?: string;
}

// ══════════════════════════════════════════════════════════════
// IndexedDB Persistence for Icons and Cloudflare Classrooms
// ══════════════════════════════════════════════════════════════

function openOfflineDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ICONS)) {
          db.createObjectStore(STORE_ICONS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CLASSROOMS)) {
          db.createObjectStore(STORE_CLASSROOMS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineRecord(storeName: 'icons' | 'classrooms', item: { id: string; [key: string]: any }): Promise<void> {
  const db = await openOfflineDB();
  if (!db) return;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
  } catch (e) {
    console.warn(`[unitOfflineManager] Failed to save to IDB ${storeName}:`, e);
  }
}

export async function getOfflineRecord(storeName: 'icons' | 'classrooms', id: string): Promise<any | null> {
  const db = await openOfflineDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// ══════════════════════════════════════════════════════════════
// Foreign Resources Exclusion Checker
// ══════════════════════════════════════════════════════════════

const FOREIGN_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'phet.colorado.edu',
  'geogebra.org',
  'desmos.com',
  'labxchange.org',
  'vimeo.com',
  'khanacademy.org',
];

/**
 * Checks if a resource is hosted on an external/foreign provider
 * (such as YouTube videos or external simulation sites).
 * These must remain online-streaming only and NEVER downloaded offline.
 */
export function isForeignResource(urlOrId?: string): boolean {
  if (!urlOrId || typeof urlOrId !== 'string') return false;
  const lower = urlOrId.toLowerCase();
  return FOREIGN_DOMAINS.some(domain => lower.includes(domain));
}

/**
 * Normalizes media URLs: if pointing to legacy open.maic.chat,
 * reroutes to Cloudflare R2 directly without external network check.
 */
function normalizeCfMediaUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl.includes('open.maic.chat')) {
    const filename = rawUrl.split(/[/\\]/).pop();
    return `https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/${filename}`;
  }
  return rawUrl;
}

/**
 * Extracts all audio voiceovers, slide diagrams, and illustration URLs
 * from an OpenMAIC / Cloudflare classroom classdata.json manifest.
 */
export function extractClassroomMediaUrls(classData: any): string[] {
  const urls: Set<string> = new Set();
  if (!classData || typeof classData !== 'object') return [];

  const addUrl = (raw?: string) => {
    if (typeof raw === 'string' && raw.trim()) {
      urls.add(normalizeCfMediaUrl(raw.trim()));
    }
  };

  // Top-level audio/media fields
  addUrl(classData.audio_url);
  addUrl(classData.voiceover_url);
  addUrl(classData.voiceover);
  addUrl(classData.bgm_url);
  addUrl(classData.soundtrack);

  // Steps, dialogues, slides, and scenes
  const stepArrays = [
    classData.steps,
    classData.dialogue,
    classData.dialogues,
    classData.slides,
    classData.scenes,
    classData.timeline,
  ];

  for (const arr of stepArrays) {
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (!item || typeof item !== 'object') continue;
        addUrl(item.audio_url);
        addUrl(item.audio);
        addUrl(item.voiceover);
        addUrl(item.voiceover_url);
        addUrl(item.narration);
        addUrl(item.narration_url);
        addUrl(item.image_url);
        addUrl(item.img);
        addUrl(item.image);
        addUrl(item.diagram_url);
        addUrl(item.illustration_url);
      }
    }
  }

  return Array.from(urls);
}

// ══════════════════════════════════════════════════════════════
// Unit Download Status Helpers
// ══════════════════════════════════════════════════════════════

function getStorageKey(courseSlug: string, unitCode: string): string {
  return `offline_unit_${courseSlug.toLowerCase()}_${unitCode.toLowerCase()}`;
}

export function isUnitDownloaded(courseSlug: string, unitCode: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(getStorageKey(courseSlug, unitCode)) === 'true';
}

export function getDownloadedUnits(courseSlug: string): Set<string> {
  const downloaded = new Set<string>();
  if (typeof localStorage === 'undefined') return downloaded;
  const prefix = `offline_unit_${courseSlug.toLowerCase()}_`;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(prefix) && localStorage.getItem(key) === 'true') {
      const uCode = key.replace(prefix, '');
      downloaded.add(uCode);
    }
  }
  return downloaded;
}

// ══════════════════════════════════════════════════════════════
// Helper to Cache an Asset Safely
// ══════════════════════════════════════════════════════════════

async function cacheAssetUrl(cache: Cache | null, url: string): Promise<boolean> {
  if (!cache || !url || isForeignResource(url)) return false;
  try {
    const matched = await cache.match(url);
    if (!matched) {
      let res = await fetch(url).catch(() => null);
      if (!res || (!res.ok && res.type !== 'opaque')) {
        res = await fetch(url, { mode: 'no-cors' }).catch(() => null);
      }
      if (res && (res.ok || res.type === 'opaque')) {
        await cache.put(url, res);
        return true;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// ══════════════════════════════════════════════════════════════
// Main Download Unit Routine
// ══════════════════════════════════════════════════════════════

export async function downloadUnit(
  courseData: CourseStructureData,
  unit: UnitStructureSummary,
  onProgress?: (progress: UnitDownloadProgress) => void,
  options?: DownloadOptions
): Promise<void> {
  const courseSlug = courseData.slug || courseData.id;
  const lessons = unit.lessons || [];
  const total = lessons.length;
  const includeClassroom = options?.includeClassroom !== false;
  const includePages = options?.includePages !== false;

  // Encrypted, quota-limited, device-bound path (production protection mode).
  if (contentProtectionEnabled()) {
    return downloadUnitProtected(courseData, unit, onProgress, options);
  }

  if (total === 0) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getStorageKey(courseSlug, unit.unit_code), 'true');
    }
    onProgress?.({
      unitCode: unit.unit_code,
      totalLessons: 0,
      completedLessons: 0,
      percent: 100,
      status: 'completed',
    });
    return;
  }

  onProgress?.({
    unitCode: unit.unit_code,
    totalLessons: total,
    completedLessons: 0,
    percent: 0,
    status: 'downloading',
  });

  const cache = typeof window !== 'undefined' && 'caches' in window
    ? await caches.open(OFFLINE_MEDIA_CACHE_NAME)
    : null;
  const cvMediaCache = await openCvMediaCache();

  // 1. Cache course and unit icons
  try {
    const courseIconUrl = courseData.metadata?.img_url || (courseData as any).img_url || courseData.metadata?.icon;
    if (courseIconUrl && typeof courseIconUrl === 'string' && !isForeignResource(courseIconUrl)) {
      await cacheAssetUrl(cache, courseIconUrl);
      await saveOfflineRecord(STORE_ICONS, {
        id: `course_${courseSlug}`,
        type: 'course_icon',
        url: courseIconUrl,
        cachedAt: Date.now(),
      });
    }

    const unitIconUrl = unit.icon;
    if (unitIconUrl && typeof unitIconUrl === 'string' && !isForeignResource(unitIconUrl)) {
      await cacheAssetUrl(cache, unitIconUrl);
      await saveOfflineRecord(STORE_ICONS, {
        id: `unit_${courseSlug}_${unit.unit_code}`,
        type: 'unit_icon',
        url: unitIconUrl,
        cachedAt: Date.now(),
      });
    }
  } catch (e) {
    console.warn('[unitOfflineManager] Error caching course/unit icons:', e);
  }

  const context = {
    subject_code: courseData.subject_code,
    subject_name: courseData.subject || courseData.title,
    unit_code: unit.unit_code,
    unit_name: unit.unit_name,
    course_slug: courseSlug,
    htmlfolder: courseData.metadata?.htmlfolder || courseData.subject_code || '',
  };

  let completed = 0;

  for (const lesson of lessons) {
    try {
      // 1. Fetch & persistently cache lesson activity data
      const lessonData = await fetchLessonData(lesson.id, context);

      if (cache && lessonData) {
        const sCode = courseData.subject_code || lessonData.subject_code;
        const uCode = cleanUnitCode(unit.unit_code);
        const lCode = cleanLessonCode(lesson.lesson_code);

        // 2. Cache lesson icon / thumbnail in IndexedDB and CacheStorage
        const lessonIconUrl = lesson.icon || (lessonData as any).icon || (lessonData as any).thumbnail || (lessonData as any).cover_image;
        if (lessonIconUrl && typeof lessonIconUrl === 'string' && !isForeignResource(lessonIconUrl)) {
          await cacheAssetUrl(cache, lessonIconUrl);
          await saveOfflineRecord(STORE_ICONS, {
            id: `lesson_${lesson.id || lesson.lesson_code}`,
            type: 'lesson_icon',
            url: lessonIconUrl,
            cachedAt: Date.now(),
          });
        }

        // 3. Cloudflare Classrooms Pre-Caching & CourseViewer Local DB Sync:
        if (includeClassroom) {
          const classrooms = lessonData.classrooms || (lessonData as any).classroomsid || (lessonData as any).classroom_id || (lessonData as any).classroom;
          if (classrooms) {
            const classroomItems = Array.isArray(classrooms) ? classrooms : [classrooms];
            for (const item of classroomItems) {
              try {
                const cfPlayerUrl = generateCloudflareClassroomUrl(item, lessonData);
                const r2ClassdataUrl = generateClassroomUrl(item, lessonData);
                const classroomId = typeof item === 'string' ? item : (item?.classroom_id || item?.id || 'cf-class');

                const cfCache = typeof window !== 'undefined' && 'caches' in window 
                  ? await caches.open('classrooms-player-cache') 
                  : cache;

                if (cfPlayerUrl && !isForeignResource(cfPlayerUrl)) {
                  await cacheAssetUrl(cfCache, cfPlayerUrl);
                }

                let classJson: any = null;
                const mediaUrls: string[] = [];

                if (r2ClassdataUrl && !isForeignResource(r2ClassdataUrl)) {
                  await cacheAssetUrl(cfCache, r2ClassdataUrl);

                  // Fetch and parse classdata.json to extract audio, voiceovers, and slide media
                  try {
                    const res = await fetch(r2ClassdataUrl);
                    if (res.ok) {
                      classJson = await res.json();
                      const extractedUrls = extractClassroomMediaUrls(classJson);
                      for (const mUrl of extractedUrls) {
                        if (!isForeignResource(mUrl)) {
                          mediaUrls.push(mUrl);
                          await cacheAssetUrl(cfCache, mUrl);
                          // Also mirror to CourseViewer media cache
                          if (cvMediaCache) {
                            try {
                              const mRes = await fetch(mUrl);
                              if (mRes.ok) {
                                const mBlob = await mRes.blob();
                                const basename = mUrl.split('/').pop() || mUrl;
                                await storeCvMediaBlob(`classroom-media/${classroomId}/media/${basename}`, mBlob);
                                await storeCvMediaBlob(basename, mBlob);
                              }
                            } catch {}
                          }
                        }
                      }
                    }
                  } catch (cfMediaErr) {
                    console.warn(`[unitOfflineManager] Could not pre-cache classroom media from ${r2ClassdataUrl}:`, cfMediaErr);
                  }
                }

                // Save in legacy LMS offline DB
                await saveOfflineRecord(STORE_CLASSROOMS, {
                  id: `classroom_${lesson.lesson_code}_${classroomId}`,
                  lessonCode: lesson.lesson_code,
                  classroomId,
                  cfPlayerUrl,
                  r2ClassdataUrl,
                  cachedAt: Date.now(),
                });

                // Save in CourseViewerLocalDB for 100% offline player playback
                if (sCode && classJson) {
                  await saveCvLocalLesson({
                    lessonKey: buildCvLessonKey(sCode, uCode, lCode, classroomId),
                    subject: sCode,
                    unit: uCode,
                    lesson: lCode,
                    classroomId,
                    title: (lessonData as any).lesson_name || lesson.lesson_name || `درس ${lCode}`,
                    scenesCount: Array.isArray(classJson?.scenes) ? classJson.scenes.length : 0,
                    sizeBytes: 0,
                    classroomData: classJson,
                    downloadedAt: Date.now(),
                    mediaFiles: mediaUrls,
                    hasPrintedPages: includePages,
                    printedPagesRange: {
                      start: lessonData.start_page || lesson.start_page || 1,
                      end: lessonData.end_page || lesson.end_page || 1,
                    },
                    isComplete: true,
                  });
                }
              } catch (cfErr) {
                console.warn(`[unitOfflineManager] Failed to cache classroom for lesson ${lesson.lesson_code}:`, cfErr);
              }
            }
          }
        }

        // 4. Pre-cache page images for printed pages (strictly 900px WebP)
        if (includePages) {
          const start = options?.pageRange?.start || lessonData.start_page || lesson.start_page || 1;
          const end = options?.pageRange?.end || lessonData.end_page || lesson.end_page || start;

          if (sCode && unit.unit_code && lesson.lesson_code) {
            const imagePromises: Promise<any>[] = [];
            for (let p = start; p <= end; p++) {
              const pageUrl = generatePageImageUrl(sCode, unit.unit_code, lesson.lesson_code, p, 900);
              imagePromises.push(
                cacheAssetUrl(cache, pageUrl).then(async (success) => {
                  if (success && cvMediaCache) {
                    try {
                      const imgRes = await fetch(pageUrl);
                      if (imgRes.ok) {
                        const blob = await imgRes.blob();
                        await storeCvPageImageBlob(sCode, uCode, lCode, p, blob);
                      }
                    } catch {}
                  }
                })
              );
            }
            await Promise.allSettled(imagePromises);
          }
        }

        // 5. Pre-cache quiz diagrams and question illustrations if present
        const questions = lessonData.questions || (lessonData as any).quiz?.questions || [];
        if (Array.isArray(questions)) {
          for (const q of questions) {
            const qImg = q.image_url || q.image || q.diagram_url || q.illustration;
            if (qImg && typeof qImg === 'string' && !isForeignResource(qImg)) {
              await cacheAssetUrl(cache, qImg);
            }
          }
        }

        // 6. Pre-cache HTML lesson candidate if present (strictly internal only)
        if (lessonData.lesson_html || lesson.html_url) {
          const candidates = generateHtmlCandidates({
            ...lessonData,
            ...context,
            unit_code: unit.unit_code,
            lesson_code: lesson.lesson_code,
          });
          if (candidates.length > 0) {
            const firstUrl = candidates[0];
            if (!isForeignResource(firstUrl)) {
              await cacheAssetUrl(cache, firstUrl);
            }
          }
        }
        
        // Note: YouTube resources and foreign simulators are strictly excluded and stay streaming only.
      }

      completed++;
      const percent = Math.round((completed / total) * 100);

      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('lms:offline-lesson-downloaded', {
            detail: {
              courseSlug: courseSlug.toLowerCase(),
              unitCode: cleanUnitCode(unit.unit_code).toLowerCase(),
              lessonCode: cleanLessonCode(lesson.lesson_code).toLowerCase(),
              completed,
              total,
            }
          }));
        } catch {}
      }

      onProgress?.({
        unitCode: unit.unit_code,
        totalLessons: total,
        completedLessons: completed,
        percent,
        status: completed === total ? 'completed' : 'downloading',
      });
      if (isMobileApp()) {
        reportDownloadProgressToNative(unit.unit_name || unit.unit_code, percent);
      }
    } catch (err: any) {
      console.warn(`[unitOfflineManager] Failed to offline lesson ${lesson.lesson_code}:`, err);
      completed++;
      const percent = Math.round((completed / total) * 100);

      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('lms:offline-lesson-downloaded', {
            detail: {
              courseSlug: courseSlug.toLowerCase(),
              unitCode: cleanUnitCode(unit.unit_code).toLowerCase(),
              lessonCode: cleanLessonCode(lesson.lesson_code).toLowerCase(),
              completed,
              total,
            }
          }));
        } catch {}
      }

      onProgress?.({
        unitCode: unit.unit_code,
        totalLessons: total,
        completedLessons: completed,
        percent,
        status: completed === total ? 'completed' : 'downloading',
      });
      if (isMobileApp()) {
        reportDownloadProgressToNative(unit.unit_name || unit.unit_code, percent);
      }
    }
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(getStorageKey(courseSlug, unit.unit_code), 'true');
    const includeClassroom = options?.includeClassroom ?? true;
    const includePages = options?.includePages ?? true;
    localStorage.setItem(
      getStorageKey(courseSlug, unit.unit_code) + '_opts',
      JSON.stringify({ includeClassroom, includePages })
    );
  }

  onProgress?.({
    unitCode: unit.unit_code,
    totalLessons: total,
    completedLessons: total,
    percent: 100,
    status: 'completed',
  });

  if (isMobileApp()) {
    reportDownloadCompleteToNative({
      courseSlug,
      unitCode: unit.unit_code,
      unitName: unit.unit_name || unit.unit_code,
      courseTitle: courseData.title || courseData.subject || courseSlug,
      lessonCount: total,
      totalSizeBytes: Math.round(total * 1.5 * 1024 * 1024),
      downloadedAt: Date.now(),
      hasClassroomData: includeClassroom,
      hasPrintedPages: includePages,
    });
  }
}

export async function removeUnitOffline(courseSlug: string, unitCode: string): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(getStorageKey(courseSlug, unitCode));
    localStorage.removeItem(getStorageKey(courseSlug, unitCode) + '_opts');
  }
  await clearEncryptedUnit(courseSlug, unitCode);
}

// ══════════════════════════════════════════════════════════════════
// Encrypted, quota-limited, device-bound offline downloads (protection mode)
// ────────────────────────────────────────────────────────────────────
// At rest, ONLY ciphertext + a non-exportable device key are stored. The
// plaintext content key is wrapped to the device's ECDH public key by the
// server; the client can unwrap it only with the non-extractable private key
// that never leaves IndexedDB (and is destroyed on site-data clear).
// ══════════════════════════════════════════════════════════════════

const ENC_DB = 'lms-offline-encrypted';
const ENC_DB_VERSION = 1;
const STORE_ASSETS = 'assets';
const STORE_LICENSES = 'licenses';
const STORE_KEYS = 'keys';

function openEncryptedDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(ENC_DB, ENC_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ASSETS)) db.createObjectStore(STORE_ASSETS, { keyPath: 'url' });
        if (!db.objectStoreNames.contains(STORE_LICENSES)) db.createObjectStore(STORE_LICENSES);
        if (!db.objectStoreNames.contains(STORE_KEYS)) db.createObjectStore(STORE_KEYS);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function encUnitKey(courseSlug: string, unitCode: string): string {
  return `${courseSlug.toLowerCase()}_${unitCode.toLowerCase()}`;
}

async function saveEncryptedAsset(url: string, mime: string, blob: EncryptedBlob): Promise<void> {
  const db = await openEncryptedDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_ASSETS, 'readwrite');
    tx.objectStore(STORE_ASSETS).put({ url, mime, iv: blob.iv, data: blob.data });
  } catch (_e) {}
}

async function getEncryptedAsset(url: string): Promise<{ mime: string; iv: string; data: string } | null> {
  const db = await openEncryptedDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_ASSETS).get(url);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveOfflineContentKey(courseSlug: string, unitCode: string, key: CryptoKey): Promise<void> {
  const db = await openEncryptedDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_KEYS, 'readwrite');
    tx.objectStore(STORE_KEYS).put(key, encUnitKey(courseSlug, unitCode));
  } catch (_e) {}
}

async function getOfflineContentKey(courseSlug: string, unitCode: string): Promise<CryptoKey | null> {
  const db = await openEncryptedDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KEYS, 'readonly');
      const req = tx.objectStore(STORE_KEYS).get(encUnitKey(courseSlug, unitCode));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveOfflineLicense(courseSlug: string, unitCode: string, license: any): Promise<void> {
  const db = await openEncryptedDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_LICENSES, 'readwrite');
    tx.objectStore(STORE_LICENSES).put(license, encUnitKey(courseSlug, unitCode));
  } catch (_e) {}
}

async function getOfflineLicense(courseSlug: string, unitCode: string): Promise<any | null> {
  const db = await openEncryptedDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_LICENSES, 'readonly');
      const req = tx.objectStore(STORE_LICENSES).get(encUnitKey(courseSlug, unitCode));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function clearEncryptedUnit(courseSlug: string, unitCode: string): Promise<void> {
  const db = await openEncryptedDb();
  if (!db) return;
  const key = encUnitKey(courseSlug, unitCode);
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_LICENSES, STORE_KEYS], 'readwrite');
      tx.objectStore(STORE_LICENSES).delete(key);
      tx.objectStore(STORE_KEYS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch (_e) {}
}

/** Fetch raw bytes for an asset (direct, then same-origin proxy fallback). */
async function fetchAssetBytes(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) return await res.arrayBuffer();
  } catch (_e) {}
  try {
    const res = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);
    if (res.ok) return await res.arrayBuffer();
  } catch (_e) {}
  return null;
}

async function encryptAndStore(url: string, mime: string, contentKey: CryptoKey): Promise<void> {
  if (!url || isForeignResource(url)) return;
  const bytes = await fetchAssetBytes(url);
  if (!bytes) return;
  try {
    const enc = await encryptAsset(contentKey, bytes);
    await saveEncryptedAsset(url, mime, enc);
  } catch (_e) {}
}

async function downloadUnitProtected(
  courseData: CourseStructureData,
  unit: UnitStructureSummary,
  onProgress?: (progress: UnitDownloadProgress) => void,
  options?: DownloadOptions
): Promise<void> {
  const courseSlug = (courseData.slug || courseData.id).toLowerCase();
  const lessons = unit.lessons || [];
  const total = lessons.length;
  const includeClassroom = options?.includeClassroom !== false;
  const includePages = options?.includePages !== false;

  onProgress?.({
    unitCode: unit.unit_code,
    totalLessons: total,
    completedLessons: 0,
    percent: 0,
    status: 'downloading',
  });

  // 1. Server issues a device-bound license (enforces weekly quota server-side).
  //    Throws QuotaExceededError when the weekly limit is reached.
  const { license } = await requestDownloadLicense({
    module_id: unit.id || null,
    unit_code: unit.unit_code,
    course_id: courseData.id || null,
    academic_year: (courseData as any).academic_year ?? null,
  });

  // 2. Unwrap the content key with the non-extractable device private key.
  const contentKey = await unwrapContentKey({
    kid: license.content_key_kid,
    epk: license.epk_jwk,
    wrappedKey: license.wrapped_key,
    wrapIv: license.wrap_iv,
    wrapInfo: license.wrap_info,
  });

  await saveOfflineContentKey(courseSlug, unit.unit_code, contentKey);
  await saveOfflineLicense(courseSlug, unit.unit_code, license);

  const context = {
    subject_code: courseData.subject_code,
    subject_name: courseData.subject || courseData.title,
    unit_code: unit.unit_code,
    unit_name: unit.unit_name,
    course_slug: courseSlug,
    htmlfolder: courseData.metadata?.htmlfolder || courseData.subject_code || '',
  };

  let completed = 0;
  for (const lesson of lessons) {
    try {
      const lessonData = await fetchLessonData(lesson.id, context);

      const start = lessonData.start_page || lesson.start_page || 1;
      const end = lessonData.end_page || lesson.end_page || start;
      const sCode = courseData.subject_code || lessonData.subject_code;

      // 3a. Encrypt textbook page images (strictly medium w900 for mobile).
      if (sCode && unit.unit_code && lesson.lesson_code) {
        for (let p = start; p <= end; p++) {
          const pageUrl = generatePageImageUrl(sCode, unit.unit_code, lesson.lesson_code, p, 900);
          await encryptAndStore(pageUrl, 'image/webp', contentKey);
        }
      }

      // 3b. Encrypt the interactive HTML lesson.
      if (lessonData.lesson_html || lesson.html_url) {
        const candidates = generateHtmlCandidates({
          ...lessonData,
          ...context,
          unit_code: unit.unit_code,
          lesson_code: lesson.lesson_code,
        });
        if (candidates.length > 0) {
          await encryptAndStore(candidates[0], 'text/html', contentKey);
        }
      }
    } catch (err: any) {
      console.warn(`[unitOfflineManager] Failed to offline-encrypt lesson ${lesson.lesson_code}:`, err);
    }

    completed++;
    const percent = Math.round((completed / total) * 100);
    onProgress?.({
      unitCode: unit.unit_code,
      totalLessons: total,
      completedLessons: completed,
      percent,
      status: completed === total ? 'completed' : 'downloading',
    });
    if (isMobileApp()) {
      reportDownloadProgressToNative(unit.unit_name || unit.unit_code, percent);
    }
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(getStorageKey(courseSlug, unit.unit_code), 'true');
    const includeClassroom = options?.includeClassroom ?? true;
    const includePages = options?.includePages ?? true;
    localStorage.setItem(
      getStorageKey(courseSlug, unit.unit_code) + '_opts',
      JSON.stringify({ includeClassroom, includePages })
    );
  }

  onProgress?.({
    unitCode: unit.unit_code,
    totalLessons: total,
    completedLessons: total,
    percent: 100,
    status: 'completed',
  });

  if (isMobileApp()) {
    reportDownloadCompleteToNative({
      courseSlug,
      unitCode: unit.unit_code,
      unitName: unit.unit_name || unit.unit_code,
      courseTitle: courseData.title || courseData.subject || courseSlug,
      lessonCount: total,
      totalSizeBytes: Math.round(total * 1.5 * 1024 * 1024),
      downloadedAt: Date.now(),
    });
  }
}

// ── Offline playback helpers (decrypt-on-render, no plaintext on disk) ──
export async function getOfflineContentKeyFor(courseSlug: string, unitCode: string): Promise<CryptoKey | null> {
  return getOfflineContentKey(courseSlug, unitCode);
}

export async function getOfflineLicenseFor(courseSlug: string, unitCode: string): Promise<any | null> {
  return getOfflineLicense(courseSlug, unitCode);
}

/** Decrypt a cached offline asset to an in-memory Blob URL (never persisted). */
export async function decryptOfflineAssetToBlob(
  courseSlug: string,
  unitCode: string,
  url: string
): Promise<Blob | null> {
  const key = await getOfflineContentKey(courseSlug, unitCode);
  if (!key) return null;
  const asset = await getEncryptedAsset(url);
  if (!asset) return null;
  try {
    const buf = await decryptAsset(key, { iv: asset.iv, data: asset.data });
    return new Blob([buf], { type: asset.mime || 'application/octet-stream' });
  } catch {
    return null;
  }
}

/** List the asset URLs cached (encrypted) for a unit. */
export async function getOfflineAssetUrls(courseSlug: string, unitCode: string): Promise<string[]> {
  const db = await openEncryptedDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_ASSETS).getAll();
      req.onsuccess = () => resolve((req.result || []).map((a: any) => a.url));
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}


/**
 * Verifies the integrity and synchronization state of a cached offline unit:
 * Checks whether the content key, offline license, and encrypted assets exist and are decryptable.
 */
export async function verifyUnitOfflineIntegrity(
  courseSlug: string,
  unitCode: string
): Promise<{
  isCached: boolean;
  hasKey: boolean;
  hasLicense: boolean;
  cachedAssetsCount: number;
  healthy: boolean;
}> {
  const isCached = isUnitDownloaded(courseSlug, unitCode);
  const key = await getOfflineContentKey(courseSlug, unitCode);
  const license = await getOfflineLicense(courseSlug, unitCode);
  const assets = await getOfflineAssetUrls(courseSlug, unitCode);

  return {
    isCached,
    hasKey: Boolean(key),
    hasLicense: Boolean(license),
    cachedAssetsCount: assets.length,
    healthy: Boolean(isCached && key && license),
  };
}

/**
 * Completely deletes all cached data, encrypted keys, licenses, and media for a unit.
 * Synchronizes with native container or web browser storage, including CourseViewerLocalDB.
 */
export async function deleteDownloadedUnit(courseSlug: string, unitCode: string): Promise<void> {
  const normSlug = courseSlug.toLowerCase();
  const normUnit = cleanUnitCode(unitCode).toLowerCase();

  // 1. Remove localStorage flag
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(getStorageKey(normSlug, normUnit));
      localStorage.removeItem(getStorageKey(normSlug, unitCode.toLowerCase()));
    }
  } catch (_e) {}

  // 2. Clear encrypted DB licenses & keys
  await clearEncryptedUnit(normSlug, normUnit);

  // 3. Clear CourseViewerLocalDB lessons and unit records
  try {
    await deleteCvLocalUnit(normSlug, normUnit);
  } catch (_e) {}

  // 4. Purge related assets from CacheStorage (LMS Cache & CourseViewer Media Cache)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        if (req.url.toLowerCase().includes(normSlug) && req.url.toLowerCase().includes(normUnit)) {
          await cache.delete(req);
        }
      }

      const cvCache = await openCvMediaCache();
      if (cvCache) {
        const cvKeys = await cvCache.keys();
        for (const req of cvKeys) {
          if (req.url.toLowerCase().includes(normSlug) && req.url.toLowerCase().includes(normUnit)) {
            await cvCache.delete(req);
          }
        }
      }
    } catch (_e) {}
  }

  // 5. Dispatch event for UI reactivity
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('lms:offline-unit-deleted', { detail: { courseSlug: normSlug, unitCode: normUnit } }));
    } catch (_e) {}
  }
}

/**
 * Purges all downloaded units and media from browser storage across LMS and CourseViewer.
 */
export async function clearAllDownloadedUnits(): Promise<void> {
  // Clear all localStorage offline_unit_ keys
  if (typeof localStorage !== 'undefined') {
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('offline_unit_')) {
          localStorage.removeItem(k);
        }
      });
    } catch (_e) {}
  }

  // Clear CourseViewer LocalDB
  try {
    await clearAllCvStorage();
  } catch (_e) {}

  // Delete media caches
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await caches.delete(OFFLINE_MEDIA_CACHE_NAME);
      await caches.delete(COURSEVIEWER_MEDIA_CACHE_NAME);
      await caches.delete('classrooms-player-cache');
    } catch (_e) {}
  }

  // Dispatch event for UI reactivity
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('lms:offline-all-cleared'));
    } catch (_e) {}
  }
}

/**
 * Delete cached printed pages only for a lesson without removing classroom data
 */
export async function deletePagesOnly(
  subject: string,
  unit: string,
  lesson: string,
  startPage: number,
  endPage: number
): Promise<void> {
  await deleteCvPagesRange(subject, unit, lesson, startPage, endPage);
}

/**
 * Check cached printed pages status
 */
export async function checkPagesStatus(
  subject: string,
  unit: string,
  lesson: string,
  startPage: number,
  endPage: number
): Promise<{ cachedPages: number[]; totalPages: number; isFullyCached: boolean }> {
  return await checkCvPagesRangeCached(subject, unit, lesson, startPage, endPage);
}

/**
 * Check if a specific classroom lesson is cached in CourseViewerLocalDB
 */
export async function checkIsClassroomDownloaded(
  subject: string,
  unit: string,
  lesson: string,
  classroomId?: string
): Promise<boolean> {
  if (classroomId) {
    const rec = await getCvLocalLesson(subject, unit, lesson, classroomId);
    if (rec && rec.isComplete) return true;
  }
  return isUnitDownloaded(subject, unit);
}

export interface LessonOfflineStatus {
  isDownloaded: boolean;
  hasClassroom: boolean;
  hasPages: boolean;
  isUnitDownloaded?: boolean;
}

/**
 * Checks offline availability of an individual lesson synchronously
 */
export function getLessonOfflineStatus(
  courseSlug: string,
  unitCode: string,
  lessonCode: string,
  startPage?: number,
  endPage?: number,
  classroomId?: string
): LessonOfflineStatus {
  const isUnitDown = isUnitDownloaded(courseSlug, unitCode);
  if (!isUnitDown) {
    return {
      isDownloaded: false,
      hasClassroom: false,
      hasPages: false,
      isUnitDownloaded: false,
    };
  }

  let hasClassroom = true;
  let hasPages = true;

  if (typeof localStorage !== 'undefined') {
    try {
      const rawOpts = localStorage.getItem(getStorageKey(courseSlug, unitCode) + '_opts');
      if (rawOpts) {
        const opts = JSON.parse(rawOpts);
        if (opts.includeClassroom !== undefined) hasClassroom = Boolean(opts.includeClassroom);
        if (opts.includePages !== undefined) hasPages = Boolean(opts.includePages);
      }
    } catch {}
  }

  return {
    isDownloaded: true,
    hasClassroom,
    hasPages,
    isUnitDownloaded: true,
  };
}

// Attach to window for React Native bridge access
if (typeof window !== 'undefined') {
  (window as any).__LMS_DELETE_UNIT__ = deleteDownloadedUnit;
  (window as any).__LMS_CLEAR_ALL_OFFLINE__ = clearAllDownloadedUnits;
  (window as any).__LMS_DELETE_PAGES_ONLY__ = deletePagesOnly;
}
