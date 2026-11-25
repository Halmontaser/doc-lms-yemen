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
    const u = unitCode.replace(/^[^0-9]+/, 'u');
    const l = lessonCode.replace(/^[^0-9]+/, 'l');
    const cId = classroomId.trim();

    try {
      const lessonsDir = `${this.getUnitLessonsDir(courseSlug, unitCode)}${l}/`;
      const audioDir = `${lessonsDir}audio/`;

      await FileSystem.makeDirectoryAsync(lessonsDir, { intermediates: true });
      await FileSystem.makeDirectoryAsync(audioDir, { intermediates: true });

      // 1. Fetch classroom manifest from CourseViewer API
      const apiUrl = `https://courseviewer.lms-yemen.com/api/classroom-data?subject=${s}&unit=${u}&lesson=${l}&id=${cId}`;
      const res = await fetch(apiUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from CourseViewer API`);
      }

      const body = await res.json();
      const classJson = body.data || body;
      const manifestPath = `${lessonsDir}classroom_${cId}.json`;
      await FileSystem.writeAsStringAsync(manifestPath, JSON.stringify(classJson));

      onProgress?.(30);

      // 2. Extract and download audio files
      const audioUrls: string[] = [];
      const extractAudio = (arr?: any[]) => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          const a = item.audio_url || item.audio || item.voiceover || item.voiceover_url || item.narration;
          if (typeof a === 'string' && a.trim()) audioUrls.push(a.trim());
          if (Array.isArray(item.actions)) {
            for (const act of item.actions) {
              const actAudio = act.audioUrl || act.url || act.audio;
              if (typeof actAudio === 'string' && actAudio.trim()) audioUrls.push(actAudio.trim());
            }
          }
        }
      };

      extractAudio(classJson.steps);
      extractAudio(classJson.scenes);
      extractAudio(classJson.dialogue);

      let downloadedAudio = 0;
      for (let i = 0; i < audioUrls.length; i++) {
        let aUrl = audioUrls[i];
        if (aUrl.startsWith('/api/')) {
          aUrl = `https://courseviewer.lms-yemen.com${aUrl}`;
        }
        const fileName = aUrl.split(/[?#]/)[0].split('/').pop() || `audio_${i}.mp3`;
        const localAudioPath = `${audioDir}${fileName}`;

        try {
          const downloadResumable = FileSystem.createDownloadResumable(aUrl, localAudioPath);
          await downloadResumable.downloadAsync();
          downloadedAudio++;
        } catch {}

        const percent = 30 + Math.round(((i + 1) / Math.max(1, audioUrls.length)) * 70);
        onProgress?.(percent);
      }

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
    const { courseSlug, unitCode, startPage, endPage, subjectCode, onProgress } = params;
    const s = (subjectCode || courseSlug).trim().toLowerCase();
    const pagesDir = this.getUnitPagesDir(courseSlug, unitCode);

    try {
      await FileSystem.makeDirectoryAsync(pagesDir, { intermediates: true });
      const total = Math.max(1, endPage - startPage + 1);
      let downloaded = 0;

      for (let p = startPage; p <= endPage; p++) {
        const pageFileName = `page-${p}-w900.webp`;
        const localPath = `${pagesDir}${pageFileName}`;
        const remoteUrl = `https://courseviewer.lms-yemen.com/pages/${s}/pages/${pageFileName}`;

        try {
          const downloadResumable = FileSystem.createDownloadResumable(remoteUrl, localPath);
          await downloadResumable.downloadAsync();
          downloaded++;
        } catch (err) {
          console.warn(`[NativeOfflineStorage] Error downloading page ${p}:`, err);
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
