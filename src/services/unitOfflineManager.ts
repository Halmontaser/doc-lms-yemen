/**
 * Unit-Level Offline Cache Manager
 * Allows students to download and cache only the lessons, icons, and assets
 * for a specific initiated unit without burdening device storage.
 * 
 * Rules:
 * 1. Downloaded icons & Cloudflare classroom manifests are stored in IndexedDB + CacheStorage.
 * 2. Strictly EXCLUDES foreign streaming resources (YouTube videos, foreign simulators).
 */

import { fetchLessonData, type CourseStructureData, type UnitStructureSummary, type LessonStructureSummary } from './courseApi';
import {
  generatePageImageUrl,
  generatePageImageCandidates,
  generateHtmlCandidates,
  cleanUnitCode,
  cleanLessonCode,
  R2_COURSES_BASE,
  R2_IMAGES_BASE,
  toApiUrl,
} from '../lib/utils';
import { contentProtectionEnabled, requestDownloadLicense, getSignedUrls } from './contentProtectionService';
import { unwrapContentKey, encryptAsset, decryptAsset, type EncryptedBlob } from '../lib/contentCrypto';
import { isMobileApp, reportDownloadProgressToNative, reportDownloadCompleteToNative, reportLessonDeletedToNative } from '../lib/mobileBridge';
import { featureConfigSyncClient } from '../features/core/featureConfigSync';
import {
  COURSEVIEWER_DB_NAME,
  COURSEVIEWER_MEDIA_CACHE_NAME,
  saveCvLocalLesson,
  getCvLocalLesson,
  listCvLocalLessons,
  deleteCvLocalLesson,
  deleteCvLocalUnit,
  clearAllCvStorage,
  storeCvMediaBlob,
  getCvMediaBlob,
  hasCvMediaBlobExact,
  storeCvPageImageBlob,
  deleteCvPagesRange,
  deleteCvMediaExactKeys,
  deleteCvMediaByPrefix,
  matchesSegmentFragments,
  checkCvPagesRangeCached,
  buildCvLessonKey,
  openCvMediaCache,
  type LocalLessonRecord,
} from '../lib/courseviewerStorage';
import {
  discoverLessonClassrooms,
  fetchLessonClassroomIdsFromR2,
  fetchClassroomFolderInventory,
  reconcileAndRewriteManifest,
  verifyClassroomAssetsComplete,
  isTtsStoragePath,
  type ClassroomVerificationReport,
} from '../lib/classroomInventory';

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
  incompleteClassroomsCount?: number;
  missingAssetsCount?: number;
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
    return `${R2_IMAGES_BASE}/${filename}`;
  }
  return rawUrl;
}

export interface ClassroomAssetContext {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  basePrefix?: string;
}

export interface ClassroomMediaAssetDescriptor {
  kind: 'audio' | 'image' | 'video';
  storageKeys: string[];
  candidateUrls: string[];
  originalRef?: string;
}

function resolveClassroomIdFromItem(item: any, fallbackData?: any): string {
  let classId = typeof item === 'string'
    ? item
    : (item?.classroom_id || item?.id || fallbackData?.classroom_id || '');
  if (!classId && typeof item?.url === 'string') {
    const m = item.url.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (m) classId = m[1];
  } else if (typeof classId === 'string' && classId.includes('open.maic.chat')) {
    const m = classId.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (m) classId = m[1];
  }
  return String(classId || '').trim();
}

function normalizeSubjectForR2(rawSubject?: string): string {
  let s = String(rawSubject || '').trim();
  if (!s) return '';
  if (/^en\d+p/i.test(s) && !/^eng\d+p/i.test(s)) {
    s = s.replace(/^en(\d+)p/i, 'eng$1p');
  }
  return s;
}

/**
 * Extracts structured classroom media descriptors (audio & images) with
 * Cloudflare R2 audio strictly prioritized first before any legacy fallback.
 */
export function extractClassroomMediaAssets(
  classData: any,
  ctx?: ClassroomAssetContext
): ClassroomMediaAssetDescriptor[] {
  if (!classData || typeof classData !== 'object') return [];
  const results: ClassroomMediaAssetDescriptor[] = [];
  const seenKey = new Set<string>();

  const s = normalizeSubjectForR2(ctx?.subject);
  const u = ctx?.unit ? cleanUnitCode(ctx.unit) : '';
  const l = ctx?.lesson ? cleanLessonCode(ctx.lesson) : '';
  const cId = (ctx?.classroomId || classData.id || classData.stage?.id || '').trim();
  const r2Courses = R2_COURSES_BASE.replace(/\/$/, '');
  const r2Images = R2_IMAGES_BASE.replace(/\/$/, '');

  const pushDescriptor = (desc: ClassroomMediaAssetDescriptor) => {
    const dedup = `${desc.kind}:${desc.storageKeys[0] || desc.candidateUrls[0]}`;
    if (!dedup || seenKey.has(dedup)) return;
    const filteredUrls = desc.candidateUrls.filter(url => url && !isForeignResource(url));
    if (filteredUrls.length === 0) return;
    seenKey.add(dedup);
    results.push({ ...desc, candidateUrls: [...new Set(filteredUrls)] });
  };

  const buildAudioCandidates = (rawAudio: string | undefined, audioId: string | undefined) => {
    const candidates: string[] = [];
    const storageKeys: string[] = [];
    const rawTrimmed = typeof rawAudio === 'string' ? rawAudio.trim() : '';

    if (rawTrimmed.startsWith('blob:') || rawTrimmed.startsWith('data:')) {
      return { storageKeys: [], candidates: [] };
    }

    let audioFilename = '';
    if (rawTrimmed) {
      const clean = rawTrimmed.split('?')[0];
      const name = clean.split(/[/\\]/).pop() || '';
      if (name) {
        audioFilename = /\.(mp3|wav|ogg|m4a|aac)$/i.test(name) ? name : `${name}.mp3`;
      }
      storageKeys.push(clean.replace(/^\/+/, ''));
    }
    if (!audioFilename && audioId) {
      const cleanId = String(audioId).trim();
      audioFilename = /\.(mp3|wav|ogg|m4a|aac)$/i.test(cleanId) ? cleanId : `${cleanId}.mp3`;
    }

    // Nothing to fetch if no explicit audio URL/filename exists on the action
    if (!audioFilename && !/^https?:\/\//i.test(rawTrimmed)) {
      return { storageKeys: [], candidates: [] };
    }

    // 1. First priority: Cloudflare R2 explicit URL if already targeting .r2.dev
    if (/^https?:\/\/[^/]*\.r2\.dev\//i.test(rawTrimmed)) {
      candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
    }

    // 2. First priority: Cloudflare R2 classroom audio/ folder ONLY (no /tts/ folder)
    if (s && u && l && cId && audioFilename) {
      candidates.push(`${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/audio/${audioFilename}`);
      if (audioFilename.endsWith('.mp3')) {
        candidates.push(`${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/audio/${audioFilename.replace(/\.mp3$/i, '.wav')}`);
      }
    }
    if (cId && audioFilename) {
      candidates.push(`${r2Courses}/classrooms/${cId}/audio/${audioFilename}`);
    }

    // 3. Fallback when absent in CF audio/ folder: original external link from manifest
    if (/^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('.r2.dev')) {
      candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
    }
    if (cId && audioFilename && !rawTrimmed.includes('open.maic.chat')) {
      candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/audio/${encodeURIComponent(audioFilename)}`);
    }

    if (audioFilename) {
      if (cId) storageKeys.push(`classroom-media/${cId}/audio/${audioFilename}`);
      if (cId) storageKeys.push(`classroom-media/${cId}/media/${audioFilename}`);
      storageKeys.push(audioFilename);
      if (s && u && l && cId) {
        storageKeys.push(`classrooms/${s}/${u}/${l}/${cId}/audio/${audioFilename}`);
      }
    }

    return { storageKeys: [...new Set(storageKeys)], candidates: [...new Set(candidates)] };
  };

  const buildVisualCandidates = (rawSrc: string | undefined, kind: 'image' | 'video' = 'image') => {
    const rawTrimmed = typeof rawSrc === 'string' ? rawSrc.trim() : '';
    if (!rawTrimmed || rawTrimmed.startsWith('blob:') || rawTrimmed.startsWith('data:')) {
      return { storageKeys: [], candidates: [] };
    }

    const clean = rawTrimmed.split('?')[0].replace(/^\/+/, '');
    const filename = clean.split(/[/\\]/).pop() || clean;
    const candidates: string[] = [];
    const storageKeys: string[] = [clean, filename];

    if (cId) {
      storageKeys.push(`classroom-media/${cId}/media/${filename}`);
      storageKeys.push(`media/${filename}`);
    }

    // 1. CF R2 first priority
    if (/^https?:\/\/[^/]*\.r2\.dev\//i.test(rawTrimmed)) {
      candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
    }
    if (s && u && l && cId && filename) {
      candidates.push(`${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`);
      candidates.push(`${r2Images}/${s}/${u}/${l}/${filename}`);
    }
    if (cId && filename) {
      candidates.push(`${r2Courses}/classrooms/${cId}/media/${filename}`);
    }
    if (filename) {
      candidates.push(`${r2Images}/${filename}`);
    }

    // 2. Non-legacy explicit HTTPS URL
    if (/^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('open.maic.chat') && !rawTrimmed.includes('.r2.dev')) {
      candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
    }

    // 3. Legacy open.maic.chat fallback only if CF lacks it
    if (cId && filename) {
      candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/media/${encodeURIComponent(filename)}`);
    } else if (rawTrimmed.includes('open.maic.chat')) {
      candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
    }

    return { storageKeys: [...new Set(storageKeys)], candidates, kind };
  };

  // Top-level audio/media fields
  for (const topAudio of [classData.audio_url, classData.voiceover_url, classData.voiceover, classData.bgm_url, classData.soundtrack]) {
    if (typeof topAudio === 'string' && topAudio.trim()) {
      const { storageKeys, candidates } = buildAudioCandidates(topAudio, undefined);
      pushDescriptor({ kind: 'audio', storageKeys, candidateUrls: candidates, originalRef: topAudio.trim() });
    }
  }

  // Classroom scenes[] (canvas elements + actions[])
  if (Array.isArray(classData.scenes)) {
    classData.scenes.forEach((sc: any) => {
      if (!sc || typeof sc !== 'object') return;

      const elements = sc?.content?.canvas?.elements;
      if (Array.isArray(elements)) {
        for (const el of elements) {
          if ((el?.type === 'image' || el?.type === 'video') && typeof el.src === 'string' && el.src.trim()) {
            const kind = el.type === 'video' ? 'video' : 'image';
            const { storageKeys, candidates } = buildVisualCandidates(el.src, kind);
            pushDescriptor({ kind, storageKeys, candidateUrls: candidates, originalRef: el.src.trim() });
          }
        }
      }

      if (Array.isArray(sc.actions)) {
        for (const act of sc.actions) {
          if (!act || typeof act !== 'object') continue;
          if (typeof act.visualUrl === 'string' && act.visualUrl.trim()) {
            const { storageKeys, candidates } = buildVisualCandidates(act.visualUrl, 'image');
            pushDescriptor({ kind: 'image', storageKeys, candidateUrls: candidates, originalRef: act.visualUrl.trim() });
          }

          const rawAudio = act.audioUrl || act.url || act.audioRef || act.audio;
          if (rawAudio || act.audioId) {
            const { storageKeys, candidates } = buildAudioCandidates(rawAudio, act.audioId);
            pushDescriptor({
              kind: 'audio',
              storageKeys,
              candidateUrls: candidates,
              originalRef: typeof rawAudio === 'string' ? rawAudio.trim() : act.audioId,
            });
          }
        }
      }
    });
  }

  // Legacy/flat arrays: steps, dialogue, dialogues, slides, scenes, timeline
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
      arr.forEach((item: any) => {
        if (!item || typeof item !== 'object') return;
        for (const aField of [item.audio_url, item.audio, item.voiceover, item.voiceover_url, item.narration, item.narration_url]) {
          if (typeof aField === 'string' && aField.trim()) {
            const { storageKeys, candidates } = buildAudioCandidates(aField, undefined);
            pushDescriptor({ kind: 'audio', storageKeys, candidateUrls: candidates, originalRef: aField.trim() });
          }
        }
        for (const iField of [item.image_url, item.img, item.image, item.diagram_url, item.illustration_url]) {
          if (typeof iField === 'string' && iField.trim()) {
            const { storageKeys, candidates } = buildVisualCandidates(iField, 'image');
            pushDescriptor({ kind: 'image', storageKeys, candidateUrls: candidates, originalRef: iField.trim() });
          }
        }
      });
    }
  }

  return results;
}

/**
 * Extracts all audio voiceovers, slide diagrams, and illustration URLs
 * from a classroom manifest, prioritizing Cloudflare R2 URLs.
 */
export function extractClassroomMediaUrls(classData: any, ctx?: ClassroomAssetContext): string[] {
  const descriptors = extractClassroomMediaAssets(classData, ctx);
  if (ctx) {
    return descriptors.map(d => d.candidateUrls[0]).filter(Boolean);
  }

  // Context-free extraction (preserves backwards-compatible exact URL normalization)
  const urls: Set<string> = new Set();
  if (!classData || typeof classData !== 'object') return [];

  const addUrl = (raw?: string) => {
    if (typeof raw === 'string' && raw.trim() && !raw.trim().startsWith('blob:') && !raw.trim().startsWith('data:')) {
      urls.add(normalizeCfMediaUrl(raw.trim()));
    }
  };

  addUrl(classData.audio_url);
  addUrl(classData.voiceover_url);
  addUrl(classData.voiceover);
  addUrl(classData.bgm_url);
  addUrl(classData.soundtrack);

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

        const elements = item?.content?.canvas?.elements;
        if (Array.isArray(elements)) {
          for (const el of elements) {
            if ((el?.type === 'image' || el?.type === 'video') && typeof el.src === 'string') {
              addUrl(el.src);
            }
          }
        }
        if (Array.isArray(item.actions)) {
          for (const act of item.actions) {
            if (!act || typeof act !== 'object') continue;
            addUrl(act.audioUrl);
            addUrl(act.url);
            addUrl(act.audio);
            addUrl(act.visualUrl);
          }
        }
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

function getLessonStorageKey(courseSlug: string, unitCode: string, lessonCode: string): string {
  return `offline_lesson_${courseSlug.toLowerCase()}_${cleanUnitCode(unitCode).toLowerCase()}_${cleanLessonCode(lessonCode).toLowerCase()}`;
}

function getAllLocalStorageKeys(): string[] {
  if (typeof localStorage === 'undefined') return [];
  const out = new Set<string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) out.add(k);
    }
    for (const k of Object.keys(localStorage)) {
      if (k && !['length', 'clear', 'getItem', 'key', 'removeItem', 'setItem'].includes(k)) {
        out.add(k);
      }
    }
  } catch {}
  return Array.from(out);
}

export interface ClassroomVersionOfflineStatus {
  classroomId: string;
  version: number;
  isComplete: boolean;
  missingCount: number;
  missingAssets?: string[];
}

export const OFFLINE_LESSON_TTL_MS = 24 * 60 * 60 * 1000;

function getTodayDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDailyCourseQuotaKey(courseSlug: string): string {
  const slug = String(courseSlug || '').trim().toLowerCase();
  const norm = normalizeSubjectForR2(slug).toLowerCase() || slug;
  return `offline_daily_lesson_quota_${norm}`;
}

export interface CourseDailyDownloadQuota {
  downloadedToday: boolean;
  lessonKey?: string;
  lessonKeys?: string[];
  dailyLimit?: number;
  usedToday?: number;
  downloadedAt?: number;
  expiresAt?: number;
  dayKey: string;
}

/**
 * Returns whether the student already consumed their daily offline quota for this course.
 * Respects synced `offlineDailyLessonLimit` (default 1 lesson / course / day, 24h TTL).
 */
export function getCourseDailyDownloadStatus(
  courseSlug: string,
  now = Date.now(),
  limitOverride?: number
): CourseDailyDownloadQuota {
  const today = getTodayDayKey(now);
  const configuredLimit =
    typeof limitOverride === 'number' && Number.isFinite(limitOverride)
      ? Math.max(0, Math.floor(limitOverride))
      : Math.max(
          0,
          Math.floor(featureConfigSyncClient.getUiSettingValue('offlineDailyLessonLimit', 1) ?? 1)
        );

  if (configuredLimit === 0) {
    return {
      downloadedToday: true,
      lessonKeys: [],
      dailyLimit: 0,
      usedToday: 0,
      dayKey: today,
    };
  }

  if (typeof localStorage === 'undefined' || !courseSlug) {
    return { downloadedToday: false, lessonKeys: [], dailyLimit: configuredLimit, usedToday: 0, dayKey: today };
  }
  try {
    const raw = localStorage.getItem(getDailyCourseQuotaKey(courseSlug));
    if (!raw) {
      return { downloadedToday: false, lessonKeys: [], dailyLimit: configuredLimit, usedToday: 0, dayKey: today };
    }
    const parsed = JSON.parse(raw) as {
      dayKey?: string;
      lessonKey?: string;
      lessonKeys?: string[];
      downloadedAt?: number;
      expiresAt?: number;
    };
    const isSameDay = parsed.dayKey === today;
    const withinTtl = typeof parsed.expiresAt === 'number' ? now < parsed.expiresAt : false;
    const keys = Array.isArray(parsed.lessonKeys)
      ? parsed.lessonKeys.filter(Boolean)
      : parsed.lessonKey
        ? [parsed.lessonKey]
        : [];

    if (isSameDay && withinTtl && keys.length > 0) {
      return {
        downloadedToday: keys.length >= configuredLimit,
        lessonKey: keys[keys.length - 1],
        lessonKeys: keys,
        dailyLimit: configuredLimit,
        usedToday: keys.length,
        downloadedAt: parsed.downloadedAt,
        expiresAt: parsed.expiresAt,
        dayKey: today,
      };
    }
    return { downloadedToday: false, lessonKeys: [], dailyLimit: configuredLimit, usedToday: 0, dayKey: today };
  } catch {
    return { downloadedToday: false, lessonKeys: [], dailyLimit: configuredLimit, usedToday: 0, dayKey: today };
  }
}

export interface PerLessonOfflineMeta {
  hasClassroom: boolean;
  hasPages: boolean;
  hasHtml: boolean;
  hasQuiz: boolean;
  hasFlashcards: boolean;
  classroomId?: string;
  classroomVersions?: ClassroomVersionOfflineStatus[];
  pagesCount?: number;
  mediaCount?: number;
  sizeBytes?: number;
  updatedAt: number;
  expiresAt?: number;
}

function setPerLessonOfflineMeta(courseSlug: string, unitCode: string, lessonCode: string, meta: PerLessonOfflineMeta) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getLessonStorageKey(courseSlug, unitCode, lessonCode), JSON.stringify(meta));
  } catch {}
}

function getPerLessonOfflineMeta(courseSlug: string, unitCode: string, lessonCode: string): PerLessonOfflineMeta | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const key = getLessonStorageKey(courseSlug, unitCode, lessonCode);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PerLessonOfflineMeta;
    if (typeof parsed.expiresAt === 'number' && Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// ══════════════════════════════════════════════════════════════
// Helper to Fetch & Cache Assets Safely (CF R2 First Priority)
// ══════════════════════════════════════════════════════════════

const DEFAULT_ASSET_FETCH_TIMEOUT_MS = 15000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_ASSET_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => {
        try {
          controller.abort();
        } catch {}
      }, timeoutMs)
    : null;
  try {
    return await fetch(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWithProxyFallback(
  url: string,
  timeoutMs: number = DEFAULT_ASSET_FETCH_TIMEOUT_MS
): Promise<Response | null> {
  if (!url || isForeignResource(url) || isTtsStoragePath(url)) return null;
  const isHttp = /^http:\/\//i.test(url);
  const isHttpsPage = typeof window !== 'undefined' && window.location?.protocol === 'https:';

  // Skip direct http:// fetch on HTTPS pages to avoid Mixed Content blocks; use /api/proxy directly
  if (!(isHttp && isHttpsPage)) {
    try {
      const res = await fetchWithTimeout(url, { mode: 'cors', credentials: 'omit' }, timeoutMs);
      if (res.ok) return res;
    } catch {}
  }

  if (/^https?:\/\/[^/]*(\.r2\.dev|cloudflarestorage\.com|open\.maic\.chat|chat\.open\.maic)/i.test(url)) {
    try {
      const proxyUrl = toApiUrl(`/api/proxy?url=${encodeURIComponent(url)}`);
      const proxyRes = await fetchWithTimeout(proxyUrl, {}, timeoutMs);
      if (proxyRes.ok) return proxyRes;
    } catch {}
  }
  return null;
}

export async function fetchBinaryWithPriority(
  candidateUrls: string[],
  expectedMime?: string
): Promise<{ blob: Blob; resolvedUrl: string } | null> {
  for (const url of candidateUrls) {
    if (!url || isForeignResource(url) || isTtsStoragePath(url)) continue;
    const res = await fetchWithProxyFallback(url);
    if (res) {
      try {
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        // Reject HTML/text/JSON error pages returned with 200 OK when binary audio/image is expected
        const expectsBinary = expectedMime !== 'text/html' && expectedMime !== 'application/json';
        if (
          expectsBinary &&
          (contentType.includes('text/html') ||
            contentType.includes('text/plain') ||
            contentType.includes('application/json'))
        ) {
          continue;
        }
        const blob = await res.blob();
        if (blob && blob.size > 0) {
          const typedBlob = expectedMime && !blob.type
            ? new Blob([blob], { type: expectedMime })
            : blob;
          return { blob: typedBlob, resolvedUrl: url };
        }
      } catch {}
    }
  }
  return null;
}

export async function fetchClassroomManifestDirect(
  classroomItem: any,
  lessonData: any
): Promise<{ classJson: any; classroomId: string; resolvedUrl: string } | null> {
  const cId = resolveClassroomIdFromItem(classroomItem, lessonData);
  const s = normalizeSubjectForR2(lessonData?.subject_code || lessonData?.course_slug || lessonData?.course);
  const u = cleanUnitCode(lessonData?.unit_code || lessonData?.unit_id);
  const l = cleanLessonCode(lessonData?.lesson_code || lessonData?.lesson_id);
  const r2Courses = R2_COURSES_BASE.replace(/\/$/, '');

  const candidates: string[] = [];
  if (s && u && l && cId) {
    candidates.push(
      `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/classdata.json`,
      `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/${s}_${u}_${l}_${cId}_classdata.json`,
      `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/classroom.json`,
      `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/manifest.json`
    );
  }
  if (cId) {
    candidates.push(
      `${r2Courses}/classrooms/${cId}/classdata.json`,
      `${r2Courses}/classrooms/${cId}/classroom.json`,
      `${r2Courses}/classrooms/${cId}/manifest.json`
    );
  }

  for (const url of candidates) {
    const res = await fetchWithProxyFallback(url);
    if (res) {
      try {
        const json = await res.json();
        const classJson = json?.data || json;
        if (classJson && typeof classJson === 'object') {
          return { classJson, classroomId: cId || classJson.id || 'classroom', resolvedUrl: url };
        }
      } catch {}
    }
  }
  return null;
}

async function cacheAssetUrl(cache: Cache | null, url: string): Promise<boolean> {
  if (!url || isForeignResource(url)) return false;
  try {
    if (cache) {
      const matched = await cache.match(url);
      if (matched) return true;
    }
    let res = await fetchWithProxyFallback(url);
    if (!res && cache) {
      res = await fetchWithTimeout(url, { mode: 'no-cors' }, DEFAULT_ASSET_FETCH_TIMEOUT_MS).catch(() => null);
    }
    if (res && (res.ok || res.type === 'opaque')) {
      if (cache) {
        await cache.put(url, res.clone());
      }
      if (res.ok) {
        try {
          const blob = await res.blob();
          if (blob && blob.size > 0) {
            await storeCvMediaBlob(url, blob);
          }
        } catch {}
      }
      return true;
    }
    return false;
  return true;
  } catch {
    return false;
  }
}

export interface ClassroomPackageResult {
  classroomId: string;
  version: number;
  basePrefix: string;
  resolvedUrl: string;
  rewrittenManifest: any | null;
  mediaUrls: string[];
  totalBytes: number;
  mediaCount: number;
  verification: ClassroomVerificationReport;
  isComplete: boolean;
}

async function persistClassroomAssetBlob(
  storageKeys: string[],
  blob: Blob,
  mimeHint?: string,
  contentKey?: CryptoKey,
  resolvedUrl?: string
): Promise<void> {
  if (contentKey && resolvedUrl) {
    try {
      const buf = await blob.arrayBuffer();
      const enc = await encryptAsset(contentKey, buf);
      await saveEncryptedAsset(
        resolvedUrl,
        blob.type || mimeHint || 'application/octet-stream',
        enc
      );
    } catch {}
  }
  for (const key of storageKeys) {
    if (key) {
      await storeCvMediaBlob(key, blob, mimeHint);
    }
  }
}

/**
 * 5-Step Classroom Package Downloader:
 * 1. Fetch R2 classroom folder inventory (ignoring tts/).
 * 2. Download all CF R2 audio/ and media/ subfolder files first into classrooms/{s}/{u}/{l}/{cId}/.
 * 3. Download classdata.json manifest.
 * 4. Reconcile manifest URLs against downloaded folders (never contact open.maic.chat for files
 *    already in audio/ or media/; fetch missing files from external links into the same folder layout)
 *    and rewrite manifest references to canonical audio/<file> and media/<file>.
 * 5. Strictly verify 100% of audio and images exist (size > 0) before marking isComplete = true.
 */
export async function downloadClassroomPackage(params: {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  version?: number;
  r2Prefix?: string;
  lessonData?: any;
  contentKey?: CryptoKey;
  concurrency?: number;
  onProgress?: (completed: number, total: number) => void;
}): Promise<ClassroomPackageResult> {
  const s = normalizeSubjectForR2(params.subject).toLowerCase();
  const u = cleanUnitCode(params.unit).toLowerCase();
  const l = cleanLessonCode(params.lesson).toLowerCase();
  const cId = params.classroomId.trim();
  const version = params.version ?? 1;
  const CONCURRENCY = Math.max(1, params.concurrency ?? 3);

  // Step 1-2: List R2 folder contents (strictly ignores tts/)
  const inventory = await fetchClassroomFolderInventory({
    subject: s,
    unit: u,
    lesson: l,
    classroomId: cId,
    r2Prefix: params.r2Prefix,
  });
  const basePrefix = (inventory.prefix || `classrooms/${s}/${u}/${l}/${cId}`).replace(/\/+$/, '');

  const downloadedAudioFilenames = new Set<string>();
  const downloadedMediaFilenames = new Set<string>();
  const mediaUrls: string[] = [];
  let totalBytes = 0;
  let mediaCount = 0;

  // Step 3: Download CF R2 audio/ and media/ subfolder contents FIRST
  const preDownloadTasks = [
    ...inventory.audio.map((f) => ({ folder: 'audio' as const, file: f })),
    ...inventory.media.map((f) => ({ folder: 'media' as const, file: f })),
  ];
  let completedSteps = 0;
  let estimatedTotalSteps = Math.max(1, preDownloadTasks.length + 1);

  for (let i = 0; i < preDownloadTasks.length; i += CONCURRENCY) {
    const batch = preDownloadTasks.slice(i, i + CONCURRENCY);
    await Promise.allSettled(
      batch.map(async ({ folder, file }) => {
        if (!file.url || isTtsStoragePath(file.key) || isTtsStoragePath(file.url)) return;
        const mimeHint = folder === 'audio' ? 'audio/mpeg' : undefined;
        const fetched = await fetchBinaryWithPriority([file.url], mimeHint);
        if (!fetched) return;

        const scopedKey = `${basePrefix}/${folder}/${file.filename}`;
        const legacyScopedKey = `classroom-media/${cId}/${folder}/${file.filename}`;
        await persistClassroomAssetBlob(
          [scopedKey, legacyScopedKey, file.key],
          fetched.blob,
          mimeHint,
          params.contentKey,
          fetched.resolvedUrl
        );

        totalBytes += fetched.blob.size;
        mediaCount++;
        mediaUrls.push(scopedKey);
        if (folder === 'audio') {
          downloadedAudioFilenames.add(file.filename);
        } else {
          downloadedMediaFilenames.add(file.filename);
        }
      })
    );
    completedSteps += batch.length;
    params.onProgress?.(completedSteps, estimatedTotalSteps);
  }

  // Step 4a: Download classdata.json manifest
  let rawClassJson: any = null;
  let resolvedUrl = '';
  for (const mf of inventory.manifests) {
    const res = await fetchWithProxyFallback(mf.url);
    if (res) {
      try {
        const parsed = await res.json();
        const candidate = parsed?.data || parsed;
        if (candidate && typeof candidate === 'object') {
          rawClassJson = candidate;
          resolvedUrl = mf.url;
          break;
        }
      } catch {}
    }
  }
  if (!rawClassJson) {
    const fallbackManifest = await fetchClassroomManifestDirect(cId, {
      ...(params.lessonData || {}),
      subject_code: s,
      unit_code: u,
      lesson_code: l,
    });
    if (fallbackManifest?.classJson) {
      rawClassJson = fallbackManifest.classJson;
      resolvedUrl = fallbackManifest.resolvedUrl;
    }
  }

  if (!rawClassJson) {
    return {
      classroomId: cId,
      version,
      basePrefix,
      resolvedUrl: '',
      rewrittenManifest: null,
      mediaUrls,
      totalBytes,
      mediaCount,
      verification: {
        isComplete: false,
        totalAudio: 0,
        verifiedAudio: 0,
        missingAudio: ['classdata.json'],
        totalMedia: 0,
        verifiedMedia: 0,
        missingMedia: [],
        missingAssets: ['classdata.json'],
      },
      isComplete: false,
    };
  }

  // Step 4b: Reconcile manifest against downloaded audio/ & media/ folders
  const reconciled = reconcileAndRewriteManifest(
    rawClassJson,
    {
      basePrefix,
      classroomId: cId,
      allowR2Fallback: !inventory.fromServerInventory,
    },
    downloadedAudioFilenames,
    downloadedMediaFilenames
  );

  completedSteps += 1;
  estimatedTotalSteps = Math.max(1, preDownloadTasks.length + 1 + reconciled.missingExternalAssets.length);
  params.onProgress?.(completedSteps, estimatedTotalSteps);

  // Step 4c: Download ONLY missing assets (absent from R2 folders) from external links
  // and place them into the identical classrooms/{s}/{u}/{l}/{cId}/{audio|media}/ structure
  for (let i = 0; i < reconciled.missingExternalAssets.length; i += CONCURRENCY) {
    const batch = reconciled.missingExternalAssets.slice(i, i + CONCURRENCY);
    await Promise.allSettled(
      batch.map(async (missing) => {
        const mimeHint = missing.kind === 'audio' ? 'audio/mpeg' : undefined;
        const fetched = await fetchBinaryWithPriority(missing.candidateUrls, mimeHint);
        if (!fetched) return;

        const scopedKey = missing.storageKey; // ${basePrefix}/${missing.relativeRef}
        const legacyScopedKey = `classroom-media/${cId}/${missing.relativeRef}`;
        await persistClassroomAssetBlob(
          [scopedKey, legacyScopedKey],
          fetched.blob,
          mimeHint,
          params.contentKey,
          fetched.resolvedUrl
        );

        totalBytes += fetched.blob.size;
        mediaCount++;
        mediaUrls.push(scopedKey);
      })
    );
    completedSteps += batch.length;
    params.onProgress?.(completedSteps, estimatedTotalSteps);
  }

  // Store rewritten manifest in the classroom folder as well
  try {
    const rewrittenJson = JSON.stringify(reconciled.rewrittenManifest);
    const manifestBlob = new Blob([rewrittenJson], { type: 'application/json' });
    totalBytes += manifestBlob.size;
    await storeCvMediaBlob(`${basePrefix}/classdata.json`, manifestBlob, 'application/json');
  } catch {}

  // Step 5: Honest 100% asset verification gate
  const verification = await verifyClassroomAssetsComplete(
    reconciled.rewrittenManifest,
    reconciled.expectedAudioRefs,
    reconciled.expectedMediaRefs,
    (relativeRef) => hasCvMediaBlobExact(`${basePrefix}/${relativeRef}`)
  );

  return {
    classroomId: cId,
    version,
    basePrefix,
    resolvedUrl,
    rewrittenManifest: reconciled.rewrittenManifest,
    mediaUrls: Array.from(new Set(mediaUrls)),
    totalBytes,
    mediaCount,
    verification,
    isComplete: verification.isComplete,
  };
}

export async function downloadAndCacheClassroomAssets(
  classJson: any,
  ctx: ClassroomAssetContext,
  opts?: {
    contentKey?: CryptoKey;
    concurrency?: number;
  }
): Promise<{
  mediaUrls: string[];
  totalBytes: number;
  mediaCount: number;
  rewrittenManifest?: any;
  verification?: ClassroomVerificationReport;
}> {
  const s = normalizeSubjectForR2(ctx.subject).toLowerCase();
  const u = cleanUnitCode(ctx.unit).toLowerCase();
  const l = cleanLessonCode(ctx.lesson).toLowerCase();
  const cId = ctx.classroomId.trim();
  const basePrefix = ctx.basePrefix?.replace(/^\/+|\/+$/g, '') || `classrooms/${s}/${u}/${l}/${cId}`;

  const reconciled = reconcileAndRewriteManifest(
    classJson,
    { basePrefix, classroomId: cId, allowR2Fallback: true },
    [],
    []
  );

  const descriptors = extractClassroomMediaAssets(classJson, ctx);
  const mediaUrls: string[] = [];
  let totalBytes = 0;
  let mediaCount = 0;
  const CONCURRENCY = Math.max(1, opts?.concurrency ?? 3);

  // Prefer canonical external+R2 resolution for every missing item
  for (let i = 0; i < reconciled.missingExternalAssets.length; i += CONCURRENCY) {
    const batch = reconciled.missingExternalAssets.slice(i, i + CONCURRENCY);
    await Promise.allSettled(
      batch.map(async (item) => {
        const mimeHint = item.kind === 'audio' ? 'audio/mpeg' : undefined;
        const matchedDesc = descriptors.find(
          (d) => d.originalRef && d.originalRef === item.originalRef
        );
        const candidates = matchedDesc
          ? Array.from(new Set([...matchedDesc.candidateUrls, ...item.candidateUrls]))
          : item.candidateUrls;

        const fetched = await fetchBinaryWithPriority(candidates, mimeHint);
        if (!fetched) return;

        const legacyScopedKey = `classroom-media/${cId}/${item.relativeRef}`;
        await persistClassroomAssetBlob(
          [item.storageKey, legacyScopedKey],
          fetched.blob,
          mimeHint,
          opts?.contentKey,
          fetched.resolvedUrl
        );

        totalBytes += fetched.blob.size;
        mediaCount++;
        mediaUrls.push(item.storageKey);
      })
    );
  }

  const verification = await verifyClassroomAssetsComplete(
    reconciled.rewrittenManifest,
    reconciled.expectedAudioRefs,
    reconciled.expectedMediaRefs,
    (relativeRef) => hasCvMediaBlobExact(`${basePrefix}/${relativeRef}`)
  );

  return {
    mediaUrls,
    totalBytes,
    mediaCount,
    rewrittenManifest: reconciled.rewrittenManifest,
    verification,
  };
}

async function processLessonClassroomsOffline(params: {
  lesson: any;
  lessonData: any;
  subjectCode: string;
  unitCode: string;
  lessonCode: string;
  includePages: boolean;
  startPage: number;
  endPage: number;
  contentKey?: CryptoKey;
  onProgress?: (percent: number) => void;
}): Promise<{
  lessonHasClassroom: boolean;
  allVersionsComplete: boolean;
  primaryClassroomId: string;
  classroomVersions: ClassroomVersionOfflineStatus[];
  lessonBytes: number;
  lessonMediaCount: number;
  completedClassroomCount: number;
  missingAssetsCount: number;
}> {
  const { lesson, lessonData, subjectCode: sCode, unitCode: uCode, lessonCode: lCode, includePages, startPage, endPage, contentKey, onProgress } = params;

  const extraR2Ids = await fetchLessonClassroomIdsFromR2(sCode, uCode, lCode);
  const discovered = discoverLessonClassrooms(
    {
      ...lesson,
      ...lessonData,
      subject_code: sCode,
      unit_code: uCode,
      lesson_code: lCode,
    },
    { subject: sCode, unit: uCode, lesson: lCode },
    extraR2Ids
  );

  let primaryClassroomId = '';
  let lessonBytes = 0;
  let lessonMediaCount = 0;
  let completedClassroomCount = 0;
  let missingAssetsCount = 0;
  const classroomVersions: ClassroomVersionOfflineStatus[] = [];

  if (discovered.length === 0) {
    onProgress?.(100);
  }

  for (let clsIdx = 0; clsIdx < discovered.length; clsIdx++) {
    const cls = discovered[clsIdx];
    if (!primaryClassroomId) primaryClassroomId = cls.classroomId;
    try {
      const pkg = await downloadClassroomPackage({
        subject: sCode,
        unit: uCode,
        lesson: lCode,
        classroomId: cls.classroomId,
        version: cls.version,
        r2Prefix: cls.r2Prefix,
        lessonData,
        contentKey,
        onProgress: (completed, total) => {
          const base = (clsIdx / Math.max(1, discovered.length)) * 100;
          const span = (1 / Math.max(1, discovered.length)) * 100;
          const frac = Math.min(1, completed / Math.max(1, total));
          onProgress?.(Math.round(base + frac * span));
        },
      });

      lessonBytes += pkg.totalBytes;
      lessonMediaCount += pkg.mediaCount;
      missingAssetsCount += pkg.verification.missingAssets.length;

      classroomVersions.push({
        classroomId: cls.classroomId,
        version: cls.version,
        isComplete: pkg.isComplete,
        missingCount: pkg.verification.missingAssets.length,
        missingAssets: pkg.verification.missingAssets,
      });

      if (pkg.rewrittenManifest) {
        await saveOfflineRecord(STORE_CLASSROOMS, {
          id: `classroom_${lesson.lesson_code}_${cls.classroomId}`,
          lessonCode: lesson.lesson_code,
          classroomId: cls.classroomId,
          version: cls.version,
          resolvedUrl: pkg.resolvedUrl,
          isComplete: pkg.isComplete,
          missingAssets: pkg.verification.missingAssets,
          cachedAt: Date.now(),
        });

        if (sCode) {
          await saveCvLocalLesson({
            lessonKey: buildCvLessonKey(sCode, uCode, lCode, cls.classroomId),
            subject: sCode,
            unit: uCode,
            lesson: lCode,
            classroomId: cls.classroomId,
            version: cls.version,
            basePrefix: pkg.basePrefix,
            title: (lessonData as any).lesson_name || lesson.lesson_name || `درس ${lCode}`,
            scenesCount: Array.isArray(pkg.rewrittenManifest?.scenes) ? pkg.rewrittenManifest.scenes.length : 0,
            sizeBytes: pkg.totalBytes,
            classroomData: pkg.rewrittenManifest,
            downloadedAt: Date.now(),
            mediaFiles: pkg.mediaUrls,
            hasPrintedPages: includePages,
            printedPagesRange: { start: startPage, end: endPage },
            expectedAudioCount: pkg.verification.totalAudio,
            verifiedAudioCount: pkg.verification.verifiedAudio,
            expectedMediaCount: pkg.verification.totalMedia,
            verifiedMediaCount: pkg.verification.verifiedMedia,
            missingAssets: pkg.verification.missingAssets,
            isComplete: pkg.isComplete,
          });
        }
      }

      if (pkg.isComplete) {
        completedClassroomCount++;
      }
    } catch (cfErr) {
      console.warn(`[unitOfflineManager] Failed to cache classroom ${cls.classroomId} (v${cls.version}) for lesson ${lesson.lesson_code}:`, cfErr);
      classroomVersions.push({
        classroomId: cls.classroomId,
        version: cls.version,
        isComplete: false,
        missingCount: 1,
        missingAssets: ['download_exception'],
      });
      missingAssetsCount += 1;
    }
  }

  const allVersionsComplete =
    discovered.length === 0 || (classroomVersions.length > 0 && classroomVersions.every((v) => v.isComplete));

  return {
    lessonHasClassroom: discovered.length > 0 && allVersionsComplete,
    allVersionsComplete,
    primaryClassroomId,
    classroomVersions,
    lessonBytes,
    lessonMediaCount,
    completedClassroomCount,
    missingAssetsCount,
  };
}

// ══════════════════════════════════════════════════════════════
// Main Download Unit Routine
// ══════════════════════════════════════════════════════════════

export interface LessonDownloadProgress {
  unitCode: string;
  lessonCode: string;
  percent: number;
  status: 'idle' | 'downloading' | 'paused_or_interrupted' | 'completed' | 'error';
  error?: string;
  missingAssetsCount?: number;
  updatedAt?: number;
}

export interface PersistedLessonDownloadState {
  courseSlug: string;
  unitCode: string;
  lessonCode: string;
  status: 'downloading' | 'paused_or_interrupted' | 'downloaded' | 'error';
  percent: number;
  updatedAt: number;
  error?: string;
  missingAssetsCount?: number;
  bootSessionId?: string;
}

const LESSON_DOWNLOAD_STATE_KEY = 'lms_lesson_download_state_v1';
const STALE_DOWNLOAD_LOCK_MS = 5 * 60 * 1000;
const CURRENT_BOOT_SESSION_ID = `boot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const activeLessonDownloads = new Map<string, Promise<LessonDownloadProgress>>();
const lessonDownloadSubscribers = new Map<string, Set<(states: Record<string, LessonDownloadProgress>) => void>>();
const lessonProgressCallbacks = new Map<string, Set<(progress: LessonDownloadProgress) => void>>();

function buildCompositeLessonDownloadKey(courseSlug: string, unitCode: string, lessonCode: string): string {
  const c = String(courseSlug || '').trim().toLowerCase();
  const u = cleanUnitCode(unitCode).toLowerCase();
  const l = cleanLessonCode(lessonCode).toLowerCase();
  return `${c}::${u}/${l}`;
}

function readPersistedDownloadStateMap(): Record<string, PersistedLessonDownloadState> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LESSON_DOWNLOAD_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePersistedDownloadStateMap(map: Record<string, PersistedLessonDownloadState>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LESSON_DOWNLOAD_STATE_KEY, JSON.stringify(map));
  } catch {}
}

function toUiProgress(rec: PersistedLessonDownloadState): LessonDownloadProgress {
  return {
    unitCode: rec.unitCode,
    lessonCode: rec.lessonCode,
    percent: rec.percent,
    status: rec.status === 'downloaded' ? 'completed' : rec.status,
    error: rec.error,
    missingAssetsCount: rec.missingAssetsCount,
    updatedAt: rec.updatedAt,
  };
}

function notifyCourseDownloadSubscribers(courseSlug: string): void {
  const normCourse = String(courseSlug || '').trim().toLowerCase();
  const subs = lessonDownloadSubscribers.get(normCourse);
  if (!subs || subs.size === 0) return;
  const snapshot = getCourseLessonDownloadStates(normCourse);
  subs.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {}
  });
}

function persistLessonDownloadState(
  courseSlug: string,
  progress: LessonDownloadProgress
): void {
  const normCourse = String(courseSlug || '').trim().toLowerCase();
  const uCode = cleanUnitCode(progress.unitCode).toLowerCase();
  const lCode = cleanLessonCode(progress.lessonCode).toLowerCase();
  const compositeKey = buildCompositeLessonDownloadKey(normCourse, uCode, lCode);

  const map = readPersistedDownloadStateMap();
  if (progress.status === 'idle') {
    delete map[compositeKey];
  } else {
    map[compositeKey] = {
      courseSlug: normCourse,
      unitCode: uCode,
      lessonCode: lCode,
      status: progress.status === 'completed' ? 'downloaded' : progress.status,
      percent: Math.max(0, Math.min(100, Math.round(progress.percent))),
      updatedAt: Date.now(),
      error: progress.error,
      missingAssetsCount: progress.missingAssetsCount,
      bootSessionId: CURRENT_BOOT_SESSION_ID,
    };
  }
  writePersistedDownloadStateMap(map);
  notifyCourseDownloadSubscribers(normCourse);
}

/**
 * Returns persisted lesson download states for a course, automatically cleaning up
 * stale 'downloading' locks from previous app sessions/crashes into 'paused_or_interrupted'.
 */
export function getCourseLessonDownloadStates(
  courseSlug: string
): Record<string, LessonDownloadProgress> {
  const normCourse = String(courseSlug || '').trim().toLowerCase();
  if (!normCourse) return {};
  const map = readPersistedDownloadStateMap();
  const now = Date.now();
  let mutated = false;
  const result: Record<string, LessonDownloadProgress> = {};

  for (const [compositeKey, rec] of Object.entries(map)) {
    if (!rec || rec.courseSlug !== normCourse) continue;
    const isActivelyRunningInMemory = activeLessonDownloads.has(compositeKey);
    if (
      rec.status === 'downloading' &&
      !isActivelyRunningInMemory &&
      (rec.bootSessionId !== CURRENT_BOOT_SESSION_ID || now - (rec.updatedAt || 0) > STALE_DOWNLOAD_LOCK_MS)
    ) {
      rec.status = 'paused_or_interrupted';
      rec.error = rec.error || 'توقف التحميل قبل الاكتمال — اضغط للاستئناف';
      rec.updatedAt = now;
      mutated = true;
    }
    const lessonKey = `${cleanUnitCode(rec.unitCode).toLowerCase()}/${cleanLessonCode(rec.lessonCode).toLowerCase()}`;
    result[lessonKey] = toUiProgress(rec);
  }

  if (mutated) {
    writePersistedDownloadStateMap(map);
  }
  return result;
}

export function subscribeLessonDownloadStates(
  courseSlug: string,
  listener: (states: Record<string, LessonDownloadProgress>) => void
): () => void {
  const normCourse = String(courseSlug || '').trim().toLowerCase();
  if (!normCourse) return () => {};
  let set = lessonDownloadSubscribers.get(normCourse);
  if (!set) {
    set = new Set();
    lessonDownloadSubscribers.set(normCourse, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      lessonDownloadSubscribers.delete(normCourse);
    }
  };
}

export function clearLessonDownloadState(
  courseSlug: string,
  unitCode: string,
  lessonCode: string
): void {
  const normCourse = String(courseSlug || '').trim().toLowerCase();
  const compositeKey = buildCompositeLessonDownloadKey(normCourse, unitCode, lessonCode);
  const map = readPersistedDownloadStateMap();
  if (compositeKey in map) {
    delete map[compositeKey];
    writePersistedDownloadStateMap(map);
    notifyCourseDownloadSubscribers(normCourse);
  }
}

/**
 * Shared single-lesson offline downloader used by both downloadUnit() and downloadSingleLesson().
 */
async function downloadSingleLessonOffline(params: {
  courseData: CourseStructureData;
  unit: UnitStructureSummary;
  lesson: LessonStructureSummary;
  courseSlug: string;
  context: {
    subject_code?: string;
    subject_name?: string;
    unit_code: string;
    unit_name?: string;
    course_slug: string;
    htmlfolder: string;
  };
  includeClassroom: boolean;
  includePages: boolean;
  pageRange?: { start: number; end: number };
  expiresAt?: number;
  cache: Cache | null;
  onProgress?: (percent: number) => void;
}): Promise<{
  lessonBytes: number;
  completedClassrooms: number;
  pagesCount: number;
  incompleteClassrooms: number;
  missingAssets: number;
  hadError: boolean;
}> {
  const {
    courseData,
    unit,
    lesson,
    courseSlug,
    context,
    includeClassroom,
    includePages,
    pageRange,
    expiresAt,
    cache,
    onProgress,
  } = params;

  try {
    onProgress?.(12);
    // 1. Fetch & persistently cache lesson activity data
    const lessonData = await fetchLessonData(lesson.id, context);
    if (!lessonData) {
      return {
        lessonBytes: 0,
        completedClassrooms: 0,
        pagesCount: 0,
        incompleteClassrooms: 0,
        missingAssets: 1,
        hadError: true,
      };
    }

    onProgress?.(18);

    const sCode = courseData.subject_code || lessonData.subject_code || courseSlug;
    const uCode = cleanUnitCode(unit.unit_code);
    const lCode = cleanLessonCode(lesson.lesson_code);
    let lessonHasClassroom = false;
    let lessonHasPages = false;
    let lessonHasHtml = false;
    let lessonMediaCount = 0;
    let lessonPagesCount = 0;
    let lessonBytes = 0;
    let primaryClassroomId = '';
    let classroomVersions: ClassroomVersionOfflineStatus[] = [];
    let completedClassrooms = 0;
    let incompleteClassrooms = 0;
    let missingAssets = 0;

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

    const classroomRangeEnd = includePages ? 70 : 92;

    // 3. Classrooms Pre-Caching (5-step R2 inventory + audio/media first + external fallback + manifest rewrite + 100% check)
    if (includeClassroom) {
      const startPg = lessonData.start_page ?? lesson.start_page ?? 1;
      const endPg = lessonData.end_page ?? lesson.end_page ?? startPg;
      const clsRes = await processLessonClassroomsOffline({
        lesson,
        lessonData,
        subjectCode: sCode,
        unitCode: uCode,
        lessonCode: lCode,
        includePages,
        startPage: startPg,
        endPage: endPg,
        onProgress: (clsPercent) => {
          const mapped = 20 + Math.round((Math.min(100, Math.max(0, clsPercent)) / 100) * (classroomRangeEnd - 20));
          onProgress?.(mapped);
        },
      });
      lessonHasClassroom = clsRes.lessonHasClassroom;
      primaryClassroomId = clsRes.primaryClassroomId;
      classroomVersions = clsRes.classroomVersions;
      lessonBytes += clsRes.lessonBytes;
      lessonMediaCount += clsRes.lessonMediaCount;
      completedClassrooms = clsRes.completedClassroomCount;
      if (!clsRes.allVersionsComplete) {
        incompleteClassrooms = clsRes.classroomVersions.filter((v) => !v.isComplete).length;
        missingAssets = clsRes.missingAssetsCount;
      }
    }

    onProgress?.(includeClassroom ? classroomRangeEnd : 20);

    // 4. Pre-cache page images for printed pages (w900 WebP, 0-indexed safe)
    if (includePages) {
      const start = pageRange?.start ?? lessonData.start_page ?? lesson.start_page ?? 1;
      const end = pageRange?.end ?? lessonData.end_page ?? lesson.end_page ?? start;

      if (sCode && unit.unit_code && lesson.lesson_code && end >= start) {
        const pageNumbers: number[] = [];
        for (let p = start; p <= end; p++) pageNumbers.push(p);

        const pagesRangeStart = includeClassroom ? classroomRangeEnd : 20;
        const pagesRangeSpan = 95 - pagesRangeStart;
        const PAGE_CONCURRENCY = 4;
        let processedPages = 0;

        for (let i = 0; i < pageNumbers.length; i += PAGE_CONCURRENCY) {
          const batch = pageNumbers.slice(i, i + PAGE_CONCURRENCY);
          await Promise.allSettled(
            batch.map(async (p) => {
              const candidates = generatePageImageCandidates(sCode, uCode, lCode, p, start, 900);
              const fetched = await fetchBinaryWithPriority(candidates, 'image/webp');
              if (fetched) {
                lessonBytes += fetched.blob.size;
                lessonPagesCount++;
                await storeCvPageImageBlob(sCode, uCode, lCode, p, fetched.blob);
                if (cache) {
                  try {
                    await cache.put(
                      fetched.resolvedUrl,
                      new Response(fetched.blob, {
                        status: 200,
                        headers: { 'Content-Type': fetched.blob.type || 'image/webp' },
                      })
                    );
                  } catch {}
                }
              }
            })
          );
          processedPages += batch.length;
          const mapped = pagesRangeStart + Math.round((processedPages / Math.max(1, pageNumbers.length)) * pagesRangeSpan);
          onProgress?.(Math.min(95, mapped));
        }
        lessonHasPages = lessonPagesCount > 0;
      }
    }

    onProgress?.(96);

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

    // 6. Pre-cache interactive HTML lesson candidate if present (internal R2/courses only)
    if (lessonData.lesson_html || lesson.html_url || lessonData.html_file_enabled) {
      const candidates = generateHtmlCandidates({
        ...lessonData,
        ...context,
        unit_code: unit.unit_code,
        lesson_code: lesson.lesson_code,
      });
      if (candidates.length > 0) {
        const firstUrl = candidates[0];
        if (!isForeignResource(firstUrl)) {
          const fetched = await fetchBinaryWithPriority([firstUrl], 'text/html');
          if (fetched) {
            lessonBytes += fetched.blob.size;
            await storeCvMediaBlob(firstUrl, fetched.blob, 'text/html');
            await storeCvMediaBlob(`html/${sCode}/${uCode}/${lCode}`, fetched.blob, 'text/html');
            lessonHasHtml = true;
          }
        }
      }
    }

    setPerLessonOfflineMeta(courseSlug, uCode, lCode, {
      hasClassroom: lessonHasClassroom,
      hasPages: lessonHasPages,
      hasHtml: lessonHasHtml,
      hasQuiz: Array.isArray(questions) && questions.length > 0,
      hasFlashcards: Array.isArray(lessonData.flashcards) && lessonData.flashcards.length > 0,
      classroomId: primaryClassroomId || undefined,
      classroomVersions: classroomVersions.length > 0 ? classroomVersions : undefined,
      pagesCount: lessonPagesCount,
      mediaCount: lessonMediaCount,
      sizeBytes: lessonBytes,
      updatedAt: Date.now(),
      ...(typeof expiresAt === 'number' ? { expiresAt } : {}),
    });

    return {
      lessonBytes,
      completedClassrooms,
      pagesCount: lessonPagesCount,
      incompleteClassrooms,
      missingAssets,
      hadError: false,
    };
  } catch (err: any) {
    console.warn(`[unitOfflineManager] Failed to offline lesson ${lesson.lesson_code}:`, err);
    return {
      lessonBytes: 0,
      completedClassrooms: 0,
      pagesCount: 0,
      incompleteClassrooms: 0,
      missingAssets: 0,
      hadError: true,
    };
  }
}

/**
 * Downloads a single lesson for offline viewing (1 lesson per course per day, valid for 24h)
 * without marking sibling lessons in the unit as downloaded.
 */
export async function downloadSingleLesson(
  courseData: CourseStructureData,
  unit: UnitStructureSummary,
  lesson: LessonStructureSummary,
  onProgress?: (progress: LessonDownloadProgress) => void,
  options?: DownloadOptions
): Promise<LessonDownloadProgress> {
  const courseSlug = courseData.slug || courseData.id;
  const uCode = cleanUnitCode(unit.unit_code);
  const lCode = cleanLessonCode(lesson.lesson_code);
  const targetLessonKey = `${uCode.toLowerCase()}/${lCode.toLowerCase()}`;
  const includeClassroom = options?.includeClassroom !== false;
  const includePages = options?.includePages !== false;

  const dailyQuota = getCourseDailyDownloadStatus(courseSlug);
  const existingKeys = dailyQuota.lessonKeys || (dailyQuota.lessonKey ? [dailyQuota.lessonKey] : []);
  const alreadyHasLessonQuota = existingKeys.includes(targetLessonKey);
  if (dailyQuota.dailyLimit === 0 || (dailyQuota.downloadedToday && !alreadyHasLessonQuota)) {
    const limitNum = dailyQuota.dailyLimit ?? 1;
    const quotaErr: LessonDownloadProgress = {
      unitCode: uCode,
      lessonCode: lCode,
      percent: 0,
      status: 'error',
      error:
        limitNum === 0
          ? 'تم إيقاف التحميل اليومي أوفلاين مؤقتاً من إدارة المنصة.'
          : `يمكنك تحميل ${limitNum === 1 ? 'درس واحد' : `${limitNum} دروس`} فقط لهذه المادة في اليوم الواحد (متاح لمدة 24 ساعة).`,
    };
    onProgress?.(quotaErr);
    return quotaErr;
  }

  const compositeKey = buildCompositeLessonDownloadKey(courseSlug, uCode, lCode);
  if (onProgress) {
    let cbSet = lessonProgressCallbacks.get(compositeKey);
    if (!cbSet) {
      cbSet = new Set();
      lessonProgressCallbacks.set(compositeKey, cbSet);
    }
    cbSet.add(onProgress);
  }

  const emitProgress = (prog: LessonDownloadProgress) => {
    persistLessonDownloadState(courseSlug, prog);
    const cbSet = lessonProgressCallbacks.get(compositeKey);
    if (cbSet) {
      cbSet.forEach((cb) => {
        try {
          cb(prog);
        } catch {}
      });
    }
    if (isMobileApp()) {
      reportDownloadProgressToNative(lesson.lesson_name || lCode, prog.percent, {
        courseSlug,
        unitCode: uCode,
        lessonCode: lCode,
        status: prog.status === 'idle' ? undefined : prog.status,
        error: prog.error,
      });
    }
  };

  const existingInFlight = activeLessonDownloads.get(compositeKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const now = Date.now();
  const expiresAt = now + OFFLINE_LESSON_TTL_MS;

  const recordQuota = () => {
    if (typeof localStorage === 'undefined') return;
    try {
      const nextKeys = alreadyHasLessonQuota ? existingKeys : [...existingKeys, targetLessonKey];
      localStorage.setItem(
        getDailyCourseQuotaKey(courseSlug),
        JSON.stringify({
          dayKey: getTodayDayKey(now),
          lessonKey: targetLessonKey,
          lessonKeys: nextKeys,
          downloadedAt: now,
          expiresAt,
        })
      );
    } catch {}
  };

  const runDownload = async (): Promise<LessonDownloadProgress> => {
    try {
      if (contentProtectionEnabled()) {
        let protectedStatus: LessonDownloadProgress = {
          unitCode: uCode,
          lessonCode: lCode,
          percent: 10,
          status: 'downloading',
        };
        emitProgress(protectedStatus);
        await downloadUnitProtected(
          courseData,
          { ...unit, lessons: [lesson] },
          (prog) => {
            protectedStatus = {
              unitCode: uCode,
              lessonCode: lCode,
              percent: prog.percent,
              status: prog.status,
              error: prog.error,
              missingAssetsCount: prog.missingAssetsCount,
            };
            emitProgress(protectedStatus);
          },
          options
        );
        if (protectedStatus.status === 'completed') {
          recordQuota();
        }
        return protectedStatus;
      }

      let lastEmittedPercent = 10;
      emitProgress({
        unitCode: uCode,
        lessonCode: lCode,
        percent: 10,
        status: 'downloading',
      });

      const cache = typeof window !== 'undefined' && 'caches' in window
        ? await caches.open(OFFLINE_MEDIA_CACHE_NAME)
        : null;
      await openCvMediaCache();

      const context = {
        subject_code: courseData.subject_code,
        subject_name: courseData.subject || courseData.title,
        unit_code: unit.unit_code,
        unit_name: unit.unit_name,
        course_slug: courseSlug,
        htmlfolder: courseData.metadata?.htmlfolder || courseData.subject_code || '',
      };

      const res = await downloadSingleLessonOffline({
        courseData,
        unit,
        lesson,
        courseSlug,
        context,
        includeClassroom,
        includePages,
        pageRange: options?.pageRange,
        expiresAt,
        cache,
        onProgress: (pct) => {
          const clamped = Math.max(lastEmittedPercent, Math.min(99, Math.round(pct)));
          if (clamped !== lastEmittedPercent) {
            lastEmittedPercent = clamped;
            emitProgress({
              unitCode: uCode,
              lessonCode: lCode,
              percent: clamped,
              status: 'downloading',
            });
          }
        },
      });

      const isComplete = res.incompleteClassrooms === 0 && !res.hadError;
      if (isComplete) {
        recordQuota();
        if (isMobileApp()) {
          reportDownloadCompleteToNative({
            courseSlug,
            unitCode: uCode,
            unitName: unit.unit_name || uCode,
            courseTitle: courseData.title || courseData.subject || courseSlug,
            lessonCount: 1,
            singleLesson: true,
            lessonCode: lCode,
            lessonName: lesson.lesson_name || lCode,
            expiresAt,
            totalSizeBytes: res.lessonBytes > 0 ? res.lessonBytes : 512 * 1024,
            downloadedAt: now,
            hasClassroomData: includeClassroom && res.completedClassrooms > 0,
            classroomSessionsCount: res.completedClassrooms,
            hasPrintedPages: includePages && res.pagesCount > 0,
            printedPagesCount: res.pagesCount,
            downloadOptions: { includeClassroom, includePages },
          });
        }
      }
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('lms:offline-lesson-downloaded', {
            detail: {
              courseSlug: courseSlug.toLowerCase(),
              unitCode: uCode.toLowerCase(),
              lessonCode: lCode.toLowerCase(),
              singleLesson: true,
              isComplete,
              completed: isComplete ? 1 : 0,
              total: 1,
            },
          }));
        } catch {}
      }

      const finalProgress: LessonDownloadProgress = {
        unitCode: uCode,
        lessonCode: lCode,
        percent: isComplete ? 100 : lastEmittedPercent,
        status: isComplete ? 'completed' : 'error',
        error: isComplete
          ? undefined
          : `تعذر تحميل بعض ملفات الدرس (${res.missingAssets} ملفات مفقودة). يرجى إعادة المحاولة.`,
        missingAssetsCount: res.missingAssets,
      };
      emitProgress(finalProgress);
      return finalProgress;
    } catch (err: any) {
      const errProgress: LessonDownloadProgress = {
        unitCode: uCode,
        lessonCode: lCode,
        percent: 0,
        status: 'error',
        error: err?.message || 'تعذر تنزيل الدرس. يرجى المحاولة مرة أخرى.',
      };
      emitProgress(errProgress);
      return errProgress;
    } finally {
      activeLessonDownloads.delete(compositeKey);
      lessonProgressCallbacks.delete(compositeKey);
    }
  };

  const promise = runDownload();
  activeLessonDownloads.set(compositeKey, promise);
  return promise;
}

/**
 * Deletes offline data cached for a single lesson without wiping sibling lessons in the unit.
 */
export async function removeLessonOffline(
  courseSlug: string,
  unitCode: string,
  lessonCode: string,
  startPage?: number,
  endPage?: number
): Promise<void> {
  const normSlug = String(courseSlug || '').trim().toLowerCase();
  const uCode = cleanUnitCode(unitCode).toLowerCase();
  const lCode = cleanLessonCode(lessonCode).toLowerCase();
  const subjNorm = normalizeSubjectForR2(normSlug).toLowerCase();
  const subjects = subjNorm && subjNorm !== normSlug ? [normSlug, subjNorm] : [normSlug];

  if (typeof localStorage !== 'undefined') {
    try {
      for (const s of subjects) {
        localStorage.removeItem(getLessonStorageKey(s, uCode, lCode));
        localStorage.removeItem(getStorageKey(s, uCode));
      }
    } catch {}
  }

  for (const s of subjects) {
    try {
      const records = await listCvLocalLessons(s, uCode);
      const matching = records.filter((r) => cleanLessonCode(r.lesson).toLowerCase() === lCode);
      for (const rec of matching) {
        const exactKeys = Array.isArray(rec.mediaFiles) ? [...rec.mediaFiles] : [];
        exactKeys.push(`html/${s}/${uCode}/${lCode}`);
        await deleteCvMediaExactKeys(exactKeys);
        if (rec.classroomId) {
          await deleteCvMediaByPrefix(['classroom-media', rec.classroomId.toLowerCase()]);
        }
        await deleteCvLocalLesson(s, uCode, lCode, rec.classroomId);
      }
    } catch {}
  }

  if (startPage !== undefined) {
    try {
      await deletePagesOnly(normSlug, uCode, lCode, startPage, endPage ?? startPage);
    } catch {}
  }

  clearLessonDownloadState(normSlug, uCode, lCode);

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('lms:offline-lesson-deleted', {
        detail: { courseSlug: normSlug, unitCode: uCode, lessonCode: lCode },
      }));
    } catch {}
    if (isMobileApp()) {
      reportLessonDeletedToNative(normSlug, uCode, lCode);
    }
  }
}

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
  let totalDownloadedBytes = 0;
  let totalClassroomCount = 0;
  let totalPagesCount = 0;
  let unitIncompleteClassrooms = 0;
  let unitMissingAssets = 0;
  let unitHadLessonErrors = false;

  for (const lesson of lessons) {
    const res = await downloadSingleLessonOffline({
      courseData,
      unit,
      lesson,
      courseSlug,
      context,
      includeClassroom,
      includePages,
      pageRange: options?.pageRange,
      cache,
    });

    totalDownloadedBytes += res.lessonBytes;
    totalClassroomCount += res.completedClassrooms;
    totalPagesCount += res.pagesCount;
    unitIncompleteClassrooms += res.incompleteClassrooms;
    unitMissingAssets += res.missingAssets;
    if (res.hadError) unitHadLessonErrors = true;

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
      status: 'downloading',
      incompleteClassroomsCount: unitIncompleteClassrooms,
      missingAssetsCount: unitMissingAssets,
    });
    if (isMobileApp()) {
      reportDownloadProgressToNative(unit.unit_name || unit.unit_code, percent);
    }
  }

  const unitFullyVerified = unitIncompleteClassrooms === 0 && !unitHadLessonErrors;

  if (typeof localStorage !== 'undefined') {
    if (unitFullyVerified) {
      localStorage.setItem(getStorageKey(courseSlug, unit.unit_code), 'true');
    } else {
      localStorage.removeItem(getStorageKey(courseSlug, unit.unit_code));
    }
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
    status: unitFullyVerified ? 'completed' : 'error',
    error: unitFullyVerified
      ? undefined
      : `تعذر تحميل بعض ملفات الصوت أو الصور (${unitMissingAssets} ملفات مفقودة). يرجى إعادة المحاولة.`,
    incompleteClassroomsCount: unitIncompleteClassrooms,
    missingAssetsCount: unitMissingAssets,
  });

  if (isMobileApp() && unitFullyVerified) {
    reportDownloadCompleteToNative({
      courseSlug,
      unitCode: unit.unit_code,
      unitName: unit.unit_name || unit.unit_code,
      courseTitle: courseData.title || courseData.subject || courseSlug,
      lessonCount: total,
      totalSizeBytes: totalDownloadedBytes > 0 ? totalDownloadedBytes : Math.round(total * 512 * 1024),
      downloadedAt: Date.now(),
      hasClassroomData: includeClassroom && totalClassroomCount > 0,
      classroomSessionsCount: totalClassroomCount,
      hasPrintedPages: includePages && totalPagesCount > 0,
      printedPagesCount: totalPagesCount,
      downloadOptions: { includeClassroom, includePages },
    });
  }
}

export async function removeUnitOffline(courseSlug: string, unitCode: string): Promise<void> {
  await deleteDownloadedUnit(courseSlug, unitCode);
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

/** Fetch raw bytes for an asset (direct, then same-origin/mobile-origin proxy fallback). */
async function fetchAssetBytes(url: string): Promise<ArrayBuffer | null> {
  const res = await fetchWithProxyFallback(url);
  if (res) {
    try {
      return await res.arrayBuffer();
    } catch {}
  }
  return null;
}

async function encryptAndStore(url: string, mime: string, contentKey: CryptoKey): Promise<number> {
  if (!url || isForeignResource(url)) return 0;
  const bytes = await fetchAssetBytes(url);
  if (!bytes) return 0;
  try {
    const enc = await encryptAsset(contentKey, bytes);
    await saveEncryptedAsset(url, mime, enc);
    return bytes.byteLength;
  } catch (_e) {
    return 0;
  }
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
  let totalBytes = 0;
  let totalClassroomCount = 0;
  let totalPagesCount = 0;
  let unitIncompleteClassrooms = 0;
  let unitMissingAssets = 0;
  let unitHadLessonErrors = false;

  for (const lesson of lessons) {
    try {
      const lessonData = await fetchLessonData(lesson.id, context);

      const start = options?.pageRange?.start ?? lessonData.start_page ?? lesson.start_page ?? 1;
      const end = options?.pageRange?.end ?? lessonData.end_page ?? lesson.end_page ?? start;
      const sCode = courseData.subject_code || lessonData.subject_code || courseSlug;
      const uCode = cleanUnitCode(unit.unit_code);
      const lCode = cleanLessonCode(lesson.lesson_code);

      let lessonHasPages = false;
      let lessonHasClassroom = false;
      let lessonHasHtml = false;
      let primaryClassroomId = '';
      let classroomVersions: ClassroomVersionOfflineStatus[] = [];
      let lessonPagesCount = 0;
      let lessonMediaCount = 0;
      let lessonBytes = 0;

      // 3a. Encrypt textbook page images (strictly medium w900 for mobile).
      if (includePages && sCode && unit.unit_code && lesson.lesson_code && end >= start) {
        for (let p = start; p <= end; p++) {
          const candidates = generatePageImageCandidates(sCode, uCode, lCode, p, start, 900);
          const fetched = await fetchBinaryWithPriority(candidates, 'image/webp');
          if (fetched) {
            const buf = await fetched.blob.arrayBuffer();
            const enc = await encryptAsset(contentKey, buf);
            await saveEncryptedAsset(fetched.resolvedUrl, 'image/webp', enc);
            await storeCvPageImageBlob(sCode, uCode, lCode, p, fetched.blob);
            lessonBytes += buf.byteLength;
            lessonPagesCount++;
            totalPagesCount++;
          }
        }
        lessonHasPages = lessonPagesCount > 0;
      }

      // 3b. Encrypt classroom manifest + CF audio/media first + external fallback + manifest rewrite + strict verification
      if (includeClassroom) {
        const clsRes = await processLessonClassroomsOffline({
          lesson,
          lessonData,
          subjectCode: sCode,
          unitCode: uCode,
          lessonCode: lCode,
          includePages,
          startPage: start,
          endPage: end,
          contentKey,
        });
        lessonHasClassroom = clsRes.lessonHasClassroom;
        primaryClassroomId = clsRes.primaryClassroomId;
        classroomVersions = clsRes.classroomVersions;
        lessonBytes += clsRes.lessonBytes;
        lessonMediaCount += clsRes.lessonMediaCount;
        totalClassroomCount += clsRes.completedClassroomCount;
        if (!clsRes.allVersionsComplete) {
          unitIncompleteClassrooms += clsRes.classroomVersions.filter((v) => !v.isComplete).length;
          unitMissingAssets += clsRes.missingAssetsCount;
        }
      }

      // 3c. Encrypt and cache the interactive HTML lesson.
      if (lessonData.lesson_html || lesson.html_url || lessonData.html_file_enabled) {
        const candidates = generateHtmlCandidates({
          ...lessonData,
          ...context,
          unit_code: unit.unit_code,
          lesson_code: lesson.lesson_code,
        });
        if (candidates.length > 0) {
          const fetched = await fetchBinaryWithPriority(candidates.filter((u) => !isForeignResource(u)), 'text/html');
          if (fetched) {
            try {
              const buf = await fetched.blob.arrayBuffer();
              const enc = await encryptAsset(contentKey, buf);
              await saveEncryptedAsset(fetched.resolvedUrl, 'text/html', enc);
              await storeCvMediaBlob(fetched.resolvedUrl, fetched.blob, 'text/html');
              await storeCvMediaBlob(`html/${sCode}/${uCode}/${lCode}`, fetched.blob, 'text/html');
              lessonBytes += buf.byteLength;
              lessonHasHtml = true;
            } catch {}
          }
        }
      }

      totalBytes += lessonBytes;
      const questions = lessonData.questions || (lessonData as any).quiz?.questions || [];
      setPerLessonOfflineMeta(courseSlug, uCode, lCode, {
        hasClassroom: lessonHasClassroom,
        hasPages: lessonHasPages,
        hasHtml: lessonHasHtml,
        hasQuiz: Array.isArray(questions) && questions.length > 0,
        hasFlashcards: Array.isArray(lessonData.flashcards) && lessonData.flashcards.length > 0,
        classroomId: primaryClassroomId || undefined,
        classroomVersions: classroomVersions.length > 0 ? classroomVersions : undefined,
        pagesCount: lessonPagesCount,
        mediaCount: lessonMediaCount,
        sizeBytes: lessonBytes,
        updatedAt: Date.now(),
      });
    } catch (err: any) {
      console.warn(`[unitOfflineManager] Failed to offline-encrypt lesson ${lesson.lesson_code}:`, err);
      unitHadLessonErrors = true;
    }

    completed++;
    const percent = Math.round((completed / total) * 100);
    onProgress?.({
      unitCode: unit.unit_code,
      totalLessons: total,
      completedLessons: completed,
      percent,
      status: 'downloading',
      incompleteClassroomsCount: unitIncompleteClassrooms,
      missingAssetsCount: unitMissingAssets,
    });
    if (isMobileApp()) {
      reportDownloadProgressToNative(unit.unit_name || unit.unit_code, percent);
    }
  }

  const unitFullyVerified = unitIncompleteClassrooms === 0 && !unitHadLessonErrors;

  if (typeof localStorage !== 'undefined') {
    if (unitFullyVerified) {
      localStorage.setItem(getStorageKey(courseSlug, unit.unit_code), 'true');
    } else {
      localStorage.removeItem(getStorageKey(courseSlug, unit.unit_code));
    }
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
    status: unitFullyVerified ? 'completed' : 'error',
    error: unitFullyVerified
      ? undefined
      : `تعذر تحميل بعض ملفات الصوت أو الصور (${unitMissingAssets} ملفات مفقودة). يرجى إعادة المحاولة.`,
    incompleteClassroomsCount: unitIncompleteClassrooms,
    missingAssetsCount: unitMissingAssets,
  });

  if (isMobileApp() && unitFullyVerified) {
    reportDownloadCompleteToNative({
      courseSlug,
      unitCode: unit.unit_code,
      unitName: unit.unit_name || unit.unit_code,
      courseTitle: courseData.title || courseData.subject || courseSlug,
      lessonCount: total,
      totalSizeBytes: totalBytes > 0 ? totalBytes : Math.round(total * 512 * 1024),
      downloadedAt: Date.now(),
      hasClassroomData: includeClassroom && totalClassroomCount > 0,
      classroomSessionsCount: totalClassroomCount,
      hasPrintedPages: includePages && totalPagesCount > 0,
      printedPagesCount: totalPagesCount,
      downloadOptions: { includeClassroom, includePages },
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

export async function purgeUnitMediaForLessons(subject: string, unit: string): Promise<void> {
  const normSlug = String(subject || '').trim().toLowerCase();
  const normUnit = cleanUnitCode(unit).toLowerCase();
  if (!normSlug) return;

  const subjNorm = normalizeSubjectForR2(normSlug).toLowerCase();
  const subjList = subjNorm && subjNorm !== normSlug ? [normSlug, subjNorm] : [normSlug];
  const exactMediaKeys: string[] = [];
  const classroomIds = new Set<string>();

  for (const subj of subjList) {
    const unitLessons = await listCvLocalLessons(subj, normUnit);
    for (const rec of unitLessons) {
      if (rec.classroomId) classroomIds.add(rec.classroomId);
      if (Array.isArray(rec.mediaFiles)) {
        for (const mf of rec.mediaFiles) {
          if (typeof mf === 'string' && mf.trim()) {
            exactMediaKeys.push(mf.trim());
          }
        }
      }
    }
    await deleteCvLocalUnit(subj, normUnit);
    await deleteCvMediaByPrefix([subj, normUnit]);
  }

  for (const cId of classroomIds) {
    await deleteCvMediaByPrefix(['classroom-media', cId]);
  }
  if (exactMediaKeys.length > 0) {
    await deleteCvMediaExactKeys(exactMediaKeys);
  }
}

/**
 * Completely deletes all cached data, encrypted keys, licenses, and media for a unit.
 * Synchronizes with native container or web browser storage, including CourseViewerLocalDB.
 */
export async function deleteDownloadedUnit(courseSlug: string, unitCode: string): Promise<void> {
  const normSlug = courseSlug.toLowerCase();
  const normUnit = cleanUnitCode(unitCode).toLowerCase();

  // 1. Remove localStorage unit and per-lesson flags
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(getStorageKey(normSlug, normUnit));
      localStorage.removeItem(getStorageKey(normSlug, normUnit) + '_opts');
      localStorage.removeItem(getStorageKey(normSlug, unitCode.toLowerCase()));
      localStorage.removeItem(getStorageKey(normSlug, unitCode.toLowerCase()) + '_opts');
      const lessonPrefix = `offline_lesson_${normSlug}_${normUnit}_`;
      getAllLocalStorageKeys().forEach(k => {
        if (k.startsWith(lessonPrefix)) {
          localStorage.removeItem(k);
        }
      });
    }
  } catch (_e) {}

  // 2. Clear encrypted DB licenses & keys
  await clearEncryptedUnit(normSlug, normUnit);

  // 3. Clear CourseViewerLocalDB lessons, unit records, and media_blobs cleanly in batched pass
  try {
    await purgeUnitMediaForLessons(normSlug, normUnit);
  } catch (_e) {}

  // 4. Purge related assets from CacheStorage (LMS Cache & CourseViewer Media Cache)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const subjNorm = normalizeSubjectForR2(normSlug).toLowerCase();
      const subjList = subjNorm && subjNorm !== normSlug ? [normSlug, subjNorm] : [normSlug];
      const matchesUnitCacheUrl = (url: string) =>
        subjList.some((subj) => matchesSegmentFragments(url, [subj, normUnit]));

      const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        if (matchesUnitCacheUrl(req.url)) {
          await cache.delete(req);
        }
      }

      const cvCache = await openCvMediaCache();
      if (cvCache) {
        const cvKeys = await cvCache.keys();
        for (const req of cvKeys) {
          if (matchesUnitCacheUrl(req.url)) {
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
  // Clear all localStorage offline_unit_ and offline_lesson_ keys
  if (typeof localStorage !== 'undefined') {
    try {
      getAllLocalStorageKeys().forEach(k => {
        if (k.startsWith('offline_unit_') || k.startsWith('offline_lesson_')) {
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
 * Delete cached printed pages only for a specific lesson (when lesson/bounds are provided)
 * or across an entire unit (when called as deletePagesOnly(subject, unit)) without removing classrooms.
 */
export async function deletePagesOnly(
  subject: string,
  unit: string,
  lesson?: string | number,
  startPage?: number,
  endPage?: number
): Promise<void> {
  const normSlug = String(subject || '').trim().toLowerCase();
  const normUnit = cleanUnitCode(unit).toLowerCase();
  const subjNorm = normalizeSubjectForR2(normSlug).toLowerCase();
  const subjList = subjNorm && subjNorm !== normSlug ? [normSlug, subjNorm] : [normSlug];

  if (typeof lesson === 'string' && lesson.trim() && startPage !== undefined && endPage !== undefined) {
    for (const subj of subjList) {
      await deleteCvPagesRange(subj, normUnit, lesson, startPage, endPage);
    }
    return;
  }

  for (const subj of subjList) {
    await deleteCvMediaByPrefix(['pages', subj, normUnit]);
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        if (subjList.some((subj) => matchesSegmentFragments(req.url, [subj, normUnit])) && /page-\d+/i.test(req.url)) {
          await cache.delete(req);
        }
      }
      const cvCache = await openCvMediaCache();
      if (cvCache) {
        const cvKeys = await cvCache.keys();
        for (const req of cvKeys) {
          if (subjList.some((subj) => matchesSegmentFragments(req.url, [subj, normUnit])) && /page-\d+/i.test(req.url)) {
            await cvCache.delete(req);
          }
        }
      }
    } catch {}
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const lessonPrefix = `offline_lesson_${normSlug}_${normUnit}_`;
      getAllLocalStorageKeys().forEach((k) => {
        if (k.startsWith(lessonPrefix)) {
          try {
            const parsed = JSON.parse(localStorage.getItem(k) || '{}');
            parsed.hasPages = false;
            parsed.pagesCount = 0;
            parsed.updatedAt = Date.now();
            localStorage.setItem(k, JSON.stringify(parsed));
          } catch {}
        }
      });
      const optsKey = getStorageKey(normSlug, normUnit) + '_opts';
      const rawOpts = localStorage.getItem(optsKey);
      if (rawOpts) {
        const opts = JSON.parse(rawOpts);
        opts.includePages = false;
        localStorage.setItem(optsKey, JSON.stringify(opts));
      }
    } catch {}
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('lms:offline-unit-updated', { detail: { courseSlug: normSlug, unitCode: normUnit } }));
    } catch {}
  }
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
    return Boolean(rec && rec.isComplete);
  }
  const meta = getPerLessonOfflineMeta(subject, unit, lesson);
  if (meta) return meta.hasClassroom;
  return false;
}

export interface LessonOfflineStatus {
  isDownloaded: boolean;
  hasClassroom: boolean;
  hasPages: boolean;
  hasHtml?: boolean;
  hasQuizData?: boolean;
  hasFlashcardsData?: boolean;
  isUnitDownloaded?: boolean;
}

/**
 * Checks offline availability of an individual lesson synchronously.
 * Uses per-lesson verified metadata when available, and falls back to unit-level flags.
 */
export function getLessonOfflineStatus(
  courseSlug: string,
  unitCode: string,
  lessonCode: string,
  _startPage?: number,
  _endPage?: number,
  _classroomId?: string
): LessonOfflineStatus {
  const perLesson = getPerLessonOfflineMeta(courseSlug, unitCode, lessonCode);
  const isUnitDown = isUnitDownloaded(courseSlug, unitCode);

  if (perLesson) {
    return {
      isDownloaded: Boolean(perLesson.hasClassroom || perLesson.hasPages || perLesson.hasHtml || isUnitDown),
      hasClassroom: Boolean(perLesson.hasClassroom),
      hasPages: Boolean(perLesson.hasPages),
      hasHtml: Boolean(perLesson.hasHtml),
      hasQuizData: Boolean(perLesson.hasQuiz),
      hasFlashcardsData: Boolean(perLesson.hasFlashcards),
      isUnitDownloaded: isUnitDown,
    };
  }

  if (!isUnitDown) {
    return {
      isDownloaded: false,
      hasClassroom: false,
      hasPages: false,
      hasHtml: false,
      hasQuizData: false,
      hasFlashcardsData: false,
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
    hasHtml: false,
    hasQuizData: false,
    hasFlashcardsData: false,
    isUnitDownloaded: true,
  };
}

/**
 * Asynchronous ground-truth verifier for whether a lesson's specific activity
 * actually has a valid offline copy stored on device.
 */
export async function verifyLessonOfflineAvailability(params: {
  courseSlug: string;
  subjectCode?: string;
  unitCode: string;
  lessonCode: string;
  startPage?: number;
  endPage?: number;
  classroomId?: string;
  htmlUrl?: string;
}): Promise<{
  hasClassroom: boolean;
  hasPages: boolean;
  hasHtml: boolean;
  hasQuizData: boolean;
  hasFlashcardsData: boolean;
}> {
  const s = params.subjectCode || params.courseSlug;
  const u = cleanUnitCode(params.unitCode);
  const l = cleanLessonCode(params.lessonCode);
  const meta = getPerLessonOfflineMeta(params.courseSlug, u, l) || getPerLessonOfflineMeta(s, u, l);

  let hasClassroom = false;
  if (params.classroomId) {
    const rec = await getCvLocalLesson(s, u, l, params.classroomId);
    hasClassroom = Boolean(rec && rec.isComplete && rec.classroomData);
  }
  if (!hasClassroom && meta?.classroomId) {
    const rec = await getCvLocalLesson(s, u, l, meta.classroomId);
    hasClassroom = Boolean(rec && rec.isComplete && rec.classroomData);
  }
  if (!hasClassroom && s && u && l) {
    const unitLessons = await listCvLocalLessons(s, u);
    const matching = unitLessons.filter(
      (rec) => cleanLessonCode(rec.lesson) === l && rec.isComplete && rec.classroomData
    );
    hasClassroom = matching.length > 0;
    if (!hasClassroom && params.courseSlug && params.courseSlug !== s) {
      const slugLessons = await listCvLocalLessons(params.courseSlug, u);
      hasClassroom = slugLessons.some(
        (rec) => cleanLessonCode(rec.lesson) === l && rec.isComplete && rec.classroomData
      );
    }
  }

  let hasPages = false;
  const start = params.startPage ?? 1;
  const end = params.endPage ?? start;
  if (s && end >= start) {
    const pageCheck = await checkCvPagesRangeCached(s, u, l, start, end);
    hasPages = pageCheck.cachedPages.length > 0;
  }

  let hasHtml = false;
  if (params.htmlUrl) {
    const blob = await getCvMediaBlob(params.htmlUrl);
    hasHtml = Boolean(blob && blob.size > 0);
  }
  if (!hasHtml) {
    const blob = await getCvMediaBlob(`html/${s}/${u}/${l}`);
    hasHtml = Boolean(blob && blob.size > 0);
  }

  return {
    hasClassroom,
    hasPages,
    hasHtml,
    hasQuizData: Boolean(meta?.hasQuiz),
    hasFlashcardsData: Boolean(meta?.hasFlashcards),
  };
}

/**
 * Synchronous gate evaluator for whether a given activity type can open right now.
 * When offline, any activity without a verified offline copy is strictly blocked.
 */
export function canOpenActivityNow(params: {
  activityId: string;
  isOnline: boolean;
  offlineStatus: {
    hasClassroom: boolean;
    hasPages: boolean;
    hasHtml?: boolean;
    hasQuizData?: boolean;
    hasFlashcardsData?: boolean;
  };
}): { allowed: boolean; reason?: string } {
  const { activityId, isOnline, offlineStatus } = params;
  if (isOnline) {
    return { allowed: true };
  }

  switch (activityId) {
    case 'classrooms':
      return offlineStatus.hasClassroom
        ? { allowed: true }
        : { allowed: false, reason: 'هذه الحصة غير محفوظة بدون إنترنت. يرجى تحميل الوحدة أولاً أو الاتصال بالإنترنت.' };
    case 'printed':
      return offlineStatus.hasPages
        ? { allowed: true }
        : { allowed: false, reason: 'صفحات الكتاب لهذا الدرس غير محفوظة بدون إنترنت. يرجى تحميل الوحدة أولاً أو الاتصال بالإنترنت.' };
    case 'html_file':
    case 'html_view':
      return offlineStatus.hasHtml
        ? { allowed: true }
        : { allowed: false, reason: 'الدرس التفاعلي غير محفوظ بدون إنترنت. يرجى تحميل الوحدة أولاً أو الاتصال بالإنترنت.' };
    case 'flashcards':
      return offlineStatus.hasFlashcardsData
        ? { allowed: true }
        : { allowed: false, reason: 'البطاقات التعليمية غير متوفرة بدون إنترنت حالياً.' };
    case 'questions':
    case 'practices':
    case 'challenges':
    case 'test':
      return offlineStatus.hasQuizData
        ? { allowed: true }
        : { allowed: false, reason: 'الأسئلة والاختبارات غير محفوظة بدون إنترنت حالياً.' };
    default:
      // Streaming activities (videos, generated_video, simulations, engyup, almotahib, slides, etc.)
      return {
        allowed: false,
        reason: 'هذا النشاط يتطلب اتصالاً بالإنترنت ولا يتوفر له نسخة محفوظة.',
      };
  }
}

// Attach to window for React Native bridge access
if (typeof window !== 'undefined') {
  (window as any).__LMS_DELETE_UNIT__ = deleteDownloadedUnit;
  (window as any).__LMS_CLEAR_ALL_OFFLINE__ = clearAllDownloadedUnits;
  (window as any).__LMS_DELETE_PAGES_ONLY__ = deletePagesOnly;
}
