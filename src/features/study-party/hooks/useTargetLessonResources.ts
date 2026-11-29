import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  fetchCourseStructure,
  fetchLessonData,
  type CourseStructureData,
  type LessonActivityData,
  type UnitStructureSummary
} from '../../../services/courseApi';
import { loadCsvCache, getCsvCacheSync } from '../../../data/courses-cache';
import type { CourseData } from '../../../components/CourseCard';
import { useAppContext } from '../../../context/AppContext';
import { cleanLessonCode, cleanUnitCode, generateHtmlUrl } from '../../../lib/utils';
import type { LessonResourceKind } from '../types';

export interface LessonResourcesSummary {
  availableKinds: LessonResourceKind[];
  counts: {
    videos: number;
    flashcards: number;
    simulations: number;
    practices: number;
    pages: number;
  };
  hasAny: boolean;
}

export function summarizeLessonResources(data: LessonActivityData | null | undefined): LessonResourcesSummary {
  if (!data) {
    return {
      availableKinds: [],
      counts: { videos: 0, flashcards: 0, simulations: 0, practices: 0, pages: 0 },
      hasAny: false
    };
  }

  const kinds: LessonResourceKind[] = [];
  const hasPrinted = Boolean((data.subject_code || data.course_slug) && (data.start_page || data.end_page));
  const pagesCount =
    hasPrinted && data.start_page && data.end_page && data.end_page >= data.start_page
      ? data.end_page - data.start_page + 1
      : hasPrinted
        ? 1
        : 0;
  if (hasPrinted) kinds.push('printed');

  // Strict verified-only HTML check per lms_activity_renderers convention
  const hasVerifiedHtml = Boolean(
    (data.lesson_html || data.html_file_enabled === true || String(data.html_file_enabled) === 'true' || Number(data.html_file_enabled) === 1) &&
    generateHtmlUrl(data)
  );
  if (hasVerifiedHtml) kinds.push('html_view');

  const videosCount =
    (Array.isArray(data.youtube_resources) ? data.youtube_resources.length : 0) +
    (data.generated_video ? 1 : 0);
  if (videosCount > 0) kinds.push('videos');

  const flashcardsCount = Array.isArray(data.flashcards) ? data.flashcards.length : 0;
  if (flashcardsCount > 0) kinds.push('flashcards');

  const simList = Array.isArray(data.simulations)
    ? data.simulations
    : data.simulation
      ? (Array.isArray(data.simulation) ? data.simulation : [data.simulation])
      : [];
  const simulationsCount = simList.length;
  if (simulationsCount > 0) kinds.push('simulations');

  const practicesCount =
    (Array.isArray(data.questions) ? data.questions.length : 0) +
    (Array.isArray(data.test?.questions) ? data.test.questions.length : 0) +
    (Array.isArray(data.practices) ? data.practices.length : 0) +
    (Array.isArray(data.challenges) ? data.challenges.length : 0);
  if (practicesCount > 0) kinds.push('practices');

  if (kinds.length > 0) {
    kinds.push('all_activities');
  }

  return {
    availableKinds: kinds,
    counts: {
      videos: videosCount,
      flashcards: flashcardsCount,
      simulations: simulationsCount,
      practices: practicesCount,
      pages: pagesCount
    },
    hasAny: kinds.length > 0
  };
}

export interface DeepLinkLessonTarget {
  courseSlug?: string | null;
  unitCode?: string | null;
  lessonCode?: string | null;
  resourceKind?: LessonResourceKind | null;
}

interface UseTargetLessonResourcesOptions {
  courseData?: CourseStructureData;
  initialUnitIdx?: number;
  initialLessonIdx?: number;
  initialLessonData?: LessonActivityData | null;
  deepLinkTarget?: DeepLinkLessonTarget | null;
}

export function useTargetLessonResources({
  courseData: initialCourseData,
  initialUnitIdx = 0,
  initialLessonIdx = 0,
  initialLessonData = null,
  deepLinkTarget
}: UseTargetLessonResourcesOptions) {
  const { activeAcademicYear } = useAppContext();

  const [courseCatalog, setCourseCatalog] = useState<CourseData[]>(() => getCsvCacheSync());
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(
    () =>
      initialCourseData?.slug ||
      initialCourseData?.subject_code ||
      deepLinkTarget?.courseSlug ||
      ''
  );
  const [activeCourseData, setActiveCourseData] = useState<CourseStructureData | null>(
    initialCourseData || null
  );
  const [selectedUnitIdx, setSelectedUnitIdx] = useState<number>(initialUnitIdx);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState<number>(initialLessonIdx);
  const [lessonData, setLessonData] = useState<LessonActivityData | null>(initialLessonData);
  const [loadingCourse, setLoadingCourse] = useState(false);
  const [loadingLesson, setLoadingLesson] = useState(false);

  const courseSeqRef = useRef(0);
  const lessonSeqRef = useRef(0);

  // Sync caller-provided course & initial unit/lesson when props change
  useEffect(() => {
    if (!initialCourseData) return;
    setActiveCourseData(initialCourseData);
    setSelectedCourseSlug(initialCourseData.slug || initialCourseData.subject_code || '');
  }, [initialCourseData]);

  useEffect(() => {
    setSelectedUnitIdx(initialUnitIdx);
    setSelectedLessonIdx(initialLessonIdx);
  }, [initialUnitIdx, initialLessonIdx]);

  useEffect(() => {
    if (initialLessonData) {
      setLessonData(initialLessonData);
    }
  }, [initialLessonData]);

  // Apply deep-link course/unit/lesson when provided via ?course=&unit=&lesson=
  useEffect(() => {
    if (!deepLinkTarget?.courseSlug) return;
    setSelectedCourseSlug(deepLinkTarget.courseSlug);
  }, [deepLinkTarget?.courseSlug]);

  // Load lightweight course catalog when opened standalone without pre-loaded courseData
  useEffect(() => {
    if (initialCourseData) return;
    let mounted = true;
    loadCsvCache()
      .then(list => {
        if (mounted && Array.isArray(list)) {
          setCourseCatalog(list);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [initialCourseData]);

  // Load course structure whenever selectedCourseSlug changes in standalone mode
  useEffect(() => {
    if (initialCourseData && (initialCourseData.slug === selectedCourseSlug || initialCourseData.subject_code === selectedCourseSlug)) {
      return;
    }
    if (!selectedCourseSlug) return;

    const seq = ++courseSeqRef.current;
    setLoadingCourse(true);
    fetchCourseStructure(selectedCourseSlug, activeAcademicYear)
      .then(data => {
        if (courseSeqRef.current !== seq) return;
        setActiveCourseData(data);
        setSelectedUnitIdx(0);
        setSelectedLessonIdx(0);
      })
      .catch(() => {
        if (courseSeqRef.current === seq) setActiveCourseData(null);
      })
      .finally(() => {
        if (courseSeqRef.current === seq) setLoadingCourse(false);
      });
  }, [selectedCourseSlug, activeAcademicYear, initialCourseData]);

  const units: UnitStructureSummary[] = useMemo(() => {
    if (!activeCourseData) return [];
    if (Array.isArray(activeCourseData.units) && activeCourseData.units.length > 0) {
      return activeCourseData.units;
    }
    if (Array.isArray(activeCourseData.raw_subcourses) && activeCourseData.raw_subcourses.length > 0) {
      return activeCourseData.raw_subcourses[0]?.units || [];
    }
    return [];
  }, [activeCourseData]);

  // Reconcile deep-link unitCode / lessonCode once units load
  useEffect(() => {
    if (!units.length || (!deepLinkTarget?.unitCode && !deepLinkTarget?.lessonCode)) return;
    const targetU = deepLinkTarget.unitCode ? cleanUnitCode(deepLinkTarget.unitCode) : '';
    const targetL = deepLinkTarget.lessonCode ? cleanLessonCode(deepLinkTarget.lessonCode) : '';

    const foundU = targetU
      ? units.findIndex((u, idx) => cleanUnitCode(u.unit_code || `u${idx + 1}`) === targetU)
      : 0;
    const uIdx = foundU >= 0 ? foundU : 0;
    const uLessons = units[uIdx]?.lessons || [];
    const foundL = targetL
      ? uLessons.findIndex((l, idx) => cleanLessonCode(l.lesson_code || `l${idx + 1}`) === targetL)
      : 0;
    setSelectedUnitIdx(uIdx);
    setSelectedLessonIdx(foundL >= 0 ? foundL : 0);
  }, [units, deepLinkTarget?.unitCode, deepLinkTarget?.lessonCode]);

  const currentUnit = units[selectedUnitIdx] || null;
  const currentLesson = currentUnit?.lessons?.[selectedLessonIdx] || null;

  // Fetch LessonActivityData whenever the target lesson changes
  useEffect(() => {
    if (!currentLesson) {
      setLessonData(null);
      return;
    }

    const cleanL = cleanLessonCode(currentLesson.lesson_code || `l${selectedLessonIdx + 1}`);
    const cleanU = cleanUnitCode(currentUnit?.unit_code || `u${selectedUnitIdx + 1}`);

    // Reuse initialLessonData if it matches the selected lesson cleanly
    if (
      initialLessonData &&
      (initialLessonData.id === currentLesson.id ||
        cleanLessonCode(initialLessonData.lesson_code) === cleanL) &&
      cleanUnitCode(initialLessonData.unit_code) === cleanU
    ) {
      setLessonData(initialLessonData);
      return;
    }

    const seq = ++lessonSeqRef.current;
    setLoadingLesson(true);
    const context = {
      subject_code: activeCourseData?.subject_code || selectedCourseSlug || activeCourseData?.slug,
      subject_name: activeCourseData?.subject || activeCourseData?.title,
      unit_code: cleanU,
      unit_name: currentUnit?.unit_name,
      course_slug: activeCourseData?.slug || selectedCourseSlug,
      htmlfolder: activeCourseData?.metadata?.htmlfolder || activeCourseData?.subject_code || selectedCourseSlug || ''
    };

    fetchLessonData(currentLesson.id, context, activeAcademicYear)
      .then(fetched => {
        if (lessonSeqRef.current !== seq) return;
        setLessonData(fetched);
      })
      .catch(() => {
        if (lessonSeqRef.current !== seq) return;
        setLessonData({
          id: currentLesson.id,
          lesson_code: cleanL,
          lesson_name: currentLesson.lesson_name,
          start_page: currentLesson.start_page,
          end_page: currentLesson.end_page,
          ...context
        });
      })
      .finally(() => {
        if (lessonSeqRef.current === seq) setLoadingLesson(false);
      });
  }, [
    currentLesson?.id,
    currentLesson?.lesson_code,
    currentLesson?.lesson_name,
    currentLesson?.start_page,
    currentLesson?.end_page,
    currentUnit?.unit_code,
    currentUnit?.unit_name,
    selectedUnitIdx,
    selectedLessonIdx,
    activeCourseData,
    selectedCourseSlug,
    activeAcademicYear,
    initialLessonData
  ]);

  const selectTargetLesson = useCallback((uIdx: number, lIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setSelectedLessonIdx(lIdx);
  }, []);

  const selectTargetByCodes = useCallback(
    (unitCode?: string, lessonCode?: string, courseSlug?: string) => {
      if (courseSlug && courseSlug !== selectedCourseSlug) {
        setSelectedCourseSlug(courseSlug);
        return;
      }
      if (!units.length) return;
      const targetU = unitCode ? cleanUnitCode(unitCode) : '';
      const targetL = lessonCode ? cleanLessonCode(lessonCode) : '';
      const uIdx = targetU
        ? Math.max(0, units.findIndex((u, i) => cleanUnitCode(u.unit_code || `u${i + 1}`) === targetU))
        : 0;
      const lessons = units[uIdx]?.lessons || [];
      const lIdx = targetL
        ? Math.max(0, lessons.findIndex((l, i) => cleanLessonCode(l.lesson_code || `l${i + 1}`) === targetL))
        : 0;
      setSelectedUnitIdx(uIdx);
      setSelectedLessonIdx(lIdx);
    },
    [selectedCourseSlug, units]
  );

  const resourceSummary = useMemo(() => summarizeLessonResources(lessonData), [lessonData]);

  return {
    courseCatalog,
    selectedCourseSlug,
    setSelectedCourseSlug,
    activeCourseData,
    units,
    selectedUnitIdx,
    selectedLessonIdx,
    currentUnit,
    currentLesson,
    lessonData,
    loadingCourse,
    loadingLesson,
    resourceSummary,
    selectTargetLesson,
    selectTargetByCodes
  };
}
