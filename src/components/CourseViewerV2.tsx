import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Loader2, Menu, ChevronLeft, ChevronRight, LayoutGrid, Share2, Users, Lock, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { CourseSidebar } from '../components/CourseSidebar';
import { CourseOverview } from '../components/CourseOverview';
import { LessonActivityViewer, type LessonActivityData } from '../components/LessonActivityViewer';
import { 
  fetchCourseStructure, 
  fetchLessonData, 
  preloadLessonData, 
  type CourseStructureData, 
  type UnitStructureSummary, 
  type LessonStructureSummary 
} from '../services/courseApi';
import { DeepTutorDock } from './DeepTutorDock';
import { OfficialQuizViewer } from '../../.agents/plugins/data-migration/ui';
import { CreateLessonShareModal } from './Share/CreateLessonShareModal';
import { StudyParty } from './StudyParty';
import { useFeature } from '../features';
import { cleanUnitCode, cleanLessonCode } from '../lib/utils';
import { GuestLockModal } from './Subscription/GuestLockModal';
import { GuestBanner } from './GuestBanner';

export const CourseViewerV2: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseSlug } = useParams();
  const { userRole, getLessonMastery, activeAcademicYear, isArchiveView } = useAppContext();

  // Course structure data (lightweight skeleton)
  const [courseData, setCourseData] = useState<CourseStructureData | null>(null);
  const courseDataRef = useRef<CourseStructureData | null>(null);
  courseDataRef.current = courseData;
  const [loadingStructure, setLoadingStructure] = useState(true);
  
  // Selection state
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [showingUnitQuiz, setShowingUnitQuiz] = useState(false);
  const [activeSubcourseSlug, setActiveSubcourseSlug] = useState<string | null>(null);

  // On-demand lesson activity data (lazy-loaded per page)
  const [activeLessonData, setActiveLessonData] = useState<LessonActivityData | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);

  // UI states (Desktop defaults to open, Mobile defaults to closed so lesson is immediately visible)
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => 
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isStudyPartyOpen, setIsStudyPartyOpen] = useState(false);
  const { isEnabled: isStudyPartyEnabled } = useFeature('study-party');

  const { isGuest } = useAuth();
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

    setLoadingStructure(true);
    
    fetchCourseStructure(courseSlug, activeAcademicYear)
      .then(data => {
        setCourseData(data);
        const matchingSub = data.sub_courses?.find(sc => 
          sc.filename === courseSlug || sc.slug === courseSlug || sc.subject_code === courseSlug || sc.id === courseSlug
        );
        setActiveSubcourseSlug(matchingSub ? (matchingSub.slug || matchingSub.filename || null) : (data.sub_courses[0]?.slug || data.sub_courses[0]?.filename || null));
        setSelectedUnitIdx(0);
        setSelectedLessonIdx(0);
        setLoadingStructure(false);
      })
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

    // Canonicalize route in address bar: enforce rule that units are ALWAYS u{N} and lessons are ALWAYS l{M}
    // If incoming route had 'c1' or 'c1l4', rewrite URL to canonical 'u1/l4'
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
  }, [units, urlPathParts, courseSlug, navigate, location.pathname]);

  // 4. Fetch full lesson data on-demand whenever current lesson changes
  useEffect(() => {
    if (!currentLessonSummary?.id) {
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
  }, [currentLessonSummary?.id, currentUnit?.unit_code, courseData?.subject_code, courseData?.slug, courseData?.raw_subcourses, activeSubcourseSlug, courseSlug, selectedLessonIdx, currentUnit, activeAcademicYear]);

  // Sync unit/lesson selection → URL path (strictly canonical u{N} and l{M})
  const handleSelectLesson = useCallback((uIdx: number, lIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setSelectedLessonIdx(lIdx);
    setShowingUnitQuiz(false);
    const unitCode = units[uIdx]?.unit_code;
    const lessonCode = units[uIdx]?.lessons?.[lIdx]?.lesson_code;
    const cleanU = cleanUnitCode(unitCode || `u${uIdx + 1}`);
    const cleanL = cleanLessonCode(lessonCode || `l${lIdx + 1}`);
    const activeSlug = activeSubcourseSlug || courseSlug;
    navigate(`/courses-v2/${activeSlug}/${cleanU}/${cleanL}`, { replace: true });
  }, [navigate, courseSlug, activeSubcourseSlug, units]);

  const handleSelectUnitQuiz = useCallback((uIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setShowingUnitQuiz(true);
    const unitCode = units[uIdx]?.unit_code;
    const cleanU = cleanUnitCode(unitCode || `u${uIdx + 1}`);
    const activeSlug = activeSubcourseSlug || courseSlug;
    navigate(`/courses-v2/${activeSlug}/${cleanU}/quiz`, { replace: true });
  }, [navigate, courseSlug, activeSubcourseSlug, units]);

  const handleNavigateHome = useCallback(() => navigate('/courses-v2'), [navigate]);

  const handleBackToOverview = useCallback(() => {
    const activeSlug = activeSubcourseSlug || courseSlug;
    navigate(`/courses-v2/${activeSlug}`);
  }, [navigate, courseSlug, activeSubcourseSlug]);

  const handleSwitchSubcourse = useCallback((slug: string) => {
    setActiveSubcourseSlug(slug);
    setSelectedUnitIdx(0);
    setSelectedLessonIdx(0);
    setShowingUnitQuiz(false);
    navigate(`/courses-v2/${slug}`);
  }, [navigate]);

  const canPrevLesson = useMemo(() => {
    return selectedLessonIdx > 0 || selectedUnitIdx > 0;
  }, [selectedLessonIdx, selectedUnitIdx]);

  const canNextLesson = useMemo(() => {
    const currentLessons = units[selectedUnitIdx]?.lessons || [];
    return selectedLessonIdx < currentLessons.length - 1 || selectedUnitIdx < units.length - 1;
  }, [selectedLessonIdx, selectedUnitIdx, units]);

  const handlePrevLesson = useCallback(() => {
    if (selectedLessonIdx > 0) {
      handleSelectLesson(selectedUnitIdx, selectedLessonIdx - 1);
    } else if (selectedUnitIdx > 0) {
      const prevUIdx = selectedUnitIdx - 1;
      const prevLessons = units[prevUIdx]?.lessons || [];
      if (prevLessons.length > 0) {
        handleSelectLesson(prevUIdx, prevLessons.length - 1);
      }
    }
  }, [selectedLessonIdx, selectedUnitIdx, units, handleSelectLesson]);

  const handleNextLesson = useCallback(() => {
    if (isGuest && selectedUnitIdx === 0 && selectedLessonIdx === 0) {
      setGuestLockModal({
        isOpen: true,
        title: 'الدروس التالية متاحة للطلاب المسجلين',
        description: 'لقد استمتعت بالدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المقرر.',
        unitName: currentUnit?.unit_name
      });
      return;
    }
    const currentLessons = units[selectedUnitIdx]?.lessons || [];
    if (selectedLessonIdx < currentLessons.length - 1) {
      handleSelectLesson(selectedUnitIdx, selectedLessonIdx + 1);
    } else if (selectedUnitIdx < units.length - 1) {
      const nextUIdx = selectedUnitIdx + 1;
      const nextLessons = units[nextUIdx]?.lessons || [];
      if (nextLessons.length > 0) {
        handleSelectLesson(nextUIdx, 0);
      }
    }
  }, [isGuest, selectedLessonIdx, selectedUnitIdx, units, handleSelectLesson, currentUnit]);

  const lessonMastery = currentLessonSummary?.lesson_code 
    ? getLessonMastery(currentLessonSummary.lesson_code) 
    : 0;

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
      <div className="min-h-screen flex items-center justify-center bg-[#030712] text-slate-100">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-400 font-bold animate-pulse">جاري تحميل هيكل المنهج...</p>
        </div>
      </div>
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
  const isLessonViewActive = urlPathParts.length >= 2;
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
        <div className="absolute top-0 inset-x-0 z-40 flex items-center justify-center gap-2 bg-violet-500/15 border-b border-violet-400/30 px-3 py-1.5 backdrop-blur-md pointer-events-none">
          <span className="text-[10px] sm:text-xs font-bold text-violet-200">
            نسخة أرشيفية — {activeAcademicYear}
          </span>
        </div>
      )}
      
      {/* ═══ Sidebar (drawer on mobile, panel on desktop) ═══ */}
      <AnimatePresence>
        {isSidebarOpen && (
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
        )}
      </AnimatePresence>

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
        <GuestBanner />

        {/* Focused Lesson Navigation Bar - Hidden on mobile for cleaner view */}
        <div className="hidden md:flex shrink-0 px-3 sm:px-4 py-2 sm:py-2.5 bg-slate-900/80 backdrop-blur-md border-b border-white/5 items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {/* Back to Course Overview */}
            <button
              onClick={handleBackToOverview}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-white/10 flex items-center gap-1 sm:gap-1.5 font-bold transition-all shadow-md shrink-0 active:scale-95"
              title="العودة لنظرة المنهج العامة"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
              <span className="inline sm:hidden text-[10px]">المنهج</span>
              <span className="hidden sm:inline text-xs">نظرة المنهج</span>
            </button>

            {/* Quick in-lesson syllabus toggle */}
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="w-8 h-8 sm:w-9 sm:h-9 min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors shrink-0"
              title="فهرس الدروس"
            >
              <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <div className="h-4 w-px bg-white/10 mx-0.5 shrink-0" />

            {/* Breadcrumb: Unit and Lesson */}
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold flex items-center gap-1 truncate">
                <span className="text-emerald-400">{currentUnit?.unit_name || 'الوحدة'}</span>
                <span className="text-slate-600">•</span>
                {showingUnitQuiz ? (
                  <span className="text-indigo-400">اختبار الوحدة</span>
                ) : (
                  <span className="text-slate-400">الدرس {selectedLessonIdx + 1}</span>
                )}
              </p>
              <h2 className="text-[11px] sm:text-sm font-black text-white truncate max-w-[130px] sm:max-w-md">
                {showingUnitQuiz ? 'اختبار الوحدة الشامل' : (currentLessonSummary?.lesson_name || 'الدرس')}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Previous Lesson */}
            <button
              onClick={handlePrevLesson}
              disabled={!canPrevLesson}
              className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 border transition-all ${
                canPrevLesson
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border-white/10 shadow-sm active:scale-95'
                  : 'bg-slate-900/50 text-slate-600 border-white/5 cursor-not-allowed opacity-50'
              }`}
              title="الدرس السابق"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
              <span className="hidden sm:inline">السابق</span>
            </button>

            {/* Next Lesson */}
            <button
              onClick={handleNextLesson}
              disabled={!canNextLesson}
              className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 border transition-all ${
                canNextLesson
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/30 shadow-sm active:scale-95'
                  : 'bg-slate-900/50 text-slate-600 border-white/5 cursor-not-allowed opacity-50'
              }`}
              title="الدرس التالي"
            >
              <span className="hidden sm:inline">التالي</span>
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            </button>

            {/* Study Party for this Lesson Button */}
            {isStudyPartyEnabled && (
              <button
                onClick={() => setIsStudyPartyOpen(true)}
                className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0"
                title="بدء سهرة مذاكرة تفاعلية بالصوت أو الفيديو لهذا الدرس مع الزملاء"
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden md:inline">سهرة مذاكرة</span>
                <span className="inline md:hidden">سهرة</span>
              </button>
            )}

            {/* Share Lesson Button */}
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0"
              title="مشاركة ترويجية للدرس برابط مؤقت ومشفر"
            >
              <Share2 className="w-3.5 h-3.5 text-purple-400" />
              <span className="hidden md:inline">مشاركة الدرس</span>
            </button>

            {/* Mastery indicator */}
            {userRole === 'student' && currentLessonSummary && (
              <div className="relative w-8 h-8 flex items-center justify-center shrink-0 mr-1">
                <svg className="w-8 h-8 -rotate-90" viewBox="0 0 44 44">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-800" />
                  <circle cx="22" cy="22" r="18" fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={113} strokeDashoffset={113 * (1 - lessonMastery / 100)} className="transition-all duration-700" />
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
                <div className="max-w-md w-full bg-slate-900/80 border border-amber-500/30 rounded-3xl p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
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
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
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
              <div className="flex-1 flex items-center justify-center h-full min-h-[400px] text-slate-400">
                <div className="text-center p-8 bg-slate-900/40 rounded-3xl border border-white/5 backdrop-blur-md max-w-sm mx-auto">
                  <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mx-auto mb-4" />
                  <p className="text-sm font-bold text-slate-200 mb-1">جاري تحميل محتوى وأنشطة الدرس...</p>
                  <p className="text-xs text-slate-400 truncate">{currentLessonSummary?.lesson_name}</p>
                </div>
              </div>
            ) : showingUnitQuiz ? (
              <div className="p-4 sm:p-8 max-w-4xl mx-auto w-full">
                <OfficialQuizViewer 
                  targetId={currentUnit?.id || currentUnit?.unit_code || ''} 
                  targetType="unit" 
                  onExit={() => handleSelectLesson(selectedUnitIdx, 0)} 
                />
              </div>
            ) : viewerLessonData ? (
              <LessonActivityViewer
                data={viewerLessonData}
                customBuckets={customBuckets}
              />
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
          {/* DeepTutor AI Dock */}
          {userRole !== 'teacher' && (
            <DeepTutorDock courseData={viewerLessonData ? {
              subject_name: viewerLessonData.subject_name,
              subject_code: viewerLessonData.subject_code,
              unit_name: currentUnit?.unit_name,
              unit_code: currentUnit?.unit_code,
              ...viewerLessonData
            } : undefined} />
          )}
        </div>
      </div>

      {/* Public Encrypted Share Modal */}
      {isShareModalOpen && (
        <CreateLessonShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          lessonId={currentLessonSummary?.id || currentLessonSummary?.lesson_code || activeLessonData?.id || ''}
          lessonTitle={currentLessonSummary?.lesson_name || activeLessonData?.lesson_name || 'الدرس'}
          unitCode={currentUnit?.unit_code || activeLessonData?.unit_code}
          courseSlug={courseData.slug || courseSlug}
        />
      )}

      {/* Subject & Lesson Study Party Modal */}
      {isStudyPartyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-7xl max-h-[96vh] overflow-y-auto rounded-[2.5rem] shadow-2xl border border-slate-800 bg-slate-900">
            <StudyParty
              initialSubject={studyPartySubject}
              initialTitle={studyPartyTitle}
              onClose={() => setIsStudyPartyOpen(false)}
              isModal={true}
            />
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
