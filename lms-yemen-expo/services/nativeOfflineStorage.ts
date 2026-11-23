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
