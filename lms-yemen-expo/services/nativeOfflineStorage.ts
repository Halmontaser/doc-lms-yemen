import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface OfflineUnitMetadata {
  courseSlug: string;
  unitCode: string;
  unitName: string;
  courseTitle: string;
  lessonCount: number;
  totalSizeBytes: number;
  downloadedAt: number;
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
      const lessonsDir = this.getUnitLessonsDir(courseSlug, unitCode);
      const info = await FileSystem.getInfoAsync(lessonsDir);
      if (info.exists) {
        await FileSystem.deleteAsync(lessonsDir, { idempotent: true });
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
  }): Promise<{ manifestPath: string | null; audioCount: number }> {
    const { courseSlug, unitCode, lessonCode, classroomId, subjectCode, onProgress } = params;
    const s = (subjectCode || courseSlug).trim().toLowerCase();
    const u = normalizeCodePrefix(unitCode, 'u');
    const l = normalizeCodePrefix(lessonCode, 'l');
    const cId = classroomId.trim();

    try {
      const lessonsDir = `${this.getUnitLessonsDir(courseSlug, unitCode)}${l}/`;
      const audioDir = `${lessonsDir}audio/`;

      await FileSystem.makeDirectoryAsync(lessonsDir, { intermediates: true });
      await FileSystem.makeDirectoryAsync(audioDir, { intermediates: true });

      // 1. Fetch classroom manifest directly from R2 storage
      const r2CoursesBase = 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
      const manifestUrl = `${r2CoursesBase}/classrooms/${s}/${u}/${l}/${cId}/classdata.json`;
      const res = await fetch(manifestUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from Classroom asset storage`);
      }

      const body = await res.json();
      const classJson = body.data || body;
      const manifestPath = `${lessonsDir}classroom_${cId}.json`;

      onProgress?.(30);

      // 2. Extract and download audio & image files (CF R2 audio/ folder first, external link fallback; deduplicated)
      const assetGroupsMap = new Map<
        string,
        {
          urls: string[];
          targetDir: string;
          fallbackExt: string;
          callbacks: Array<(localRelativePath: string, winningUrl: string) => void>;
        }
      >();
      const registerAssetGroup = (
        urls: string[],
        targetDir: string,
        fallbackExt: string,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const uniqueUrls = Array.from(new Set(urls));
        if (uniqueUrls.length === 0) return;
        const mapKey = `${targetDir}:${uniqueUrls[0]}`;
        const existing = assetGroupsMap.get(mapKey);
        if (existing) {
          for (const uUrl of uniqueUrls) {
            if (!existing.urls.includes(uUrl)) existing.urls.push(uUrl);
          }
          if (onResolved) existing.callbacks.push(onResolved);
        } else {
          assetGroupsMap.set(mapKey, {
            urls: uniqueUrls,
            targetDir,
            fallbackExt,
            callbacks: onResolved ? [onResolved] : [],
          });
        }
      };
      const mediaDir = `${lessonsDir}media/`;
      await FileSystem.makeDirectoryAsync(mediaDir, { intermediates: true });

      const enqueueAudio = (
        rawAudio: any,
        audioId?: string,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const rawTrimmed = typeof rawAudio === 'string' ? rawAudio.trim() : '';
        const refName = audioId || (rawTrimmed ? rawTrimmed.split(/[?#]/)[0].split('/').pop() : '');
        const cleanName = refName ? (/\.(mp3|wav|ogg|m4a|aac)$/i.test(refName) ? refName : `${refName}.mp3`) : '';
        const candidates: string[] = [];
        if (cleanName) {
          candidates.push(`${r2CoursesBase}/classrooms/${s}/${u}/${l}/${cId}/audio/${cleanName}`);
          if (/\.mp3$/i.test(cleanName)) {
            candidates.push(`${r2CoursesBase}/classrooms/${s}/${u}/${l}/${cId}/audio/${cleanName.replace(/\.mp3$/i, '.wav')}`);
          }
          candidates.push(`${r2CoursesBase}/classrooms/${cId}/audio/${cleanName}`);
        }
        if (rawTrimmed && /^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('.r2.dev')) {
          candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
        }
        if (cId && cleanName && !rawTrimmed.includes('open.maic.chat')) {
          candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/audio/${encodeURIComponent(cleanName)}`);
        }
        registerAssetGroup(candidates, audioDir, 'mp3', onResolved);
      };

      const enqueueVisual = (
        rawVis: any,
        onResolved?: (localRelativePath: string, winningUrl: string) => void
      ) => {
        const rawTrimmed = typeof rawVis === 'string' ? rawVis.trim() : '';
        if (!rawTrimmed || rawTrimmed.startsWith('data:') || rawTrimmed.startsWith('blob:')) return;
        const filename = rawTrimmed.split(/[?#]/)[0].split('/').pop() || '';
        const candidates: string[] = [];
        if (filename) {
          candidates.push(`${r2CoursesBase}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`);
          candidates.push(`https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/${s}/${u}/${l}/${filename}`);
        }
        if (/^https?:\/\//i.test(rawTrimmed) && !rawTrimmed.includes('.r2.dev')) {
          candidates.push(rawTrimmed.replace(/^http:\/\//i, 'https://'));
        }
        registerAssetGroup(candidates, mediaDir, 'webp', onResolved);
      };

      const extractAssets = (arr?: any[]) => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          const a = item.audio_url || item.audio || item.voiceover || item.voiceover_url || item.narration;
          if (typeof a === 'string' && a.trim()) {
            enqueueAudio(a, undefined, (rel) => {
              item.localAudioPath = rel;
            });
          }

          const elements = item?.content?.canvas?.elements;
          if (Array.isArray(elements)) {
            for (const el of elements) {
              if ((el?.type === 'image' || el?.type === 'video') && typeof el.src === 'string') {
                enqueueVisual(el.src, (rel) => {
                  el.localMediaPath = rel;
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
                });
              }
              const actAudio = act.audioUrl || act.url || act.audioRef || act.audio;
              if (actAudio || act.audioId) {
                enqueueAudio(actAudio, act.audioId, (rel) => {
                  act.localAudioPath = rel;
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
      let downloadedAudio = 0;
      for (let i = 0; i < assetGroups.length; i++) {
        const group = assetGroups[i];

        for (const candidateUrl of group.urls) {
          const candName = candidateUrl.split(/[?#]/)[0].split('/').pop() || `asset_${i}.${group.fallbackExt}`;
          const localPath = `${group.targetDir}${candName}`;
          try {
            const downloadResumable = FileSystem.createDownloadResumable(candidateUrl, localPath);
            const result = await downloadResumable.downloadAsync();
            if (result && result.status >= 200 && result.status < 300) {
              const relSubDir = group.targetDir === audioDir ? 'audio' : 'media';
              for (const cb of group.callbacks) {
                cb(`${relSubDir}/${candName}`, candidateUrl);
              }
              if (group.targetDir === audioDir) downloadedAudio++;
              break;
            }
            await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
          } catch {
            await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => {});
          }
        }

        const percent = 30 + Math.round(((i + 1) / Math.max(1, assetGroups.length)) * 70);
        onProgress?.(percent);
      }

      await FileSystem.writeAsStringAsync(manifestPath, JSON.stringify(classJson));

      return { manifestPath, audioCount: downloadedAudio };
    } catch (err) {
      console.warn('[NativeOfflineStorage] downloadCourseViewerClassroom error:', err);
      return { manifestPath: null, audioCount: 0 };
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
            const downloadResumable = FileSystem.createDownloadResumable(remoteUrl, localPath);
            const result = await downloadResumable.downloadAsync();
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
      return JSON.parse(raw);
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
    const filtered = units.filter(
      u => !(u.courseSlug.toLowerCase() === metadata.courseSlug.toLowerCase() &&
             u.unitCode.toLowerCase() === metadata.unitCode.toLowerCase())
    );
    const updated = [...filtered, metadata];
    await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(updated));
  }

  public async deleteUnit(courseSlug: string, unitCode: string): Promise<void> {
    try {
      const dir = this.getUnitDir(courseSlug, unitCode);
      const info = await FileSystem.getInfoAsync(dir);
      if (info.exists) {
        await FileSystem.deleteAsync(dir, { idempotent: true });
      }

      const units = await this.listDownloadedUnits();
      const updated = units.filter(
        u => !(u.courseSlug.toLowerCase() === courseSlug.toLowerCase() &&
               u.unitCode.toLowerCase() === unitCode.toLowerCase())
      );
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
