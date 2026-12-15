import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { BookOpen, Loader2, Menu, ArrowRight, Share2, Users, Lock, UserPlus, Brain } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { CourseOverview } from '../components/CourseOverview';
import type { LessonActivityData } from '../components/LessonActivityViewer';
import {
  fetchCourseStructure,
  fetchLessonData,
  preloadLessonData,
  type CourseStructureData,
  type UnitStructureSummary,
  type LessonStructureSummary
} from '../services/courseApi';
import { getSyncCachedCourseStructure } from '../lib/courseStorageCache';
import { useFeature, useFeatureAccess, useUiSetting } from '../features';
import {
  studentTrackingAgent,
  useStudentTrackingAgent,
} from '../features/student-tracking';
import { GifLoader } from './GifLoader';

const CourseSidebar = React.lazy(() =>
  import('../components/CourseSidebar').then(m => ({ default: m.CourseSidebar }))
);
const LessonActivityViewer = React.lazy(() =>
  import('../components/LessonActivityViewer').then(m => ({ default: m.LessonActivityViewer }))
);
const DeepTutorDock = React.lazy(() =>
  import('./DeepTutorDock').then(m => ({ default: m.DeepTutorDock }))
);
const OfficialQuizViewer = React.lazy(() =>
  import('../../.agents/plugins/data-migration/ui').then(m => ({ default: m.OfficialQuizViewer }))
);
const CreateLessonShareModal = React.lazy(() =>
  import('./Share/CreateLessonShareModal').then(m => ({ default: m.CreateLessonShareModal }))
);
const StudyParty = React.lazy(() =>
  import('./StudyParty').then(m => ({ default: m.StudyParty }))
);
import { cleanUnitCode, cleanLessonCode } from '../lib/utils';
import { GuestLockModal } from './Subscription/GuestLockModal';
import { GuestBanner } from './GuestBanner';
import { isMobileApp, notifyCourseLessonViewToNative } from '../lib/mobileBridge';
import { useModalBackHandler } from '../lib/modalBackStack';

export const CourseViewerV2: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseSlug } = useParams();
  const { userRole, getLessonMastery, activeAcademicYear, isArchiveView } = useAppContext();

  // Resolve cached structure synchronously on initial render (0ms instant load when cached)
  const initialSyncStructure = useMemo(
    () => (courseSlug ? getSyncCachedCourseStructure(courseSlug, activeAcademicYear) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Course structure data (lightweight skeleton)
  const [courseData, setCourseData] = useState<CourseStructureData | null>(initialSyncStructure);
  const courseDataRef = useRef<CourseStructureData | null>(initialSyncStructure);
  courseDataRef.current = courseData;
  const [loadingStructure, setLoadingStructure] = useState(!initialSyncStructure);
  
  // Selection state
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [showingUnitQuiz, setShowingUnitQuiz] = useState(false);
  const [activeSubcourseSlug, setActiveSubcourseSlug] = useState<string | null>(() => {
    if (!initialSyncStructure || !courseSlug) return null;
    const matchingSub = initialSyncStructure.sub_courses?.find(
      sc => sc.filename === courseSlug || sc.slug === courseSlug || sc.subject_code === courseSlug || sc.id === courseSlug
    );
    return matchingSub
      ? (matchingSub.slug || matchingSub.filename || null)
      : (initialSyncStructure.sub_courses[0]?.slug || initialSyncStructure.sub_courses[0]?.filename || null);
  });

  // On-demand lesson activity data (lazy-loaded per page)
  const [activeLessonData, setActiveLessonData] = useState<LessonActivityData | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);

  // UI states (Desktop defaults to open, Mobile defaults to closed so lesson is immediately visible)
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => 
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const [mobileLessonViewActive, setMobileLessonViewActive] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isStudyPartyOpen, setIsStudyPartyOpen] = useState(false);
  const { isEnabled: isStudyPartyEnabled } = useFeature('study-party');
  const { isHidden: isDeepTutorHidden } = useFeatureAccess('deeptutor');
  const deeptutorMobilePlacement = useUiSetting('deeptutorMobilePlacement');

  const { isGuest, activeTenant } = useAuth();
  const isMobileNative = isMobileApp();
  const { startSession: startTrackedSession, endSession: endTrackedSession } = useStudentTrackingAgent();
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string; lessonName?: string; unitName?: string } | null>(null);

  const isCurrentLessonLockedForGuest = useMemo(() => {
    if (!isGuest) return false;
    // Guest can only access Unit 0, Lesson 0
    return !(selectedUnitIdx === 0 && selectedLessonIdx === 0) || showingUnitQuiz;
  }, [isGuest, selectedUnitIdx, selectedLessonIdx, showingUnitQuiz]);

  // Parse remaining URL path for deep-linked unit/lesson codes
  // URL: /courses-v2/:courseSlug/:unitCode?/:lessonCode?
  const urlPathParts = useMemo(() => {
    const regex = new RegExp(`^/courses(?:-v2)?/${courseSlug}`, 'i');
    const rest = location.pathname.replace(regex, '').replace(/^\/+|\/+$/g, '');
    return rest ? rest.split('/') : [];
  }, [location.pathname, courseSlug]);
  const isLessonViewActive = mobileLessonViewActive || urlPathParts.length >= 2;

  // Course settings from localStorage (buckets for printed pages, HTML, classrooms)
  const customBuckets = useMemo(() => {
    if (!courseSlug) return {};
    try {
      const saved = localStorage.getItem(`course_settings_${courseSlug}`);
      return saved ? (JSON.parse(saved)?.buckets || {}) : {};
    } catch { return {}; }
  }, [courseSlug]);

  // 1. Load lightweight course structure on mount or courseSlug change
  useEffect(() => {
    if (!courseSlug) return;

    // Fast switch if current courseData already contains this subcourse/slug
    if (courseDataRef.current) {
      const matchingSub = courseDataRef.current.sub_courses?.find(sc => 
        sc.filename === courseSlug || sc.slug === courseSlug || sc.subject_code === courseSlug || sc.id === courseSlug
      );
      if (matchingSub) {
        const selectedSlug = matchingSub.slug || matchingSub.filename || matchingSub.id || courseSlug;
        setActiveSubcourseSlug(selectedSlug);
        setSelectedUnitIdx(0);
        setSelectedLessonIdx(0);
        setLoadingStructure(false);
        return;
      }
    }

    const applyLoadedStructure = (data: CourseStructureData) => {
      setCourseData(data);
      const matchingSub = data.sub_courses?.find(sc =>
        sc.filename === courseSlug || sc.slug === courseSlug || sc.subject_code === courseSlug || sc.id === courseSlug
      );
      setActiveSubcourseSlug(matchingSub ? (matchingSub.slug || matchingSub.filename || null) : (data.sub_courses[0]?.slug || data.sub_courses[0]?.filename || null));
      setSelectedUnitIdx(0);
      setSelectedLessonIdx(0);
      setLoadingStructure(false);
    };

    const syncHit = getSyncCachedCourseStructure(courseSlug, activeAcademicYear);
    if (syncHit) {
      applyLoadedStructure(syncHit);
      return;
    }

    setLoadingStructure(true);
    
    fetchCourseStructure(courseSlug, activeAcademicYear)
      .then(applyLoadedStructure)
      .catch(err => {
        console.error("Failed to load course structure:", err);
        setCourseData(null);
        setLoadingStructure(false);
      });
  }, [courseSlug, activeAcademicYear]);

  // 2. Select active subcourse and its units (or master course)
  const currentSub = useMemo(() => {
    if (!courseData || !activeSubcourseSlug) return null;
    return courseData.raw_subcourses?.find(
      sc => (sc.slug || sc.id || sc.filename) === activeSubcourseSlug
    ) || null;
  }, [courseData, activeSubcourseSlug]);

  const units: UnitStructureSummary[] = useMemo(() => {
    if (!courseData) return [];
    if (currentSub && currentSub.units && currentSub.units.length > 0) return currentSub.units;
    return courseData.units || [];
  }, [courseData, currentSub]);

  const currentUnit = units[selectedUnitIdx];
  const currentLessonSummary: LessonStructureSummary | null = currentUnit?.lessons?.[selectedLessonIdx] || null;

  // Derive StudyParty subject ('chemistry' | 'physics' | 'math') and pre-filled title
  const studyPartySubject = useMemo((): 'chemistry' | 'physics' | 'math' => {
    const slug = (courseSlug || '').toLowerCase();
    if (slug.includes('chm') || slug.includes('chem')) return 'chemistry';
    if (slug.includes('phy')) return 'physics';
    if (slug.includes('math')) return 'math';
    return 'physics';
  }, [courseSlug]);

  const studyPartyTitle = useMemo(() => {
    const lessonTitle = currentLessonSummary?.lesson_name;
    const courseTitle = courseData?.title || 'مقرر دراسي';
    return lessonTitle ? `${courseTitle} - ${lessonTitle}` : courseTitle;
  }, [currentLessonSummary, courseData]);

  // 3. Sync URL path → unit/lesson selection (deep linking + route canonicalization to u{N} and l{M})
  useEffect(() => {
    if (units.length === 0) return;
    const [urlUnitCode, urlLessonCode] = urlPathParts;
    if (!urlUnitCode) return;
    const targetUnit = urlUnitCode.toLowerCase().trim();
    const normalizedTargetUnit = cleanUnitCode(targetUnit);
    
    // Find matching unit (matching canonical 'u1', raw 'c1', 'unit_1', index, etc.)
    const uIdx = units.findIndex((u, idx) => {
      const c = (u.unit_code || '').toLowerCase();
      const id = String(u.id || '').toLowerCase();
      const cleanU = cleanUnitCode(c || id);
      return (
        cleanU === normalizedTargetUnit ||
        c === targetUnit ||
        c.endsWith(`_${targetUnit}`) ||
        c.endsWith(targetUnit) ||
        id === targetUnit ||
        normalizedTargetUnit === `u${idx + 1}`
      );
    });

    const activeUIdx = uIdx !== -1 ? uIdx : 0;
    setSelectedUnitIdx(activeUIdx);

    let activeLIdx = 0;
    if (urlLessonCode) {
      if (urlLessonCode.toLowerCase() === 'quiz') {
        setShowingUnitQuiz(true);
      } else {
        const targetLesson = urlLessonCode.toLowerCase().trim();
        const normalizedTargetLesson = cleanLessonCode(targetLesson);

        const lIdx = units[activeUIdx]?.lessons?.findIndex((l, lIdx) => {
          const c = (l.lesson_code || '').toLowerCase();
          const id = String(l.id || '').toLowerCase();
          const cleanL = cleanLessonCode(c || id);
          return (
            cleanL === normalizedTargetLesson ||
            c === targetLesson ||
            c.endsWith(`_${targetLesson}`) ||
            c.endsWith(targetLesson) ||
            id === targetLesson ||
            normalizedTargetLesson === `l${lIdx + 1}`
          );
        }) ?? -1;

        if (lIdx !== -1) {
          activeLIdx = lIdx;
          setSelectedLessonIdx(lIdx);
          setShowingUnitQuiz(false);
        }
      }
    } else {
      setShowingUnitQuiz(false);
    }

    // Skip pushing /{course}/{unit}/{lesson} into URL bar on mobile so internal structure paths are never exposed
    if (!isMobileNative) {
      const canonicalUnit = cleanUnitCode(units[activeUIdx]?.unit_code || `u${activeUIdx + 1}`);
      const isQuiz = urlLessonCode?.toLowerCase() === 'quiz';
      const canonicalLesson = isQuiz ? 'quiz' : cleanLessonCode(units[activeUIdx]?.lessons?.[activeLIdx]?.lesson_code || `l${activeLIdx + 1}`);

      if (urlUnitCode !== canonicalUnit || (urlLessonCode && !isQuiz && urlLessonCode !== canonicalLesson)) {
        const activeSlug = activeSubcourseSlug || courseSlug;
        const canonicalPath = `/courses-v2/${activeSlug}/${canonicalUnit}/${canonicalLesson}`;
        if (location.pathname !== canonicalPath) {
          navigate(canonicalPath, { replace: true });
        }
      }
    }
  }, [units, urlPathParts, courseSlug, navigate, location.pathname, isMobileNative]);

  // 4. Fetch full lesson data ONLY when viewing an actual lesson route (avoid wasted fetches on CourseOverview)
  useEffect(() => {
    if (!isLessonViewActive || !currentLessonSummary?.id) {
      setActiveLessonData(null);
      setLoadingLesson(false);
      return;
    }

    let isMounted = true;
    setLoadingLesson(true);

    const context = {
      subject_code: currentSub?.subject_code || activeSubcourseSlug || courseData?.subject_code,
      subject_name: currentSub?.title || currentSub?.subject || courseData?.subject || courseData?.title,
      unit_code: currentUnit?.unit_code,
      unit_name: currentUnit?.unit_name,
      course_slug: currentSub?.slug || activeSubcourseSlug || courseData?.slug || courseSlug,
      htmlfolder: currentSub?.metadata?.htmlfolder || courseData?.metadata?.htmlfolder || currentSub?.subject_code || activeSubcourseSlug || courseData?.subject_code || '',
    };

    fetchLessonData(currentLessonSummary.id, context, activeAcademicYear)
      .then(lessonData => {
        if (isMounted) {
          setActiveLessonData(lessonData);
          setLoadingLesson(false);

          // Preload next lesson in background for instantaneous next-page clicks
          const nextLesson = currentUnit?.lessons?.[selectedLessonIdx + 1];
          if (nextLesson?.id) {
            preloadLessonData(nextLesson.id, context, activeAcademicYear);
          }
        }
      })
      .catch(err => {
        console.error("Failed to load lesson data:", err);
        if (isMounted) {
          // Fallback to summary so UI remains responsive
          setActiveLessonData({
            lesson_name: currentLessonSummary.lesson_name,
            lesson_code: currentLessonSummary.lesson_code,
            start_page: currentLessonSummary.start_page,
            end_page: currentLessonSummary.end_page,
            ...context
          });
          setLoadingLesson(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isLessonViewActive, currentLessonSummary?.id, currentUnit?.unit_code, courseData?.subject_code, courseData?.slug, courseData?.raw_subcourses, activeSubcourseSlug, courseSlug, selectedLessonIdx, currentUnit, activeAcademicYear]);

  // Keep mobile URL clean (no /{slug}/u1/l4 segments); keep web deep-links synchronized
  const handleSelectLesson = useCallback((uIdx: number, lIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setSelectedLessonIdx(lIdx);
    setShowingUnitQuiz(false);
    setMobileLessonViewActive(true);
    const activeSlug = activeSubcourseSlug || courseSlug || '';
    const unitCode = units[uIdx]?.unit_code || `u${uIdx + 1}`;
    const lessonCode = units[uIdx]?.lessons?.[lIdx]?.lesson_code || `l${lIdx + 1}`;
    const cleanU = cleanUnitCode(unitCode);
    const cleanL = cleanLessonCode(lessonCode);

    if (!isGuest) {
      void studentTrackingAgent.recordXApiActivity({
        verb: 'interacted',
        activityId: `${activeSlug}/${cleanU}/${cleanL}/lesson_select`,
        activityType: 'lesson',
        courseSlug: activeSlug,
        unitCode: cleanU,
        lessonCode: cleanL,
        connectivityMode: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online',
        metadata: { action: 'lesson_navigate', unit_index: uIdx, lesson_index: lIdx },
      });
    }

    if (!isMobileNative) {
      navigate(`/courses-v2/${activeSlug}/${cleanU}/${cleanL}`, { replace: true });
    }
  }, [navigate, courseSlug, activeSubcourseSlug, units, isMobileNative, isGuest]);

  const handleSelectUnitQuiz = useCallback((uIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setShowingUnitQuiz(true);
    setMobileLessonViewActive(true);
    const activeSlug = activeSubcourseSlug || courseSlug || '';
    const cleanU = cleanUnitCode(units[uIdx]?.unit_code || `u${uIdx + 1}`);

    if (!isGuest) {
      void studentTrackingAgent.recordXApiActivity({
        verb: 'experienced',
        activityId: `${activeSlug}/${cleanU}/unit_quiz`,
        activityType: 'quiz',
        courseSlug: activeSlug,
        unitCode: cleanU,
        connectivityMode: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online',
        metadata: { action: 'unit_quiz_opened', unit_name: units[uIdx]?.unit_name },
      });
    }

    if (!isMobileNative) {
      navigate(`/courses-v2/${activeSlug}/${cleanU}/quiz`, { replace: true });
    }
  }, [navigate, courseSlug, activeSubcourseSlug, units, isMobileNative, isGuest]);

  const handleNavigateHome = useCallback(() => navigate('/courses-v2'), [navigate]);

  const handleBackToOverview = useCallback(() => {
    setMobileLessonViewActive(false);
    const activeSlug = activeSubcourseSlug || courseSlug;
    navigate(`/courses-v2/${activeSlug}`);
  }, [navigate, courseSlug, activeSubcourseSlug]);

  const isMobileDrawerSidebar =
    isSidebarOpen && (isMobileNative || (typeof window !== 'undefined' && window.innerWidth < 1024));

  useEffect(() => {
    notifyCourseLessonViewToNative(Boolean(isLessonViewActive));
    return () => {
      notifyCourseLessonViewToNative(false);
    };
  }, [isLessonViewActive]);

  useModalBackHandler(
    mobileLessonViewActive || (isMobileNative && isLessonViewActive),
    handleBackToOverview,
    'course-lesson-view',
    { closeOnEscape: false }
  );
  useModalBackHandler(isMobileDrawerSidebar, () => setIsSidebarOpen(false), 'course-sidebar');
  useModalBackHandler(isShareModalOpen, () => setIsShareModalOpen(false), 'course-share-modal');
  useModalBackHandler(isStudyPartyOpen, () => setIsStudyPartyOpen(false), 'course-study-party');
  useModalBackHandler(Boolean(guestLockModal?.isOpen), () => setGuestLockModal(null), 'course-guest-lock');

  const handleSwitchSubcourse = useCallback((slug: string) => {
    setActiveSubcourseSlug(slug);
    setSelectedUnitIdx(0);
    setSelectedLessonIdx(0);
    setShowingUnitQuiz(false);
    setMobileLessonViewActive(false);
    navigate(`/courses-v2/${slug}`);
  }, [navigate]);

  const lessonMastery = currentLessonSummary?.lesson_code 
    ? getLessonMastery(currentLessonSummary.lesson_code) 
    : 0;

  useEffect(() => {
    if (isGuest || !currentLessonSummary?.lesson_code) return;
    if (!isLessonViewActive) return;

    const cSlug = currentSub?.slug || activeSubcourseSlug || courseData?.slug || courseSlug;
    const uCode = cleanUnitCode(currentUnit?.unit_code);
    const lCode = cleanLessonCode(currentLessonSummary.lesson_code);

    void startTrackedSession({
      courseSlug: cSlug,
      unitCode: uCode,
      lessonCode: lCode,
      lessonId: currentLessonSummary.id,
      lessonTitle: currentLessonSummary.lesson_name,
      subjectName: currentSub?.title || courseData?.subject || courseData?.title,
      activityType: showingUnitQuiz ? 'quiz' : 'lesson',
      tenantId: activeTenant?.id ?? null,
    });

    return () => {
      void endTrackedSession({ completed: false });
    };
  }, [
    isGuest,
    isLessonViewActive,
    currentLessonSummary?.id,
    currentLessonSummary?.lesson_code,
    currentLessonSummary?.lesson_name,
    currentUnit?.unit_code,
    activeSubcourseSlug,
    courseSlug,
    showingUnitQuiz,
    activeTenant?.id,
    startTrackedSession,
    endTrackedSession,
  ]);

  // Stable memoized data object for LessonActivityViewer and DeepTutorDock (must be before any return to follow Rules of Hooks)
  const viewerLessonData = useMemo(() => {
    if (!activeLessonData && !currentLessonSummary) return null;
    return {
      ...(activeLessonData || {}),
      id: currentLessonSummary?.id || activeLessonData?.id,
      subject_code: activeLessonData?.subject_code || currentSub?.subject_code || activeSubcourseSlug || courseData?.subject_code,
      subject_name: activeLessonData?.subject_name || currentSub?.title || currentSub?.subject || courseData?.subject || courseData?.title,
      course_slug: activeLessonData?.course_slug || currentSub?.slug || activeSubcourseSlug || courseData?.slug || courseSlug,
      htmlfolder: activeLessonData?.htmlfolder || currentSub?.metadata?.htmlfolder || courseData?.metadata?.htmlfolder || currentSub?.subject_code || activeSubcourseSlug || courseData?.subject_code || '',
      unit_code: cleanUnitCode(currentUnit?.unit_code || activeLessonData?.unit_code),
      unit_name: currentUnit?.unit_name || activeLessonData?.unit_name,
      lesson_code: cleanLessonCode(currentLessonSummary?.lesson_code || activeLessonData?.lesson_code),
      lesson_name: currentLessonSummary?.lesson_name || activeLessonData?.lesson_name,
      start_page: activeLessonData?.start_page || currentLessonSummary?.start_page || 1,
      end_page: activeLessonData?.end_page || currentLessonSummary?.end_page || 5,
    };
  }, [
    activeLessonData,
    currentLessonSummary,
    currentSub,
    activeSubcourseSlug,
    courseData,
    courseSlug,
    currentUnit
  ]);

  if (loadingStructure) {
    return (
      <GifLoader
        variant="fullscreen"
        size="lg"
        dark
        label="جاري تحميل هيكل المنهج..."
        className="bg-[#030712]"
      />
    );
  }

  if (!courseData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#030712] text-slate-100" dir="rtl">
        <div className="text-center glass-surface p-8 rounded-3xl max-w-md bg-slate-900/50 border border-white/10">
          <BookOpen className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-white mb-2">لا يمكن تحميل المنهج</h2>
          <button onClick={handleNavigateHome} className="min-h-[44px] mt-4 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-bold active:scale-95 transition-transform">
            العودة للقائمة
          </button>
        </div>
      </div>
    );
  }

  // If no specific lesson is selected in the URL, render the Course Overview (Syllabus, Offline, Stats, Settings)
  if (!isLessonViewActive) {
    return (
      <CourseOverview
        courseData={courseData}
        activeSubcourseSlug={activeSubcourseSlug}
        onSwitchSubcourse={handleSwitchSubcourse}
        units={units}
        onSelectLesson={handleSelectLesson}
        onNavigateHome={handleNavigateHome}
        userRole={userRole || 'student'}
        getLessonMastery={getLessonMastery}
      />
    );
  }

  return (
    <div className="w-full h-full min-h-screen lg:h-screen flex flex-col lg:flex-row relative bg-[#030712] text-slate-100 overflow-hidden m-0 p-0" dir="rtl">

      {/* Archive-year notice — only when browsing a non-active year */}
      {isArchiveView && (
        <div className="absolute top-0 inset-x-0 z-40 flex items-center justify-center gap-2 bg-violet-950/90 border-b border-violet-400/30 px-3 py-1.5 pointer-events-none">
          <span className="text-[10px] sm:text-xs font-bold text-violet-200">
            نسخة أرشيفية — {activeAcademicYear}
          </span>
        </div>
      )}
      
      {/* ═══ Sidebar (drawer on mobile, panel on desktop) ═══ */}
      {isSidebarOpen && (
        <React.Suspense fallback={null}>
          <CourseSidebar
            data={courseData}
            filename={activeSubcourseSlug || courseData.slug}
            units={units}
            selectedUnitIdx={selectedUnitIdx}
            selectedLessonIdx={selectedLessonIdx}
            onSelectLesson={handleSelectLesson}
            onSelectUnitQuiz={handleSelectUnitQuiz}
            onClose={() => setIsSidebarOpen(false)}
            onNavigateHome={handleNavigateHome}
            userRole={userRole || 'student'}
          />
        </React.Suspense>
      )}

      {/* Desktop: always-visible sidebar toggle area */}
      {!isSidebarOpen && (
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="hidden lg:flex w-10 h-full shrink-0 bg-slate-900/40 border-l border-white/5 items-center justify-center hover:bg-slate-800/60 transition-colors z-10"
          title="فتح فهرس الدروس"
        >
          <Menu className="w-4 h-4 text-slate-400" />
        </button>
      )}

      {/* ═══ Main Workspace (Dedicated Lesson Viewer) ═══ */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        
        {/* Guest Banner */}
        {!isMobileNative && <GuestBanner />}

        {/* Focused Lesson Navigation Bar — Decluttered for Mobile-First */}
        <div className="flex shrink-0 px-2.5 sm:px-4 py-2 sm:py-2.5 bg-slate-900 border-b border-white/10 items-center justify-between gap-1.5 sm:gap-2 z-10">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            {/* Back to List of Lessons */}
            <button
              onClick={handleBackToOverview}
              aria-label="العودة إلى قائمة الدروس"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 hover:text-white border border-sky-500/30 flex items-center gap-1.5 font-bold transition-all shadow-sm shrink-0 active:scale-95 cursor-pointer"
              title="العودة إلى قائمة الدروس"
            >
              <ArrowRight className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-bold">قائمة الدروس</span>
            </button>

            {/* Quick in-lesson syllabus toggle */}
            <button
              onClick={() => setIsSidebarOpen(true)}
              aria-label="فتح فهرس الوحدات والدروس"
              className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 flex items-center gap-1 text-slate-300 hover:text-white border border-white/10 transition-colors shrink-0 cursor-pointer active:scale-95"
              title="فهرس الدروس"
            >
              <Menu className="w-4 h-4" />
              <span className="hidden md:inline text-xs font-bold">الفهرس</span>
            </button>

            <div className="hidden sm:block h-4 w-px bg-white/10 mx-0.5 shrink-0" />

            {/* Breadcrumb: Lesson Title (decluttered on mobile) */}
            <div className="min-w-0 pr-1">
              <p className="hidden sm:flex text-[10px] text-slate-400 font-bold items-center gap-1 truncate">
                <span className="text-sky-400 shrink-0">
                  {showingUnitQuiz ? 'اختبار الوحدة' : `الوحدة ${selectedUnitIdx + 1} • الدرس ${selectedLessonIdx + 1}`}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400 truncate">{currentUnit?.unit_name}</span>
              </p>
              <h2 className="text-xs sm:text-sm font-bold text-white truncate max-w-[175px] sm:max-w-md leading-tight">
                {showingUnitQuiz ? 'اختبار الوحدة الشامل' : (currentLessonSummary?.lesson_name || 'الدرس')}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Mobile Header AI Launcher (when dynamic placement === 'header') */}
            {userRole !== 'teacher' && !isDeepTutorHidden && deeptutorMobilePlacement === 'header' && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('lms:open-mobile-deeptutor'))}
                aria-label="فتح المعلم الذكي AI"
                title="فتح المعلم الذكي AI"
                className="lg:hidden flex min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white border border-indigo-400/40 items-center justify-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer"
              >
                <Brain className="w-4 h-4" />
                <span className="hidden xs:inline">AI</span>
              </button>
            )}

            {/* Study Party for this Lesson Button (Desktop & Tablet) */}
            {isStudyPartyEnabled && (
              <button
                onClick={() => {
                  if (isGuest) {
                    setGuestLockModal({
                      isOpen: true,
                      title: 'غرف المذاكرة والتركيز متاحة للطلاب المسجلين',
                      description: 'سجّل حسابك المجاني في ثوانٍ لبدء سهرات مذاكرة تفاعلية مع زملائك بالصوت والفيديو ومراجعة الدروس سوياً.'
                    });
                    return;
                  }
                  if (currentLessonSummary?.lesson_code) {
                    void studentTrackingAgent.recordXApiActivity({
                      verb: 'interacted',
                      activityId: `${currentSub?.slug || activeSubcourseSlug || courseSlug}/${cleanUnitCode(currentUnit?.unit_code)}/${cleanLessonCode(currentLessonSummary.lesson_code)}/study_party`,
                      activityType: 'study_party',
                      courseSlug: currentSub?.slug || activeSubcourseSlug || courseSlug,
                      unitCode: cleanUnitCode(currentUnit?.unit_code),
                      lessonCode: cleanLessonCode(currentLessonSummary.lesson_code),
                    });
                  }
                  setIsStudyPartyOpen(true);
                }}
                aria-label="بدء سهرة مذاكرة تفاعلية"
                className="hidden md:flex min-h-[40px] px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 items-center gap-1.5 text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0 cursor-pointer"
                title="بدء سهرة مذاكرة تفاعلية بالصوت أو الفيديو لهذا الدرس مع الزملاء"
              >
                <Users className="w-4 h-4 text-indigo-400" />
                <span>غرفة مذاكرة</span>
              </button>
            )}

            {/* Share Lesson Button (Desktop only — decluttered on mobile) */}
            <button
              onClick={() => {
                if (!isGuest && currentLessonSummary?.lesson_code) {
                  void studentTrackingAgent.recordXApiActivity({
                    verb: 'interacted',
                    activityId: `${currentSub?.slug || activeSubcourseSlug || courseSlug}/${cleanUnitCode(currentUnit?.unit_code)}/${cleanLessonCode(currentLessonSummary.lesson_code)}/share`,
                    activityType: 'share',
                    courseSlug: currentSub?.slug || activeSubcourseSlug || courseSlug,
                    unitCode: cleanUnitCode(currentUnit?.unit_code),
                    lessonCode: cleanLessonCode(currentLessonSummary.lesson_code),
                  });
                }
                setIsShareModalOpen(true);
              }}
              aria-label="مشاركة الدرس"
              className="hidden md:flex min-h-[40px] px-2.5 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 items-center gap-1.5 text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0 cursor-pointer"
              title="مشاركة ترويجية للدرس برابط مؤقت ومشفر"
            >
              <Share2 className="w-4 h-4 text-purple-400" />
              <span className="hidden md:inline">مشاركة</span>
            </button>

            {/* Mastery indicator */}
            {userRole === 'student' && currentLessonSummary && (
              <div
                className="relative w-8 h-8 flex items-center justify-center shrink-0 mr-0.5"
                title={`نسبة إتقان الدرس: ${lessonMastery}%`}
              >
                <svg className="w-8 h-8 -rotate-90" viewBox="0 0 44 44">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-800" />
                  <circle cx="22" cy="22" r="18" fill="none" stroke="#0ea5e9" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={113} strokeDashoffset={113 * (1 - lessonMastery / 100)} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white">{lessonMastery}%</span>
              </div>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar">
            {isCurrentLessonLockedForGuest ? (
              <div className="flex-1 flex items-center justify-center min-h-[480px] p-6 text-center" dir="rtl">
                <div className="max-w-md w-full bg-slate-900 border border-amber-500/30 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto mb-4 shadow-inner">
                    <Lock className="w-8 h-8" />
                  </div>
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-3">
                    محتوى متاح للطلاب المسجلين
                  </span>
                  <h3 className="text-lg font-black text-white mb-2">
                    {showingUnitQuiz ? 'اختبار الوحدة متاح للطلاب المسجلين' : 'هذا الدرس متاح للطلاب المسجلين'}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed mb-6">
                    في وضع الطالب الزائر، يمكنك تجربة الدرس الأول فقط من كل مقرر مجاناً. سجّل حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المنهج وحفظ تقدمك.
                  </p>
                  <div className="space-y-3">
                    <button
                      onClick={() => {
                        const currentPath = window.location.pathname + window.location.search;
                        navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>إنشاء حساب مجاني للمتابعة 🚀</span>
                    </button>
                    <button
                      onClick={() => handleSelectLesson(0, 0)}
                      className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/5 transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                      <span>العودة إلى الدرس الأول المجاني</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : loadingLesson && !showingUnitQuiz ? (
              <div className="flex-1 flex items-center justify-center h-full min-h-[400px]">
                <GifLoader
                  variant="card"
                  size="lg"
                  dark
                  label="جاري تحميل محتوى وأنشطة الدرس..."
                  sublabel={currentLessonSummary?.lesson_name}
                  className="bg-slate-900 border border-white/10 max-w-sm mx-auto"
                />
              </div>
            ) : showingUnitQuiz ? (
              <div className="p-4 sm:p-8 max-w-4xl mx-auto w-full">
                <React.Suspense fallback={
                  <GifLoader size="md" dark label="جاري تحميل الاختبار الرسمي..." className="p-8" />
                }>
                  <OfficialQuizViewer 
                    targetId={currentUnit?.id || currentUnit?.unit_code || ''} 
                    targetType="unit" 
                    onExit={() => {
                      void studentTrackingAgent.recordXApiActivity({
                        verb: 'completed',
                        activityId: `${currentSub?.slug || activeSubcourseSlug || courseSlug}/${cleanUnitCode(currentUnit?.unit_code)}/unit_quiz`,
                        activityType: 'quiz',
                        courseSlug: currentSub?.slug || activeSubcourseSlug || courseSlug,
                        unitCode: cleanUnitCode(currentUnit?.unit_code),
                        completion: true,
                        metadata: { unit_name: currentUnit?.unit_name },
                      });
                      handleSelectLesson(selectedUnitIdx, 0);
                    }} 
                  />
                </React.Suspense>
              </div>
            ) : viewerLessonData ? (
              <React.Suspense fallback={
                <div className="flex-1 flex items-center justify-center min-h-[360px]">
                  <GifLoader variant="card" size="md" dark label="جاري تحضير الدرس..." />
                </div>
              }>
                <LessonActivityViewer
                  data={viewerLessonData}
                  customBuckets={customBuckets}
                />
              </React.Suspense>
            ) : (
              <div className="flex-1 flex items-center justify-center h-full text-slate-500">
                <div className="text-center">
                  <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                  <p className="text-lg mb-2 text-white">اختر درساً من القائمة الجانبية</p>
                  <p className="text-sm text-slate-600">أو انتظر تحميل بيانات النشاط</p>
                </div>
              </div>
            )}
          </div>
          {/* DeepTutor AI Dock (Feature Manager gated & lazy-loaded) */}
          {userRole !== 'teacher' && !isDeepTutorHidden && (
            <React.Suspense fallback={null}>
              <DeepTutorDock courseData={viewerLessonData ? {
                subject_name: viewerLessonData.subject_name,
                subject_code: viewerLessonData.subject_code,
                unit_name: currentUnit?.unit_name,
                unit_code: currentUnit?.unit_code,
                ...viewerLessonData
              } : undefined} />
            </React.Suspense>
          )}
        </div>
      </div>

      {/* Public Encrypted Share Modal */}
      {isShareModalOpen && (
        <React.Suspense fallback={null}>
          <CreateLessonShareModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            lessonId={currentLessonSummary?.id || currentLessonSummary?.lesson_code || activeLessonData?.id || ''}
            lessonTitle={currentLessonSummary?.lesson_name || activeLessonData?.lesson_name || 'الدرس'}
            unitCode={currentUnit?.unit_code || activeLessonData?.unit_code}
            courseSlug={courseData.slug || courseSlug}
          />
        </React.Suspense>
      )}

      {/* Subject & Lesson Study Party Modal */}
      {isStudyPartyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/90">
          <div className="w-full max-w-7xl max-h-[96vh] overflow-y-auto rounded-[2.5rem] shadow-2xl border border-slate-800 bg-slate-900">
            <React.Suspense fallback={
              <GifLoader size="lg" dark label="جاري فتح ساحة المذاكرة الجماعية..." className="p-12" />
            }>
              <StudyParty
                initialSubject={studyPartySubject}
                initialTitle={studyPartyTitle}
                courseData={courseData}
                initialUnitIdx={selectedUnitIdx}
                initialLessonIdx={selectedLessonIdx}
                initialLessonData={viewerLessonData}
                onClose={() => setIsStudyPartyOpen(false)}
                isModal={true}
              />
            </React.Suspense>
          </div>
        </div>
      )}
      {/* Guest Lock Modal */}
      {guestLockModal && (
        <GuestLockModal
          isOpen={guestLockModal.isOpen}
          onClose={() => setGuestLockModal(null)}
          title={guestLockModal.title}
          description={guestLockModal.description}
          lessonName={guestLockModal.lessonName}
          unitName={guestLockModal.unitName}
          onGoToFirstLesson={() => {
            handleSelectLesson(0, 0);
          }}
        />
      )}
    </div>
  );
};
