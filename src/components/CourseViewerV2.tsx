import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Loader2, Menu, ChevronLeft } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { CourseSidebar } from '../components/CourseSidebar';
import { LessonActivityViewer, type LessonActivityData } from '../components/LessonActivityViewer';
import { fetchCourseFromSupabase } from '../services/courseApi';
import { DeepTutorDock } from '@courseviewer/components/DeepTutorDock';

export const CourseViewerV2: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseSlug } = useParams();
  const { userRole, getLessonMastery, userXp, userStreak } = useAppContext();

  // Course data
  const [courseData, setCourseData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Selection state
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [activeSubcourseSlug, setActiveSubcourseSlug] = useState<string | null>(null);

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

  useEffect(() => {
    if (!courseSlug) return;
    setLoading(true);
    
    fetchCourseFromSupabase(courseSlug)
      .then(data => {
        setCourseData(data);
        setActiveSubcourseSlug(data.sub_courses[0]?.filename || null);
        setSelectedUnitIdx(0);
        setSelectedLessonIdx(0);
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to load course:", err);
        setCourseData(null);
        setLoading(false);
      });
  }, [courseSlug]);

  // Derive current units based on selected subcourse
  const units = useMemo(() => {
    if (!courseData || !activeSubcourseSlug) return [];
    const activeSub = courseData.raw_subcourses?.find((sc: any) => (sc.slug || sc.id) === activeSubcourseSlug);
    if (!activeSub) return courseData.units || [];
    
    // Map units for the active subcourse
    return (activeSub.modules || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((m: any) => ({
      id: m.id,
      unit_name: m.title || m.unit_name,
      unit_code: (m.slug || m.unit_code || '').split('_').pop() || m.unit_code || '',
      icon: m.icon || m.metadata?.icon,
      lessons: (m.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((l: any) => {
        const ad = l.metadata?.activity_data || {};
        return {
        id: l.id,
        lesson_name: l.title || l.lesson_name || ad.lesson_name,
        lesson_code: (l.slug || l.lesson_code || '').split('_').pop() || l.lesson_code || ad.lesson_code || '',
        start_page: l.start_page || l.metadata?.start_page || ad.start_page || 1,
        end_page: l.end_page || l.metadata?.end_page || ad.end_page || 5,
        youtube_resources: ad.youtube_resources || l.metadata?.youtube_resources || l.metadata?.videos || [],
        html_file_enabled: true,
        html_view_enabled: true,
        lesson_html: l.html_url || l.metadata?.lesson_html || ad.lesson_html || '',
        htmlfolder: courseData?.metadata?.htmlfolder || '',
        classrooms: l.classrooms || ad.classrooms || l.metadata?.classrooms || [],
        classroomsid: ad.classroomsid || l.metadata?.classroomsid || l.classroomsid || [],
        content_pages: ad.content_pages || l.metadata?.content_pages || [],
        flashcards: ad.flashcards || l.metadata?.flashcards || [],
        edu_games: ad.edu_games || l.metadata?.edu_games || [],
        simulation: ad.simulation || l.metadata?.simulation || null,
        practices: ad.practices || l.metadata?.practices || [],
        questions: ad.questions || l.metadata?.questions || [],
        test: ad.test || l.metadata?.test || null,
        generated_video: ad.generated_video || l.metadata?.generated_video || null,
        slides: ad.slides || l.metadata?.slides || [],
        challenges: ad.challenges || l.metadata?.challenges || [],
        ...l.metadata
      };
      })
    }));
  }, [courseData, activeSubcourseSlug]);

  const currentUnit = units[selectedUnitIdx];
  const currentLesson: LessonActivityData | null = currentUnit?.lessons?.[selectedLessonIdx] || null;

  // Sync URL path → unit/lesson selection (deep linking)
  useEffect(() => {
    if (units.length === 0) return;
    const [urlUnitCode, urlLessonCode] = urlPathParts;
    if (!urlUnitCode) return;
    const targetUnitLower = urlUnitCode.toLowerCase().trim();
    
    // Flexible unit matching (e.g. "U1" matches "u1", "qrn7p1_u1", "unit1", or index 0)
    const uIdx = units.findIndex((u, idx) => {
      const uCode = (u.unit_code || '').toLowerCase();
      const uId = String(u.id || '').toLowerCase();
      return uCode === targetUnitLower ||
             uCode.endsWith(`_${targetUnitLower}`) ||
             uCode.endsWith(targetUnitLower) ||
             uId === targetUnitLower ||
             targetUnitLower === `u${idx + 1}` ||
             targetUnitLower === `unit${idx + 1}`;
    });

    if (uIdx === -1) return;
    setSelectedUnitIdx(uIdx);

    if (urlLessonCode) {
      const targetLessonLower = urlLessonCode.toLowerCase().trim();
      // Extract numeric index or clean suffix (e.g., "u1l2" -> "l2" or "2")
      const cleanNum = targetLessonLower.replace(/^[a-z_]+/i, '');

      const lIdx = units[uIdx]?.lessons?.findIndex((l: any, lIndex: number) => {
        const lCode = (l.lesson_code || '').toLowerCase();
        const lId = String(l.id || '').toLowerCase();
        return lCode === targetLessonLower ||
               lCode.endsWith(`_${targetLessonLower}`) ||
               lCode.endsWith(targetLessonLower) ||
               lId === targetLessonLower ||
               (cleanNum && (lCode.endsWith(`l${cleanNum}`) || lCode.endsWith(`_${cleanNum}`))) ||
               targetLessonLower === `l${lIndex + 1}` ||
               targetLessonLower === `lesson${lIndex + 1}`;
      }) ?? -1;

      if (lIdx !== -1) setSelectedLessonIdx(lIdx);
    }
  }, [units, urlPathParts]);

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

  const lessonMastery = currentLesson?.lesson_code ? getLessonMastery(currentLesson.lesson_code) : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#030712] text-slate-100">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-400 font-bold animate-pulse">جاري تحميل المنهج...</p>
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
    <div className="w-full h-screen flex flex-col lg:flex-row relative bg-[#030712] text-slate-100" dir="rtl">
      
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
                {currentLesson?.lesson_name || 'اختر درساً'}
              </h2>
            </div>
          </div>
          
          {userRole === 'student' && currentLesson && (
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
            {currentLesson ? (
              <LessonActivityViewer
                data={{
                  subject_code: courseData.subject_code,
                  subject_name: courseData.subject || courseData.subject_name,
                  unit_code: currentUnit?.unit_code,
                  unit_name: currentUnit?.unit_name,
                  ...currentLesson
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
          <DeepTutorDock courseData={currentLesson ? {
            subject_name: courseData.subject || courseData.subject_name,
            subject_code: courseData.subject_code,
            unit_name: currentUnit?.unit_name,
            unit_code: currentUnit?.unit_code,
            ...currentLesson
          } : undefined} />
        </div>

      </div>
    </div>
  );
};
