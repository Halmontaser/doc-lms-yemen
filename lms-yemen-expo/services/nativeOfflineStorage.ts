import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface OfflineUnitMetadata {
  courseSlug: string;
  unitCode: string;
  unitName: string;
  courseTitle: string;
  lessonCount: number;
  totalSizeBytes: number;
  downloadedAt: number;
  singleLesson?: boolean;
  lessonCode?: string;
  lessonName?: string;
  expiresAt?: number;
  hasClassroomData?: boolean;
  classroomSessionsCount?: number;
  hasPrintedPages?: boolean;
  printedPagesCount?: number;
  downloadOptions?: {
    includeClassroom: boolean;
    includePages: boolean;
  };
}

export interface CachedGradeCourse {
  slug: string;
  title: string;
  subject: string;
  subjectCode: string;
  grade: number;
  term?: number;
  icon?: string;
}

export interface CachedGradeCurriculum {
  grade: string;
  courses: CachedGradeCourse[];
  syncedAt: number;
}

const OFFLINE_BASE_DIR = `${FileSystem.documentDirectory}lms_offline_units/`;
const METADATA_STORAGE_KEY = '@lms_yemen_offline_units_meta_v1';
const GRADE_COURSES_STORAGE_KEY = '@lms_yemen_grade_courses_meta_v1';
const ACTIVE_DOWNLOAD_STATE_KEY = '@lms_yemen_active_download_v1';
const NATIVE_FETCH_TIMEOUT_MS = 15000;
const NATIVE_DOWNLOAD_TIMEOUT_MS = 25000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = NATIVE_FETCH_TIMEOUT_MS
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

async function downloadResumableWithTimeout(
  url: string,
  localPath: string,
  timeoutMs: number = NATIVE_DOWNLOAD_TIMEOUT_MS
): Promise<FileSystem.FileSystemDownloadResult | undefined> {
  const downloadResumable = FileSystem.createDownloadResumable(url, localPath);
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        downloadResumable.pauseAsync().catch(() => {});
        reject(new Error(`Download timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });
    return await Promise.race([downloadResumable.downloadAsync(), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function normalizeCodePrefix(rawCode: string, prefix: 'u' | 'l'): string {
  const str = String(rawCode || '').trim();
  if (!str) return `${prefix}1`;
  if (prefix === 'u') {
    const match = str.match(/(?:unit|chapter|ch|[cu])[\s_]*(\d+)/i) || str.match(/(\d+)/);
    return match ? `u${match[1]}` : 'u1';
  }
  const lessonMatch = str.match(/(?:lesson|les|l)[\s_]*(\d+)/i);
  if (lessonMatch) return `l${lessonMatch[1]}`;
  const numMatch = str.match(/(?:[c]|_|^)(\d+)$/i) || str.match(/(\d+)$/);
  return numMatch ? `l${numMatch[1]}` : 'l1';
}

class NativeOfflineStorageService {
  constructor() {
    this.ensureBaseDir();
  }

  private async ensureBaseDir() {
    try {
      const info = await FileSystem.getInfoAsync(OFFLINE_BASE_DIR);
      if (!info.exists) {
        await FileSystem.makeDirectoryAsync(OFFLINE_BASE_DIR, { intermediates: true });
      }
    } catch (e) {
      console.warn('[NativeOfflineStorage] Error creating base dir:', e);
    }
  }

  public getUnitDir(courseSlug: string, unitCode: string): string {
    return `${OFFLINE_BASE_DIR}${courseSlug.toLowerCase()}_${unitCode.toLowerCase()}/`;
  }

  public getUnitPagesDir(courseSlug: string, unitCode: string): string {
    return `${this.getUnitDir(courseSlug, unitCode)}pages/`;
  }

  public getUnitLessonsDir(courseSlug: string, unitCode: string): string {
    return `${this.getUnitDir(courseSlug, unitCode)}lessons/`;
  }

  public async deletePagesOnly(courseSlug: string, unitCode: string): Promise<void> {
    try {
      const pagesDir = this.getUnitPagesDir(courseSlug, unitCode);
      const info = await FileSystem.getInfoAsync(pagesDir);
      if (info.exists) {
        await FileSystem.deleteAsync(pagesDir, { idempotent: true });
      }

      const units = await this.listDownloadedUnits();
      const updated = units.map(u => {
        if (
          u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
          u.unitCode.toLowerCase() === unitCode.toLowerCase()
        ) {
          return {
            ...u,
            hasPrintedPages: false,
            printedPagesCount: 0,
            totalSizeBytes: Math.max(0, Math.round(u.totalSizeBytes * 0.4)),
          };
        }
        return u;
      });
      await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn(`[NativeOfflineStorage] Error deleting pages for unit ${unitCode}:`, e);
    }
  }

  public async deleteClassroomOnly(courseSlug: string, unitCode: string): Promise<void> {
    try {
      for (const dir of [
        this.getUnitLessonsDir(courseSlug, unitCode),
        `${this.getUnitDir(courseSlug, unitCode)}classrooms/`,
      ]) {
        const info = await FileSystem.getInfoAsync(dir);
        if (info.exists) {
          await FileSystem.deleteAsync(dir, { idempotent: true });
        }
      }

      const units = await this.listDownloadedUnits();
      const updated = units.map(u => {
        if (
          u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
          u.unitCode.toLowerCase() === unitCode.toLowerCase()
        ) {
          return {
            ...u,
            hasClassroomData: false,
            classroomSessionsCount: 0,
            totalSizeBytes: Math.max(0, Math.round(u.totalSizeBytes * 0.6)),
          };
        }
        return u;
      });
      await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn(`[NativeOfflineStorage] Error deleting classroom for unit ${unitCode}:`, e);
    }
  }

  public async downloadCourseViewerClassroom(params: {
    courseSlug: string;
    unitCode: string;
    lessonCode: string;
    classroomId: string;
    subjectCode?: string;
    onProgress?: (progressPercent: number) => void;
  }): Promise<{
    manifestPath: string | null;
    audioCount: number;
    mediaCount: number;
    isComplete: boolean;
    missingAssets: string[];
  }> {
    const { courseSlug, unitCode, lessonCode, classroomId, subjectCode, onProgress } = params;
    const s = (subjectCode || courseSlug).trim().toLowerCase();
    const u = normalizeCodePrefix(unitCode, 'u');
    const l = normalizeCodePrefix(lessonCode, 'l');
    const cId = classroomId.trim();

    try {
      const classroomDir = `${this.getUnitDir(courseSlug, unitCode)}classrooms/${s}/${u}/${l}/${cId}/`;
      const audioDir = `${classroomDir}audio/`;
      const mediaDir = `${classroomDir}media/`;

      await FileSystem.makeDirectoryAsync(classroomDir, { intermediates: true });
      await FileSystem.makeDirectoryAsync(audioDir, { intermediates: true });
      await FileSystem.makeDirectoryAsync(mediaDir, { intermediates: true });

      const r2CoursesBase = 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
      const apiBase = 'https://lms-yemen.com';
      const isTtsKey = (key: string) =>
        String(key || '')
          .split('?')[0]
          .split('/')
          .some((seg) => seg.toLowerCase() === 'tts');

      // 1. Fetch R2 classroom folder inventory (ignoring tts folder)
      let inventoryAudio: Array<{ filename: string; key: string; url: string }> = [];
      let inventoryMedia: Array<{ filename: string; key: string; url: string }> = [];
      let inventoryManifests: Array<{ filename: string; key: string; url: string }> = [];
      let effectivePrefix = `classrooms/${s}/${u}/${l}/${cId}`;
      let fromInventory = false;

      try {
        const invUrl = `${apiBase}/api/r2/classroom-inventory?subject=${encodeURIComponent(s)}&unit=${encodeURIComponent(u)}&lesson=${encodeURIComponent(l)}&classroomId=${encodeURIComponent(cId)}`;
        const invRes = await fetchWithTimeout(invUrl);
        if (invRes.ok) {
          const invJson = await invRes.json();
          if (invJson?.success) {
            inventoryAudio = (invJson.audio || []).filter((f: any) => f?.key && !isTtsKey(f.key));
            inventoryMedia = (invJson.media || []).filter((f: any) => f?.key && !isTtsKey(f.key));
            inventoryManifests = (invJson.manifests || []).filter((f: any) => f?.key && !isTtsKey(f.key));
            if (typeof invJson.prefix === 'string' && invJson.prefix.trim()) {
              effectivePrefix = invJson.prefix.trim().replace(/^\/+|\/+$/g, '');
            }
            fromInventory =
              inventoryAudio.length > 0 ||
              inventoryMedia.length > 0 ||
              inventoryManifests.length > 0;
          }
        }
      } catch {}

      onProgress?.(10);

      // 2. Download CF R2 audio/ and media/ subfolders FIRST
      const downloadedAudioMap = new Map<string, string>(); // lower filename -> actual filename
      const downloadedAudioStems = new Map<string, string>();
      const downloadedMediaMap = new Map<string, string>();
      let downloadedAudio = 0;
      let downloadedMedia = 0;

      const preDownloads = [
        ...inventoryAudio.map((f) => ({ folder: 'audio' as const, file: f })),
        ...inventoryMedia.map((f) => ({ folder: 'media' as const, file: f })),
      ];
      const isNonBinaryErrorMime = (rawCt: unknown): boolean => {
        const lower = String(rawCt || '').toLowerCase();
        return (
          lower.includes('text/html') ||
          lower.includes('text/plain') ||
          lower.includes('application/json')
        );
      };
      const downloadBinaryChecked = async (url: string, localPath: string): Promise<boolean> => {
        try {
          const result = await downloadResumableWithTimeout(url, localPath);
          const rawCt = result?.headers?.['content-type'] || result?.headers?.['Content-Type'] || '';
          if (result && result.status >= 200 && result.status < 300 && !isNonBinaryErrorMime(rawCt)) {
            const info = await FileSystem.getInfoAsync(localPath);
            if (info.exists && (info.size ?? 0) > 0) {
              return true;
            }
          }
          await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
        } catch {
          await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
        }
        return false;
      };
      const DOWNLOAD_CONCURRENCY = 3;
      let preCompleted = 0;
      for (let i = 0; i < preDownloads.length; i += DOWNLOAD_CONCURRENCY) {
        const batch = preDownloads.slice(i, i + DOWNLOAD_CONCURRENCY);
        await Promise.allSettled(
          batch.map(async ({ folder, file }) => {
            const targetDir = folder === 'audio' ? audioDir : mediaDir;
            const localPath = `${targetDir}${file.filename}`;
            try {
              const ok = await downloadBinaryChecked(file.url, localPath);
              if (ok) {
                if (folder === 'audio') {
                  downloadedAudio++;
                  downloadedAudioMap.set(file.filename.toLowerCase(), file.filename);
                  const stem = file.filename.replace(/\.[^.]+$/, '').toLowerCase();
                  if (!downloadedAudioStems.has(stem) || file.filename.toLowerCase().endsWith('.mp3')) {
                    downloadedAudioStems.set(stem, file.filename);
                  }
                } else {
                  downloadedMedia++;
                  downloadedMediaMap.set(file.filename.toLowerCase(), file.filename);
                }
              }
            } finally {
              preCompleted++;
              onProgress?.(10 + Math.round((preCompleted / Math.max(1, preDownloads.length)) * 30));
            }
          })
        );
      }

      // 3. Download classdata.json manifest
      const manifestCandidates =
        inventoryManifests.length > 0
          ? inventoryManifests.map((m) => m.url)
          : [
              `${r2CoursesBase}/${effectivePrefix}/classdata.json`,
              `${r2CoursesBase}/${effectivePrefix}/${s}_${u}_${l}_${cId}_classdata.json`,
              `${r2CoursesBase}/${effectivePrefix}/classroom.json`,
            ];

      let classJson: any = null;
      for (const mUrl of manifestCandidates) {
        try {
          const res = await fetchWithTimeout(mUrl);
          const mCt = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && !mCt.includes('text/html')) {
            const body = await res.json();
            const parsed = body?.data || body;
            if (parsed && typeof parsed === 'object') {
              classJson = parsed;
              break;
            }
          }
        } catch {}
      }
      if (!classJson) {
        throw new Error('Failed to download classroom classdata.json');
      }

      const manifestPath = `${classroomDir}classdata.json`;
      onProgress?.(45);

      // 4. Reconcile classdata.json URLs against downloaded audio/ & media/ folders.
      //    Skip open.maic.chat whenever file already exists locally; otherwise enqueue external download.
      const assetGroupsMap = new Map<
        string,
        {
          urls: string[];
          targetDir: string;
          fallbackExt: string;
          expectedRels: Set<string>;
          callbacks: Array<(localRelativePath: string, winningUrl: string) => void>;
        }
      >();
      const registerAssetGroup = (
        urls: string[],
        targetDir: string,
        fallbackExt: string,
        expectedRel: string,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const uniqueUrls = Array.from(new Set(urls));
        if (uniqueUrls.length === 0) return;
        const mapKey = `${targetDir}:${uniqueUrls[0]}`;
        const existing = assetGroupsMap.get(mapKey);
        if (existing) {
          existing.expectedRels.add(expectedRel);
          for (const uUrl of uniqueUrls) {
            if (!existing.urls.includes(uUrl)) existing.urls.push(uUrl);
          }
          if (onResolved) existing.callbacks.push(onResolved);
        } else {
          assetGroupsMap.set(mapKey, {
            urls: uniqueUrls,
            targetDir,
            fallbackExt,
            expectedRels: new Set([expectedRel]),
            callbacks: onResolved ? [onResolved] : [],
          });
        }
      };

      const expectedRelativeMap = new Map<string, string>();

      const enqueueAudio = (
        rawAudio: any,
        audioId?: string,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const rawTrimmed = typeof rawAudio === 'string' ? rawAudio.trim() : '';
        if (rawTrimmed.startsWith('data:') || rawTrimmed.startsWith('blob:')) return;
        const refName = rawTrimmed
          ? rawTrimmed.split(/[?#]/)[0].split('/').pop() || ''
          : (audioId || '');
        const cleanName = refName ? (/\.(mp3|wav|ogg|m4a|aac)$/i.test(refName) ? refName : `${refName}.mp3`) : '';
        if (!cleanName) return;

        const stem = cleanName.replace(/\.[^.]+$/, '').toLowerCase();
        const existingLocal = downloadedAudioMap.get(cleanName.toLowerCase()) || downloadedAudioStems.get(stem);
        if (existingLocal) {
          const rel = `audio/${existingLocal}`;
          expectedRelativeMap.set(rel, rel);
          onResolved?.(rel, rel);
          return;
        }

        const relExpected = `audio/${cleanName}`;
        expectedRelativeMap.set(relExpected, relExpected);

        const candidates: string[] = [];
        if (!fromInventory) {
          candidates.push(`${r2CoursesBase}/${effectivePrefix}/audio/${cleanName}`);
          if (/\.mp3$/i.test(cleanName)) {
            candidates.push(`${r2CoursesBase}/${effectivePrefix}/audio/${cleanName.replace(/\.mp3$/i, '.wav')}`);
          }
        }
        if (rawTrimmed && /^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('.r2.dev')) {
          candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
          candidates.push(`${apiBase}/api/proxy?url=${encodeURIComponent(rawTrimmed)}`);
        }
        if (cId && cleanName) {
          const maicUrl = `http://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/audio/${encodeURIComponent(cleanName)}`;
          candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/audio/${encodeURIComponent(cleanName)}`);
          candidates.push(`${apiBase}/api/proxy?url=${encodeURIComponent(maicUrl)}`);
        }
        registerAssetGroup(candidates, audioDir, 'mp3', relExpected, onResolved);
      };

      const enqueueVisual = (
        rawVis: any,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const rawTrimmed = typeof rawVis === 'string' ? rawVis.trim() : '';
        if (!rawTrimmed || rawTrimmed.startsWith('data:') || rawTrimmed.startsWith('blob:')) return;
        const filename = rawTrimmed.split(/[?#]/)[0].split('/').pop() || '';
        if (!filename) return;

        const existingLocal = downloadedMediaMap.get(filename.toLowerCase());
        if (existingLocal) {
          const rel = `media/${existingLocal}`;
          expectedRelativeMap.set(rel, rel);
          onResolved?.(rel, rel);
          return;
        }

        const relExpected = `media/${filename}`;
        expectedRelativeMap.set(relExpected, relExpected);

        const candidates: string[] = [];
        if (!fromInventory) {
          candidates.push(`${r2CoursesBase}/${effectivePrefix}/media/${filename}`);
        }
        if (/^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('.r2.dev')) {
          candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
          candidates.push(`${apiBase}/api/proxy?url=${encodeURIComponent(rawTrimmed)}`);
        }
        if (cId && filename) {
          const maicUrl = `http://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/media/${encodeURIComponent(filename)}`;
          candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/media/${encodeURIComponent(filename)}`);
          candidates.push(`${apiBase}/api/proxy?url=${encodeURIComponent(maicUrl)}`);
        }
        registerAssetGroup(candidates, mediaDir, 'webp', relExpected, onResolved);
      };

      const extractAssets = (arr?: any[]) => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          const a = item.audio_url || item.audio || item.voiceover || item.voiceover_url || item.narration;
          if (typeof a === 'string' && a.trim()) {
            enqueueAudio(a, undefined, (rel) => {
              item.localAudioPath = rel;
              item.audio_url = rel;
            });
          }

          const elements = item?.content?.canvas?.elements;
          if (Array.isArray(elements)) {
            for (const el of elements) {
              if ((el?.type === 'image' || el?.type === 'video') && typeof el.src === 'string') {
                enqueueVisual(el.src, (rel) => {
                  el.localMediaPath = rel;
                  el.src = rel;
                });
              }
            }
          }

          if (Array.isArray(item.actions)) {
            for (const act of item.actions) {
              if (!act || typeof act !== 'object') continue;
              if (act.visualUrl) {
                enqueueVisual(act.visualUrl, (rel) => {
                  act.localVisualPath = rel;
                  act.visualUrl = rel;
                });
              }
              const actAudio = act.audioUrl || act.url || act.audioRef || act.audio;
              if (actAudio || act.audioId) {
                enqueueAudio(actAudio, act.audioId, (rel) => {
                  act.localAudioPath = rel;
                  act.audioUrl = rel;
                  act.url = rel;
                });
              }
            }
          }
        }
      };

      extractAssets(classJson.steps);
      extractAssets(classJson.scenes);
      extractAssets(classJson.dialogue);

      const assetGroups = Array.from(assetGroupsMap.values());
      let groupsCompleted = 0;
      for (let i = 0; i < assetGroups.length; i += DOWNLOAD_CONCURRENCY) {
        const batch = assetGroups.slice(i, i + DOWNLOAD_CONCURRENCY);
        await Promise.allSettled(
          batch.map(async (group, offset) => {
            const idx = i + offset;
            try {
              for (const candidateUrl of group.urls) {
                const cleanCandidate = candidateUrl.includes('/api/proxy?url=')
                  ? decodeURIComponent(candidateUrl.split('/api/proxy?url=')[1] || '')
                  : candidateUrl;
                const candName = cleanCandidate.split(/[?#]/)[0].split('/').pop() || `asset_${idx}.${group.fallbackExt}`;
                const localPath = `${group.targetDir}${candName}`;
                const ok = await downloadBinaryChecked(candidateUrl, localPath);
                if (ok) {
                  const relSubDir = group.targetDir === audioDir ? 'audio' : 'media';
                  const savedRel = `${relSubDir}/${candName}`;
                  for (const expRel of group.expectedRels) {
                    expectedRelativeMap.set(expRel, savedRel);
                  }
                  for (const cb of group.callbacks) {
                    cb(savedRel, candidateUrl);
                  }
                  if (group.targetDir === audioDir) downloadedAudio++;
                  else downloadedMedia++;
                  break;
                }
              }
            } finally {
              groupsCompleted++;
              const percent = 45 + Math.round((groupsCompleted / Math.max(1, assetGroups.length)) * 45);
              onProgress?.(percent);
            }
          })
        );
      }

      await FileSystem.writeAsStringAsync(manifestPath, JSON.stringify(classJson));

      // 5. Strictly verify every expected audio & image file exists on disk with size > 0
      const missingAssets: string[] = [];
      for (const relPath of Array.from(new Set(expectedRelativeMap.values()))) {
        const fullPath = `${classroomDir}${relPath}`;
        try {
          const info = await FileSystem.getInfoAsync(fullPath);
          if (!info.exists || (info.size ?? 0) <= 0) {
            missingAssets.push(relPath);
          }
        } catch {
          missingAssets.push(relPath);
        }
      }

      onProgress?.(100);
      const isComplete = missingAssets.length === 0;
      return {
        manifestPath: isComplete ? manifestPath : null,
        audioCount: downloadedAudio,
        mediaCount: downloadedMedia,
        isComplete,
        missingAssets,
      };
    } catch (err) {
      console.warn('[NativeOfflineStorage] downloadCourseViewerClassroom error:', err);
      return {
        manifestPath: null,
        audioCount: 0,
        mediaCount: 0,
        isComplete: false,
        missingAssets: ['classdata.json'],
      };
    }
  }

  public async downloadCourseViewerPages(params: {
    courseSlug: string;
    unitCode: string;
    lessonCode: string;
    startPage: number;
    endPage: number;
    subjectCode?: string;
    onProgress?: (current: number, total: number) => void;
  }): Promise<number> {
    const { courseSlug, unitCode, lessonCode, startPage, endPage, subjectCode, onProgress } = params;
    const s = (subjectCode || courseSlug).trim().toLowerCase();
    const u = normalizeCodePrefix(unitCode, 'u');
    const l = normalizeCodePrefix(lessonCode, 'l');
    const pagesDir = this.getUnitPagesDir(courseSlug, unitCode);
    const r2ImagesBase = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

    try {
      await FileSystem.makeDirectoryAsync(pagesDir, { intermediates: true });
      const total = Math.max(1, endPage - startPage + 1);
      let downloaded = 0;

      for (let p = startPage; p <= endPage; p++) {
        const candidates = [
          { ext: 'webp', fileName: `page-${p}-w900.webp` },
          { ext: 'jpg', fileName: `page-${p}.jpg` },
          { ext: 'png', fileName: `page-${p}.png` },
        ];
        let pageOk = false;
        let lastErr: unknown = null;

        for (const cand of candidates) {
          const localPath = `${pagesDir}${cand.fileName}`;
          const remoteUrl = `${r2ImagesBase}/${s}/${u}/${l}/${cand.fileName}`;
          try {
            const result = await downloadResumableWithTimeout(remoteUrl, localPath);
            if (result && result.status >= 200 && result.status < 300) {
              downloaded++;
              pageOk = true;
              break;
            }
            // Remove invalid/empty fallback file on non-2xx
            await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
          } catch (err) {
            lastErr = err;
            await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
          }
        }

        if (!pageOk && lastErr) {
          console.warn(`[NativeOfflineStorage] Error downloading page ${p}:`, lastErr);
        }

        onProgress?.(downloaded, total);
      }

      return downloaded;
    } catch (err) {
      console.warn('[NativeOfflineStorage] downloadCourseViewerPages error:', err);
      return 0;
    }
  }

  public async getStorageUsage(): Promise<{ totalBytes: number; totalMB: string }> {
    try {
      await this.ensureBaseDir();
      const units = await this.listDownloadedUnits();
      const totalBytes = units.reduce((acc, u) => acc + (u.totalSizeBytes || 0), 0);
      const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
      return { totalBytes, totalMB };
    } catch {
      return { totalBytes: 0, totalMB: '0.0' };
    }
  }

  public async listDownloadedUnits(): Promise<OfflineUnitMetadata[]> {
    try {
      const raw = await AsyncStorage.getItem(METADATA_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as OfflineUnitMetadata[];
      if (!Array.isArray(parsed)) return [];
      const now = Date.now();
      const active = parsed.filter(
        u => !(typeof u?.expiresAt === 'number' && now >= u.expiresAt)
      );
      if (active.length !== parsed.length) {
        await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(active));
      }
      return active;
    } catch {
      return [];
    }
  }

  public async isUnitDownloaded(courseSlug: string, unitCode: string): Promise<boolean> {
    const units = await this.listDownloadedUnits();
    return units.some(
      u => u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
           u.unitCode.toLowerCase() === unitCode.toLowerCase()
    );
  }

  public async registerUnit(metadata: OfflineUnitMetadata): Promise<void> {
    const units = await this.listDownloadedUnits();
    const metaLesson = (metadata.lessonCode || '').toLowerCase();
    const filtered = units.filter(
      u => !(
        u.courseSlug.toLowerCase() === metadata.courseSlug.toLowerCase() &&
        u.unitCode.toLowerCase() === metadata.unitCode.toLowerCase() &&
        ((u.lessonCode || '').toLowerCase() === metaLesson)
      )
    );
    const updated = [...filtered, metadata];
    await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(updated));
  }

  public async deleteUnit(courseSlug: string, unitCode: string, lessonCode?: string): Promise<void> {
    try {
      const targetLesson = (lessonCode || '').toLowerCase();
      const units = await this.listDownloadedUnits();
      const updated = units.filter(
        u => !(
          u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
          u.unitCode.toLowerCase() === unitCode.toLowerCase() &&
          (!targetLesson || (u.lessonCode || '').toLowerCase() === targetLesson)
        )
      );
      const hasRemainingInUnit = updated.some(
        u =>
          u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
          u.unitCode.toLowerCase() === unitCode.toLowerCase()
      );
      if (!hasRemainingInUnit) {
        const dir = this.getUnitDir(courseSlug, unitCode);
        const info = await FileSystem.getInfoAsync(dir);
        if (info.exists) {
          await FileSystem.deleteAsync(dir, { idempotent: true });
        }
      }
      await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn(`[NativeOfflineStorage] Error deleting unit ${unitCode}:`, e);
    }
  }

  public async downloadFile(
    remoteUrl: string,
    courseSlug: string,
    unitCode: string,
    fileName: string,
    onProgress?: (progressPercent: number) => void
  ): Promise<string | null> {
    try {
      const unitDir = this.getUnitDir(courseSlug, unitCode);
      const dirInfo = await FileSystem.getInfoAsync(unitDir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(unitDir, { intermediates: true });
      }

      const localPath = `${unitDir}${fileName}`;
      const downloadResumable = FileSystem.createDownloadResumable(
        remoteUrl,
        localPath,
        {},
        downloadProgress => {
          if (downloadProgress.totalBytesExpectedToWrite > 0 && onProgress) {
            const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
            onProgress(Math.min(100, Math.round(progress * 100)));
          }
        }
      );

      const result = await downloadResumable.downloadAsync();
      return result?.uri || null;
    } catch (err) {
      console.warn(`[NativeOfflineStorage] Failed to download ${remoteUrl}:`, err);
      return null;
    }
  }

  public async registerGradeCurriculum(grade: string, courses: CachedGradeCourse[]): Promise<void> {
    try {
      const curriculum: CachedGradeCurriculum = {
        grade,
        courses,
        syncedAt: Date.now(),
      };
      await AsyncStorage.setItem(`${GRADE_COURSES_STORAGE_KEY}_${grade}`, JSON.stringify(curriculum));
    } catch (e) {
      console.warn(`[NativeOfflineStorage] Error registering grade ${grade}:`, e);
    }
  }

  public async getCachedGradeCurriculum(grade: string): Promise<CachedGradeCurriculum | null> {
    try {
      const raw = await AsyncStorage.getItem(`${GRADE_COURSES_STORAGE_KEY}_${grade}`);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  public async listAllCachedGrades(): Promise<CachedGradeCurriculum[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const gradeKeys = keys.filter(k => k.startsWith(GRADE_COURSES_STORAGE_KEY));
      if (gradeKeys.length === 0) return [];
      const items = await AsyncStorage.multiGet(gradeKeys);
      return items
        .map(([_, v]) => {
          if (!v) return null;
          try {
            return JSON.parse(v);
          } catch {
            return null;
          }
        })
        .filter((c): c is CachedGradeCurriculum => Boolean(c));
    } catch {
      return [];
    }
  }

  public async clearAll(): Promise<void> {
    try {
      await FileSystem.deleteAsync(OFFLINE_BASE_DIR, { idempotent: true });
      await AsyncStorage.removeItem(METADATA_STORAGE_KEY);
      const keys = await AsyncStorage.getAllKeys();
      const gradeKeys = keys.filter(k => k.startsWith(GRADE_COURSES_STORAGE_KEY));
      if (gradeKeys.length > 0) {
        await AsyncStorage.multiRemove(gradeKeys);
      }
      await this.ensureBaseDir();
    } catch (e) {
      console.warn('[NativeOfflineStorage] Error clearing storage:', e);
    }
  }
}

export const nativeOfflineStorage = new NativeOfflineStorageService();
