import { useState, useEffect, useCallback, useRef } from 'react';
import {
  openCourseViewerDB,
  getCvLocalLesson,
  deleteCvLocalLesson,
  buildCvLessonKey,
  deleteCvPagesRange,
  checkCvPagesRangeCached,
  storeCvPageImageBlob,
  saveCvDownloadTask,
  listCvDownloadTasks,
  type LocalLessonRecord,
  type DownloadTaskRecord,
} from '../lib/courseviewerStorage';
import {
  generatePageImageCandidates,
  cleanUnitCode,
  cleanLessonCode,
  toApiUrl,
} from '../lib/utils';
import {
  downloadAndCacheClassroomAssets,
  downloadClassroomPackage,
  fetchBinaryWithPriority,
  purgeUnitMediaForLessons,
} from '../services/unitOfflineManager';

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
    let mounted = true;
    listCvDownloadTasks()
      .then((persisted) => {
        if (!mounted || !persisted.length) return;
        const cleaned = persisted
          .map((t) => {
            if (t.status === 'downloading') {
              const interrupted: DownloadTaskRecord = {
                ...t,
                status: 'paused',
                errorMessage: t.errorMessage || 'توقف التحميل قبل الاكتمال',
              };
              void saveCvDownloadTask(interrupted);
              return interrupted;
            }
            return t;
          })
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setTasks(cleaned);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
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
      await purgeUnitMediaForLessons(subject, unit);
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
        const candidates = generatePageImageCandidates(s, u, l, p, startPage, 900);
        try {
          const fetched = await fetchBinaryWithPriority(candidates, 'image/webp');
          if (fetched) {
            await storeCvPageImageBlob(s, u, l, p, fetched.blob);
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
      void saveCvDownloadTask(taskRecord);

      try {
        const s = target.subject.trim().toLowerCase();
        const u = cleanUnitCode(target.unit);
        const l = cleanLessonCode(target.lesson);
        const cId = target.classroomId.trim();

        taskRecord.progress = 15;
        setActiveTask({ ...taskRecord });
        void saveCvDownloadTask({ ...taskRecord });

        const pkg = await downloadClassroomPackage({
          subject: s,
          unit: u,
          lesson: l,
          classroomId: cId,
          lessonData: {
            subject_code: s,
            unit_code: u,
            lesson_code: l,
            classroom_id: cId,
          },
          onProgress: (completed, total) => {
            const pct = 15 + Math.round((Math.min(1, completed / Math.max(1, total))) * 65);
            if (pct > taskRecord.progress) {
              taskRecord.progress = pct;
              setActiveTask({ ...taskRecord });
              setTasks((prev) => [ { ...taskRecord }, ...prev.filter((t) => t.taskId !== taskId) ]);
            }
          },
        });

        // Fallback when jsonUrl points to a non-standard manifest path not discovered in R2 inventory
        let finalManifest = pkg.rewrittenManifest;
        let totalBytes = pkg.totalBytes;
        let mediaUrls = pkg.mediaUrls;
        let isComplete = pkg.isComplete;
        let missingAssets = pkg.verification.missingAssets;
        let verification = pkg.verification;

        let effectiveBasePrefix = pkg.basePrefix;

        if (!finalManifest && target.jsonUrl) {
          try {
            const safeJsonUrl = /^https?:\/\//i.test(target.jsonUrl)
              ? target.jsonUrl
              : toApiUrl(target.jsonUrl);
            const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = controller ? setTimeout(() => { try { controller.abort(); } catch {} }, 15000) : null;
            let res: Response;
            try {
              res = await fetch(safeJsonUrl, controller ? { signal: controller.signal } : undefined);
            } finally {
              if (timer) clearTimeout(timer);
            }
            const resCt = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && !resCt.includes('text/html')) {
              const raw = await res.json();
              const rawJson = raw?.data || raw;
              if (rawJson && typeof rawJson === 'object') {
                const prefixMatch = safeJsonUrl.split(/[?#]/)[0].match(/(classrooms\/[^/]+(?:\/[^/]+)+)\/[^/]+\.json$/i);
                const derivedPrefix = prefixMatch?.[1] || effectiveBasePrefix;
                if (derivedPrefix) effectiveBasePrefix = derivedPrefix;
                const cached = await downloadAndCacheClassroomAssets(rawJson, {
                  subject: s,
                  unit: u,
                  lesson: l,
                  classroomId: cId,
                  basePrefix: derivedPrefix,
                });
                finalManifest = cached.rewrittenManifest || rawJson;
                totalBytes = cached.totalBytes;
                mediaUrls = cached.mediaUrls;
                if (cached.verification) {
                  verification = cached.verification;
                  isComplete = Boolean(cached.verification.isComplete);
                  missingAssets = cached.verification.missingAssets || [];
                }
              }
            }
          } catch {}
        }

        if (!finalManifest) {
          throw new Error('تعذر تحميل بيانات الفصل التفاعلي');
        }

        taskRecord.progress = 85;
        setActiveTask({ ...taskRecord });

        const { saveCvLocalLesson } = await import('../lib/courseviewerStorage');
        await saveCvLocalLesson({
          lessonKey: taskId,
          subject: s,
          unit: u,
          lesson: l,
          classroomId: cId,
          basePrefix: effectiveBasePrefix,
          title: taskRecord.title,
          scenesCount: Array.isArray(finalManifest?.scenes) ? finalManifest.scenes.length : 0,
          sizeBytes: totalBytes,
          classroomData: finalManifest,
          downloadedAt: Date.now(),
          mediaFiles: mediaUrls,
          expectedAudioCount: verification.totalAudio,
          verifiedAudioCount: verification.verifiedAudio,
          expectedMediaCount: verification.totalMedia,
          verifiedMediaCount: verification.verifiedMedia,
          missingAssets,
          isComplete,
        });

        taskRecord.totalBytes = totalBytes;
        taskRecord.downloadedBytes = totalBytes;
        taskRecord.progress = isComplete ? 100 : 90;
        taskRecord.status = isComplete ? 'completed' : 'error';
        if (!isComplete) {
          taskRecord.errorMessage = missingAssets.length > 0
            ? `ملفات مفقودة (${missingAssets.length}): ${missingAssets.slice(0, 3).join(', ')}`
            : 'تعذر إكمال تحميل كافة الصوتيات والصور';
        }
        taskRecord.completedAt = Date.now();
        setActiveTask(null);
        setTasks((prev) => [taskRecord, ...prev.filter((t) => t.taskId !== taskId)]);
        void saveCvDownloadTask(taskRecord);
      } catch (err: any) {
        taskRecord.status = 'error';
        taskRecord.errorMessage = err?.message || 'Download failed';
        setActiveTask(null);
        setTasks((prev) => [taskRecord, ...prev.filter((t) => t.taskId !== taskId)]);
        void saveCvDownloadTask(taskRecord);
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
      prev.map((t) => {
        if (t.taskId === taskId) {
          const paused: DownloadTaskRecord = { ...t, status: 'paused' as const };
          void saveCvDownloadTask(paused);
          return paused;
        }
        return t;
      })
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
