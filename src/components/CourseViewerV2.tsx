import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Loader2, Menu, ChevronLeft } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { CourseSidebar } from '../components/CourseSidebar';
import { LessonActivityViewer, type LessonActivityData } from '../components/LessonActivityViewer';
import { 
  fetchCourseStructure, 
  fetchLessonData, 
  preloadLessonData, 
  type CourseStructureData, 
  type UnitStructureSummary, 
  type LessonStructureSummary 
} from '../services/courseApi';
import { DeepTutorDock } from '@courseviewer/components/DeepTutorDock';

export const CourseViewerV2: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseSlug } = useParams();
  const { userRole, getLessonMastery } = useAppContext();

  // Course structure data (lightweight skeleton)
  const [courseData, setCourseData] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(true);
  
  // Selection state
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [activeSubcourseSlug, setActiveSubcourseSlug] = useState<string | null>(null);

  // On-demand lesson activity data (lazy-loaded per page)
  const [activeLessonData, setActiveLessonData] = useState<LessonActivityData | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);

  // UI states
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Parse remaining URL path for deep-linked unit/lesson codes
  // URL: /courses-v2/:courseSlug/:unitCode?/:lessonCode?
  const urlPathParts = useMemo(() => {
    const base = `/courses-v2/${courseSlug}`;
    const rest = location.pathname.replace(base, '').replace(/^\/+|\/+$/g, '');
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
    setLoadingStructure(true);
    
    fetchCourseStructure(courseSlug)
      .then(data => {
        setCourseData(data);
        setActiveSubcourseSlug(data.sub_courses[0]?.filename || null);
        setSelectedUnitIdx(0);
        setSelectedLessonIdx(0);
        setLoadingStructure(false);
      })
      .catch(err => {
        console.error("Failed to load course structure:", err);
        setCourseData(null);
        setLoadingStructure(false);
      });
  }, [courseSlug]);

  // 2. Derive current units based on selected subcourse
  const units: UnitStructureSummary[] = useMemo(() => {
    if (!courseData) return [];
    if (!activeSubcourseSlug) return courseData.units || [];
    
    const activeSub = courseData.raw_subcourses?.find(
      sc => (sc.slug || sc.id || sc.filename) === activeSubcourseSlug
    );
    if (activeSub && activeSub.units) return activeSub.units;
    return courseData.units || [];
  }, [courseData, activeSubcourseSlug]);

  const currentUnit = units[selectedUnitIdx];
  const currentLessonSummary: LessonStructureSummary | null = currentUnit?.lessons?.[selectedLessonIdx] || null;

  // 3. Sync URL path → unit/lesson selection (deep linking)
  useEffect(() => {
    if (units.length === 0) return;
    const [urlUnitCode, urlLessonCode] = urlPathParts;
    if (!urlUnitCode) return;
    const targetUnit = urlUnitCode.toLowerCase().trim();
    
    // Find matching unit
    const uIdx = units.findIndex((u, idx) => {
      const c = (u.unit_code || '').toLowerCase();
      const id = String(u.id || '').toLowerCase();
      return c === targetUnit || c.endsWith(`_${targetUnit}`) || c.endsWith(targetUnit) || id === targetUnit || targetUnit === `u${idx + 1}`;
    });

    const activeUIdx = uIdx !== -1 ? uIdx : 0;
    setSelectedUnitIdx(activeUIdx);

    if (urlLessonCode) {
      const targetLesson = urlLessonCode.toLowerCase().trim();
      const num = targetLesson.replace(/^[a-z_]+/i, '');

      const lIdx = units[activeUIdx]?.lessons?.findIndex((l, lIdx) => {
        const c = (l.lesson_code || '').toLowerCase();
        const id = String(l.id || '').toLowerCase();
        return c === targetLesson || c.endsWith(`_${targetLesson}`) || c.endsWith(targetLesson) || id === targetLesson || (num && (c.endsWith(`l${num}`) || c.endsWith(`_${num}`))) || targetLesson === `l${lIdx + 1}`;
      }) ?? -1;

      if (lIdx !== -1) setSelectedLessonIdx(lIdx);
    }
  }, [units, urlPathParts]);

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
      subject_code: courseData?.subject_code,
      subject_name: courseData?.subject || courseData?.title,
      unit_code: currentUnit?.unit_code,
      unit_name: currentUnit?.unit_name,
      course_slug: courseData?.slug || courseSlug,
      htmlfolder: courseData?.metadata?.htmlfolder || courseData?.subject_code || '',
    };

    fetchLessonData(currentLessonSummary.id, context)
      .then(lessonData => {
        if (isMounted) {
          setActiveLessonData(lessonData);
          setLoadingLesson(false);

          // Preload next lesson in background for instantaneous next-page clicks
          const nextLesson = currentUnit?.lessons?.[selectedLessonIdx + 1];
          if (nextLesson?.id) {
            preloadLessonData(nextLesson.id, context);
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
  }, [currentLessonSummary?.id, currentUnit?.unit_code, courseData?.subject_code, courseData?.slug, courseSlug, selectedLessonIdx, currentUnit]);

  // Sync unit/lesson selection → URL path
  const handleSelectLesson = useCallback((uIdx: number, lIdx: number) => {
    setSelectedUnitIdx(uIdx);
    setSelectedLessonIdx(lIdx);
    const unitCode = units[uIdx]?.unit_code;
    const lessonCode = units[uIdx]?.lessons?.[lIdx]?.lesson_code;
    if (unitCode && lessonCode) {
      navigate(`/courses-v2/${courseSlug}/${unitCode}/${lessonCode}`, { replace: true });
    } else if (unitCode) {
      navigate(`/courses-v2/${courseSlug}/${unitCode}`, { replace: true });
    }
  }, [navigate, courseSlug, units]);

  const handleNavigateHome = useCallback(() => navigate('/courses-v2'), [navigate]);

  const handleSwitchSubcourse = useCallback((filename: string) => {
    setActiveSubcourseSlug(filename);
    setSelectedUnitIdx(0);
    setSelectedLessonIdx(0);
  }, []);

  const lessonMastery = currentLessonSummary?.lesson_code 
    ? getLessonMastery(currentLessonSummary.lesson_code) 
    : 0;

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

  return (
    <div className="w-full h-full min-h-screen lg:h-screen flex flex-col lg:flex-row relative bg-[#030712] text-slate-100 overflow-hidden m-0 p-0" dir="rtl">
      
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
            onClose={() => setIsSidebarOpen(false)}
            onNavigateHome={handleNavigateHome}
            subcourses={courseData.sub_courses || []}
            onSwitchSubcourse={handleSwitchSubcourse}
            userRole={userRole || 'student'}
          />
        )}
      </AnimatePresence>

      {/* Desktop: always-visible sidebar toggle area */}
      {!isSidebarOpen && (
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="hidden lg:flex w-10 h-full shrink-0 bg-slate-900/40 border-l border-white/5 items-center justify-center hover:bg-slate-800/60 transition-colors z-10"
          title="فتح القائمة"
        >
          <Menu className="w-4 h-4 text-slate-400" />
        </button>
      )}

      {/* ═══ Main Workspace ═══ */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        
        {/* Lesson Header Bar */}
        <div className="shrink-0 px-3 sm:px-4 py-2 sm:py-3 bg-slate-900/50 backdrop-blur-md border-b border-white/5 flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={handleNavigateHome}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-white/10 flex items-center gap-1 text-xs font-bold transition-all shadow-md shrink-0"
              title="العودة لقائمة المناهج"
            >
              <ChevronLeft className="w-4 h-4 rotate-180 text-emerald-400" />
              <span className="hidden sm:inline">العودة</span>
            </button>
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-white/5 flex items-center justify-center text-slate-400 active:bg-white/10"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] text-slate-400 font-bold flex items-center gap-1 truncate">
                <span className="text-cyan-400">{courseData.title || 'المنهج'}</span>
                <span>/</span>
                <span>{currentUnit?.unit_name || 'الوحدة'}</span>
              </p>
              <h2 className="text-xs sm:text-sm font-black text-white truncate">
                {currentLessonSummary?.lesson_name || 'اختر درساً'}
              </h2>
            </div>
          </div>
          
          {userRole === 'student' && currentLessonSummary && (
            <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
              <svg className="w-9 h-9 -rotate-90" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-800" />
                <circle cx="22" cy="22" r="18" fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={113} strokeDashoffset={113 * (1 - lessonMastery / 100)} className="transition-all duration-700" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white">{lessonMastery}%</span>
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar">
            {loadingLesson ? (
              <div className="flex-1 flex items-center justify-center h-full min-h-[400px] text-slate-400">
                <div className="text-center p-8 bg-slate-900/40 rounded-3xl border border-white/5 backdrop-blur-md max-w-sm mx-auto">
                  <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mx-auto mb-4" />
                  <p className="text-sm font-bold text-slate-200 mb-1">جاري تحميل محتوى وأنشطة الدرس...</p>
                  <p className="text-xs text-slate-400 truncate">{currentLessonSummary?.lesson_name}</p>
                </div>
              </div>
            ) : (activeLessonData || currentLessonSummary) ? (
              <LessonActivityViewer
                data={{
                  ...(activeLessonData || {}),
                  subject_code: courseData.subject_code || activeLessonData?.subject_code,
                  subject_name: courseData.subject || courseData.title || activeLessonData?.subject_name,
                  course_slug: courseData.slug || courseSlug,
                  htmlfolder: courseData?.metadata?.htmlfolder || activeLessonData?.htmlfolder || courseData.subject_code || '',
                  unit_code: currentUnit?.unit_code || activeLessonData?.unit_code,
                  unit_name: currentUnit?.unit_name || activeLessonData?.unit_name,
                  lesson_code: currentLessonSummary?.lesson_code || activeLessonData?.lesson_code,
                  lesson_name: currentLessonSummary?.lesson_name || activeLessonData?.lesson_name,
                  start_page: activeLessonData?.start_page || currentLessonSummary?.start_page || 1,
                  end_page: activeLessonData?.end_page || currentLessonSummary?.end_page || 5,
                }}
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
          <DeepTutorDock courseData={activeLessonData || currentLessonSummary ? {
            subject_name: courseData.subject || courseData.title,
            subject_code: courseData.subject_code,
            unit_name: currentUnit?.unit_name,
            unit_code: currentUnit?.unit_code,
            ...(activeLessonData || currentLessonSummary)
          } : undefined} />
        </div>

      </div>
    </div>
  );
};
