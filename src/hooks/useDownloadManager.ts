import { useState, useEffect, useCallback, useRef } from 'react';
import {
  openCourseViewerDB,
  listCvLocalLessons,
  getCvLocalLesson,
  deleteCvLocalLesson,
  deleteCvLocalUnit,
  buildCvLessonKey,
  deleteCvPagesRange,
  checkCvPagesRangeCached,
  storeCvPageImageBlob,
  type LocalLessonRecord,
  type DownloadTaskRecord,
} from '../lib/courseviewerStorage';
import {
  generatePageImageUrl,
  cleanUnitCode,
  cleanLessonCode,
  generateClassroomUrl,
} from '../lib/utils';
import { extractClassroomMediaUrls, isForeignResource } from '../services/unitOfflineManager';

export interface LessonDownloadTarget {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  title?: string;
  zipUrl?: string;
  jsonUrl?: string;
}

export interface DownloadOptions {
  includeClassroom: boolean;
  includePages: boolean;
  pageRange?: { start: number; end: number };
}

export interface StorageStats {
  usedBytes: number;
  quotaBytes: number;
  isPersisted: boolean;
}

export interface UseDownloadManagerReturn {
  tasks: DownloadTaskRecord[];
  isDownloading: boolean;
  activeTask: DownloadTaskRecord | null;
  storageStats: StorageStats | null;
  downloadLesson: (target: LessonDownloadTarget) => Promise<void>;
  downloadLessonWithOptions: (
    target: LessonDownloadTarget,
    options?: Partial<DownloadOptions>,
    onPageProgress?: (current: number, total: number) => void
  ) => Promise<void>;
  downloadLessonPages: (
    subject: string,
    unit: string,
    lesson: string,
    startPage: number,
    endPage: number,
    onProgress?: (current: number, total: number) => void
  ) => Promise<void>;
  downloadUnit: (subject: string, unit: string, lessons: LessonDownloadTarget[]) => Promise<void>;
  cancelTask: (taskId: string) => void;
  deleteLesson: (subject: string, unit: string, lesson: string, classroomId: string) => Promise<void>;
  deletePagesOnly: (subject: string, unit: string, lesson: string, startPage: number, endPage: number) => Promise<void>;
  deleteUnit: (subject: string, unit: string) => Promise<void>;
  checkIsDownloaded: (subject: string, unit: string, lesson: string, classroomId: string) => Promise<boolean>;
  checkPagesStatus: (
    subject: string,
    unit: string,
    lesson: string,
    startPage: number,
    endPage: number
  ) => Promise<{ cachedPages: number[]; totalPages: number; isFullyCached: boolean }>;
  enablePersistentStorage: () => Promise<boolean>;
  refreshStats: () => Promise<void>;
}

export function useDownloadManager(): UseDownloadManagerReturn {
  const [tasks, setTasks] = useState<DownloadTaskRecord[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [activeTask, setActiveTask] = useState<DownloadTaskRecord | null>(null);
  const queueRef = useRef<LessonDownloadTarget[]>([]);

  const refreshStats = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
        setStorageStats({
          usedBytes: est.usage || 0,
          quotaBytes: est.quota || 0,
          isPersisted: persisted,
        });
      } catch {}
    }
  }, []);

  const enablePersistentStorage = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      try {
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  const checkIsDownloaded = useCallback(
    async (subject: string, unit: string, lesson: string, classroomId: string): Promise<boolean> => {
      const rec = await getCvLocalLesson(subject, unit, lesson, classroomId);
      return Boolean(rec && rec.isComplete);
    },
    []
  );

  const checkPagesStatus = useCallback(
    async (subject: string, unit: string, lesson: string, startPage: number, endPage: number) => {
      return await checkCvPagesRangeCached(subject, unit, lesson, startPage, endPage);
    },
    []
  );

  const deletePagesOnly = useCallback(
    async (subject: string, unit: string, lesson: string, startPage: number, endPage: number) => {
      await deleteCvPagesRange(subject, unit, lesson, startPage, endPage);
      await refreshStats();
    },
    [refreshStats]
  );

  const deleteLesson = useCallback(
    async (subject: string, unit: string, lesson: string, classroomId: string) => {
      await deleteCvLocalLesson(subject, unit, lesson, classroomId);
      await refreshStats();
    },
    [refreshStats]
  );

  const deleteUnit = useCallback(
    async (subject: string, unit: string) => {
      await deleteCvLocalUnit(subject, unit);
      await refreshStats();
    },
    [refreshStats]
  );

  const downloadLessonPages = useCallback(
    async (
      subject: string,
      unit: string,
      lesson: string,
      startPage: number,
      endPage: number,
      onProgress?: (current: number, total: number) => void
    ) => {
      const s = (subject || '').trim().toLowerCase();
      const u = cleanUnitCode(unit);
      const l = cleanLessonCode(lesson);
      const total = Math.max(1, endPage - startPage + 1);
      let current = 0;

      for (let p = startPage; p <= endPage; p++) {
        const pageUrl = generatePageImageUrl(s, u, l, p, 900);
        try {
          const res = await fetch(pageUrl);
          if (res.ok) {
            const blob = await res.blob();
            await storeCvPageImageBlob(s, u, l, p, blob);
          }
        } catch (err) {
          console.warn(`[useDownloadManager] Failed caching page ${p}:`, err);
        }
        current++;
        onProgress?.(current, total);
      }
      await refreshStats();
    },
    [refreshStats]
  );

  const downloadLesson = useCallback(
    async (target: LessonDownloadTarget) => {
      setIsDownloading(true);
      const taskId = buildCvLessonKey(target.subject, target.unit, target.lesson, target.classroomId);

      const taskRecord: DownloadTaskRecord = {
        taskId,
        subject: target.subject,
        unit: target.unit,
        lesson: target.lesson,
        classroomId: target.classroomId,
        title: target.title || `درس ${target.lesson}`,
        zipUrl: target.zipUrl,
        status: 'downloading',
        progress: 10,
        downloadedBytes: 0,
        totalBytes: 0,
        createdAt: Date.now(),
      };

      setActiveTask(taskRecord);
      setTasks((prev) => [taskRecord, ...prev.filter((t) => t.taskId !== taskId)]);

      try {
        const s = target.subject.trim().toLowerCase();
        const u = cleanUnitCode(target.unit);
        const l = cleanLessonCode(target.lesson);
        const cId = target.classroomId.trim();

        // Fetch classroom manifest via Cloudflare API endpoint or direct R2 JSON
        const apiManifestUrl = `/api/classroom-data?subject=${s}&unit=${u}&lesson=${l}&id=${cId}`;
        const fallbackUrl = generateClassroomUrl(cId, { subject_code: s, unit_code: u, lesson_code: l });

        let classJson: any = null;
        let res = await fetch(apiManifestUrl).catch(() => null);
        if (res && res.ok) {
          const body = await res.json();
          classJson = body.data || body;
        } else {
          res = await fetch(fallbackUrl).catch(() => null);
          if (res && res.ok) {
            classJson = await res.json();
          }
        }

        taskRecord.progress = 50;
        setActiveTask({ ...taskRecord });

        const mediaUrls = extractClassroomMediaUrls(classJson);
        for (const mUrl of mediaUrls) {
          if (!isForeignResource(mUrl)) {
            try {
              const mRes = await fetch(mUrl);
              if (mRes.ok) {
                const mBlob = await mRes.blob();
                const basename = mUrl.split('/').pop() || mUrl;
                const { storeCvMediaBlob } = await import('../lib/courseviewerStorage');
                await storeCvMediaBlob(`classroom-media/${cId}/media/${basename}`, mBlob);
                await storeCvMediaBlob(basename, mBlob);
              }
            } catch {}
          }
        }

        const { saveCvLocalLesson } = await import('../lib/courseviewerStorage');
        await saveCvLocalLesson({
          lessonKey: taskId,
          subject: s,
          unit: u,
          lesson: l,
          classroomId: cId,
          title: taskRecord.title,
          scenesCount: Array.isArray(classJson?.scenes) ? classJson.scenes.length : 0,
          sizeBytes: 0,
          classroomData: classJson || { id: cId },
          downloadedAt: Date.now(),
          mediaFiles: mediaUrls,
          isComplete: true,
        });

        taskRecord.progress = 100;
        taskRecord.status = 'completed';
        taskRecord.completedAt = Date.now();
        setActiveTask(null);
        setTasks((prev) => [taskRecord, ...prev.filter((t) => t.taskId !== taskId)]);
      } catch (err: any) {
        taskRecord.status = 'error';
        taskRecord.errorMessage = err?.message || 'Download failed';
        setActiveTask(null);
        setTasks((prev) => [taskRecord, ...prev.filter((t) => t.taskId !== taskId)]);
      } finally {
        setIsDownloading(false);
        await refreshStats();
      }
    },
    [refreshStats]
  );

  const downloadLessonWithOptions = useCallback(
    async (
      target: LessonDownloadTarget,
      options?: Partial<DownloadOptions>,
      onPageProgress?: (current: number, total: number) => void
    ) => {
      const includeClassroom = options?.includeClassroom !== false;
      const includePages = options?.includePages !== false;

      if (includeClassroom) {
        await downloadLesson(target);
      }

      if (includePages && options?.pageRange) {
        await downloadLessonPages(
          target.subject,
          target.unit,
          target.lesson,
          options.pageRange.start,
          options.pageRange.end,
          onPageProgress
        );
      }
    },
    [downloadLesson, downloadLessonPages]
  );

  const downloadUnit = useCallback(
    async (subject: string, unit: string, lessons: LessonDownloadTarget[]) => {
      for (const item of lessons) {
        await downloadLesson(item);
      }
    },
    [downloadLesson]
  );

  const cancelTask = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.taskId === taskId ? { ...t, status: 'paused' as const } : t))
    );
    if (activeTask?.taskId === taskId) {
      setActiveTask(null);
      setIsDownloading(false);
    }
  }, [activeTask]);

  return {
    tasks,
    isDownloading,
    activeTask,
    storageStats,
    downloadLesson,
    downloadLessonWithOptions,
    downloadLessonPages,
    downloadUnit,
    cancelTask,
    deleteLesson,
    deletePagesOnly,
    deleteUnit,
    checkIsDownloaded,
    checkPagesStatus,
    enablePersistentStorage,
    refreshStats,
  };
}
