import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  Book, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle, 
  Play, 
  FileText, 
  HelpCircle, 
  Loader2, 
  Lock,
  Menu,
  X,
  LayoutGrid,
  ChevronDown,
  Settings as SettingsIcon,
  Layers,
  Trophy,
  Maximize2,
  Minimize2,
  Sparkles,
  Monitor,
  Circle,
  CircleDot,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { LearningContent } from './LearningContent';
import { resolveUrl } from '../lib/r2';
import { CourseLeaderboard } from './CourseLeaderboard';
import { GRADES, SUBJECTS } from '../constants';
import { QuizViewer } from './QuizViewer';
import { QuizManager } from './QuizManager';
import { LessonAdaptiveEditor } from './LessonAdaptiveEditor';
import { NoteSection } from './NoteSection';
import { BookQuestionsViewer } from './BookQuestionsViewer';
import { useLMSEvents } from '../hooks/useLMSEvents';
import { adaptiveEngine } from '../services/adaptiveEngine';
import { AILessonGenerator } from './AILessonGenerator';
import { ModuleViewer } from './ModuleViewer';

interface CourseViewerProps {
  onBack: () => void;
}

const SubcourseImage = ({ sc }: { sc: any }) => {
  const [error, setError] = useState(false);
  const defaultUrl = resolveUrl(`static-courses/assets/${sc.slug}.png`);

  if (error || (!sc.img_url && !defaultUrl)) {
    return (
      <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform overflow-hidden shrink-0">
        <Layers className="w-8 h-8" />
      </div>
    );
  }

  return (
    <img 
      src={resolveUrl(sc.img_url || defaultUrl)} 
      alt={sc.title} 
      className="w-16 h-16 rounded-2xl object-cover shrink-0 shadow-sm border border-slate-100 group-hover:scale-110 transition-transform"
      onError={() => setError(true)}
      referrerPolicy="no-referrer"
    />
  );
};

export const CourseViewer: React.FC<CourseViewerProps> = ({ onBack }) => {
  const params = useParams();
  const courseSlug = params.courseSlug;
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/my-courses') ? '/my-courses' : '/courses';
  
  const { user, progress, setProgress, memberships, activeTenant } = useAuth();
  const { trackLessonStart, trackLessonComplete } = useLMSEvents();
  
  const myRole = memberships.find(m => m.tenant_id === activeTenant?.id)?.role;
  const isAdmin = ['super_admin', 'school_admin', 'teacher'].includes(myRole || '');

  const [course, setCourse] = useState<any>(null);
  const [subCourses, setSubCourses] = useState<any[]>([]);
  const [directModules, setDirectModules] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'quiz' | 'notes' | 'manage' | 'book-questions'>('content');
  const [courseActiveTab, setCourseActiveTab] = useState<'syllabus' | 'leaderboard'>('syllabus');
  const [prerequisitesMet, setPrerequisitesMet] = useState(true);
  const [missingPrereqTitles, setMissingPrereqTitles] = useState<string[]>([]);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeSubCourseId, setActiveSubCourseId] = useState<string | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<{type: 'course' | 'subcourse' | 'unit' | 'lesson', data: any} | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const unitScrollRef = useRef<HTMLDivElement>(null);
  const [activeCurriculumTab, setActiveCurriculumTab] = useState<string | null>(null);
  const [isStudyMode, setIsStudyMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const handleNativeFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsBrowserFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Path helpers
  const getSubCoursePath = (sc: any) => `${basePath}/${courseSlug}/${sc.slug || sc.id}`;
  const getUnitPath = (sc: any, m: any) => sc 
    ? `${basePath}/${courseSlug}/${sc.slug || sc.id}/${m.slug || m.id}`
    : `${basePath}/${courseSlug}/${m.slug || m.id}`;
  const getLessonPath = (sc: any, m: any, l: any) => sc
    ? `${basePath}/${courseSlug}/${sc.slug || sc.id}/${m.slug || m.id}/${l.slug || l.id}`
    : `${basePath}/${courseSlug}/${m.slug || m.id}/${l.slug || l.id}`;

  // Derived state based on URL
  const allModules = [...directModules, ...subCourses.flatMap(sc => sc.modules)];
  const allLessons = allModules.flatMap(m => m.lessons);

  const splat = params["*"] || "";
  const parts = splat.split('/').filter(Boolean);
  
  let matchedSubCourse: any = null;
  let matchedModule: any = null;
  let matchedLesson: any = null;

  if (parts.length > 0) {
    matchedSubCourse = subCourses.find(sc => sc.slug === parts[0] || sc.id === parts[0]);
    if (matchedSubCourse) {
      if (parts.length > 1) {
        matchedModule = matchedSubCourse.modules.find((m: any) => m.slug === parts[1] || m.id === parts[1]);
      }
      if (matchedModule && parts.length > 2) {
        matchedLesson = matchedModule.lessons.find((l: any) => l.slug === parts[2] || l.id === parts[2]);
      }
    } else {
      matchedModule = directModules.find(m => m.slug === parts[0] || m.id === parts[0]);
      if (matchedModule && parts.length > 1) {
        matchedLesson = matchedModule.lessons.find((l: any) => l.slug === parts[1] || l.id === parts[1]);
      }
    }
  }

  const selectedSubCourse = matchedSubCourse;
  const selectedModule = matchedModule;
  const selectedLesson = matchedLesson;

  const subCourseSlug = selectedSubCourse ? (selectedSubCourse.slug || selectedSubCourse.id) : undefined;
  const unitSlug = selectedModule ? (selectedModule.slug || selectedModule.id) : undefined;
  const lessonSlug = selectedLesson ? (selectedLesson.slug || selectedLesson.id) : undefined;

  const viewLevel = lessonSlug ? 'lesson' : unitSlug ? 'unit' : subCourseSlug ? 'subcourse' : 'course';

  const HeroSection = () => {
    const title = selectedLesson?.title || selectedModule?.title || selectedSubCourse?.title || course?.title;
    const description = selectedLesson?.metadata?.description || selectedModule?.metadata?.description || selectedSubCourse?.metadata?.description || selectedSubCourse?.description || course?.description;
    const imageUrl = selectedSubCourse?.img_url || course?.img_url;
    
    // Don't show hero on lesson view if in study mode or if we want a more focused content view
    if (viewLevel === 'lesson' && isStudyMode) return null;

    return (
      <div className={cn(
        "rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 lg:p-14 relative overflow-hidden shadow-2xl mb-8 sm:mb-12 border min-h-[280px] sm:min-h-[350px] flex flex-col justify-center transition-all duration-700",
        isStudyMode ? "bg-slate-900 border-slate-800" : "bg-gradient-to-br from-[var(--brand-navy-deep)] via-[var(--brand-navy-mid)] to-[var(--brand-navy-deep)] border-slate-800 text-white"
      )}>
        {imageUrl && (
          <div className="absolute inset-0 opacity-40 pointer-events-none">
            <img 
              src={resolveUrl(imageUrl)} 
              alt={title} 
              className="w-full h-full object-cover" 
              referrerPolicy="no-referrer" 
            />
            <div className={cn(
              "absolute inset-0 bg-gradient-to-t via-transparent to-transparent",
              isStudyMode ? "from-slate-950/80" : "from-slate-900"
            )} />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-900/60 via-transparent to-slate-900/60" />
          </div>
        )}
        <div className="relative z-10 space-y-6 text-white text-right">
          <div className="flex items-center gap-2 flex-row-reverse">
            <Sparkles className="w-6 h-6 text-indigo-400" />
            <span className="text-xs font-black uppercase tracking-widest text-indigo-400">
              {viewLevel === 'course' ? 'الدورة الرئيسية' : 
               viewLevel === 'subcourse' ? 'مسار التعلم' : 
               viewLevel === 'unit' ? 'الوحدة التعليمية' : 'الدرس'}
            </span>
          </div>
          <motion.h2 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl sm:text-3xl lg:text-5xl font-black leading-tight"
          >
            {title}
          </motion.h2>
          {description && (
            <motion.p 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-slate-300 max-w-2xl text-lg leading-relaxed"
            >
              {description}
            </motion.p>
          )}
          
          <div className="flex flex-wrap items-center gap-4 pt-4 flex-row-reverse">
            {viewLevel === 'course' && (
              <button 
                onClick={() => {
                  const firstLesson = allLessons[0];
                  if (firstLesson) {
                    const module = allModules.find(m => m.lessons.some((l: any) => l.id === firstLesson.id));
                    const sc = subCourses.find(sc => sc.modules.some((m: any) => m.id === module?.id));
                    navigate(getLessonPath(sc, module, firstLesson));
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-bold transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse"
              >
                <Play className="w-5 h-5 fill-current rotate-180" />
                ابدأ التعلم
              </button>
            )}
            
            {viewLevel === 'subcourse' && (
              <button 
                onClick={() => {
                  const firstLesson = selectedSubCourse.modules?.[0]?.lessons?.[0];
                  if (firstLesson) {
                    navigate(getLessonPath(selectedSubCourse, selectedSubCourse.modules[0], firstLesson));
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-bold transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse"
              >
                <Play className="w-5 h-5 fill-current rotate-180" />
                متابعة التعلم
              </button>
            )}

            <div className="flex items-center gap-6 text-sm font-bold text-slate-400 px-4 flex-row-reverse">
               <div className="flex flex-col items-center">
                 <span className="text-white text-xl">
                   {viewLevel === 'subcourse' 
                     ? selectedSubCourse.modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0)
                     : allLessons.length}
                 </span>
                 <span>الدروس</span>
               </div>
               <div className="w-px h-8 bg-slate-800" />
               <div className="flex flex-col items-center">
                 <span className="text-white text-xl">
                   {viewLevel === 'subcourse'
                     ? Math.round((selectedSubCourse.modules.reduce((acc: number, m: any) => acc + m.lessons.filter((l: any) => progress[l.id]).length, 0) / (selectedSubCourse.modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0) || 1)) * 100)
                     : Math.round((Object.values(progress).filter(Boolean).length / (allLessons.length || 1)) * 100)}%
                 </span>
                 <span>التقدم</span>
               </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (activeTenant) {
      fetchCourseData();
    }
  }, [courseSlug, activeTenant]);

  useEffect(() => {
    if (viewLevel === 'course' && subCourses.length === 1 && !loading) {
      const targetPath = getSubCoursePath(subCourses[0]);
      navigate(targetPath, { replace: true });
    }
    
    // Set default curriculum tab if there are 2 or more subcourses
    if (subCourses.length >= 2 && !activeCurriculumTab && !loading) {
      setActiveCurriculumTab(subCourses[0].id);
    }
  }, [viewLevel, subCourses, loading, activeCurriculumTab]);

  const fetchCourseData = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch(`/api/courses-full/${courseSlug}`, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });
      
      const result = await response.json();
      if (!result.success) throw new Error(result.error);

      setCourse(result.course);
      setSubCourses(result.subCourses);
      setDirectModules(result.directModules);
      setPermissions(result.permissions || []);

      // Check prerequisites
      if (result.course.prerequisites && result.course.prerequisites.length > 0 && user) {
        const { data: completed } = await supabase
          .from('learning_events')
          .select('course_id')
          .eq('user_id', user.id)
          .eq('event_type', 'course_completed')
          .in('course_id', result.course.prerequisites);
        
        const completedIds = completed?.map(c => c.course_id) || [];
        const missingIds = result.course.prerequisites.filter((id: string) => !completedIds.includes(id));
        
        if (missingIds.length > 0) {
          const { data: missingCourses } = await supabase
            .from('courses')
            .select('title')
            .in('id', missingIds);
          setMissingPrereqTitles(missingCourses?.map(c => c.title) || []);
        }

        setPrerequisitesMet(missingIds.length === 0);
      } else {
        setPrerequisitesMet(true);
      }

    } catch (error) {
      console.error('Error fetching course data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Derived state based on URL removed from here - moved up

  useEffect(() => {
    if (selectedLesson && course) {
      trackLessonStart(selectedLesson.id, course.id);
      // Sync active state for sidebar
      if (selectedModule) setActiveModuleId(selectedModule.id);
      if (selectedSubCourse) setActiveSubCourseId(selectedSubCourse.id);
    }
  }, [selectedLesson?.id, course?.id]);

  const toggleLessonCompletion = async (lessonId: string, score?: number) => {
    if (!user || !course) return;
    
    const isCompleted = !!progress[lessonId];
    if (isCompleted && !score) return;

    setCompleting(lessonId);

    try {
      const { error } = await supabase
        .from('user_progress')
        .upsert({
          user_id: user.id,
          lesson_id: lessonId,
          status: 'completed',
          score: score || null,
          completion_date: new Date().toISOString()
        }, {
          onConflict: 'user_id,lesson_id'
        });

      if (error) throw error;

      await trackLessonComplete(lessonId, course.id);

      setProgress(prev => ({
        ...prev,
        [lessonId]: true
      }));
    } catch (error) {
      console.error('Error updating progress:', error);
    } finally {
      setCompleting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (!prerequisitesMet && !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto mt-12 bg-white p-12 rounded-3xl border border-slate-200 shadow-sm text-center">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock className="w-10 h-10 text-slate-400" />
        </div>
                      <h2 className="text-3xl font-black text-slate-900 mb-2">الدورة مغلقة</h2>
                      <p className="text-slate-500 mb-6">يجب عليك إكمال الدورات التالية للمتطلبات السابقة قبل الوصول إلى هذا المحتوى:</p>
                      
                      <div className="max-w-md mx-auto mb-10 space-y-3">
                        {missingPrereqTitles.map((title, idx) => (
                          <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3 text-right flex-row-reverse">
                            <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 font-bold text-sm shrink-0">
                              {idx + 1}
                            </div>
                            <span className="font-semibold text-slate-700">{title}</span>
                          </div>
                        ))}
                      </div>

                      <button 
                        onClick={handleSmartBack}
                        className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                      >
                        العودة للدرس السابق
                      </button>
      </div>
    );
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !activeTenant) return;
    setSavingEdit(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      let endpoint = '';
      if (editTarget.type === 'course') endpoint = `/api/courses/${editTarget.data.id}`;
      else if (editTarget.type === 'subcourse') endpoint = `/api/sub-courses/${editTarget.data.id}`;
      else if (editTarget.type === 'unit') endpoint = `/api/modules/${editTarget.data.id}`;
      else endpoint = `/api/lessons/${editTarget.data.id}`;
      
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({
          ...editTarget.data,
          tenantId: activeTenant.id
        })
      });

      if (!response.ok) throw new Error('Failed to save changes');

      setIsEditModalOpen(false);
      setEditTarget(null);
      fetchCourseData(); // Refresh data
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  // Path helpers removed from here - moved up

  const handleSmartBack = () => {
    if (viewLevel === 'lesson') {
      navigate(`${basePath}/${courseSlug}${subCourseSlug ? `/${subCourseSlug}` : ''}/${unitSlug}`);
    } else if (viewLevel === 'unit') {
      if (subCourseSlug) {
        navigate(`${basePath}/${courseSlug}/${subCourseSlug}`);
      } else {
        navigate(`${basePath}/${courseSlug}`);
      }
    } else if (viewLevel === 'subcourse') {
      navigate(`${basePath}/${courseSlug}`);
    } else {
      onBack();
    }
  };

  return (
    <div 
      ref={containerRef}
      className={cn(
        "flex flex-col min-h-screen bg-slate-50 transition-colors duration-500",
        isStudyMode ? "bg-slate-900" : "bg-slate-50"
      )} 
      dir="rtl"
    >
      {/* Learning Header - Immersive & Persistent (hidden in lesson/unit view — ModuleViewer has its own) */}
      {!['lesson', 'unit'].includes(viewLevel) && (
      <header className={cn(
        "sticky top-0 z-40 transition-all duration-500 border-b",
        isStudyMode 
          ? "bg-slate-900/90 border-slate-800 text-white" 
          : "bg-white/80 backdrop-blur-md border-slate-200 text-slate-900",
        "px-4 py-3 lg:px-8"
      )}>
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <button 
              onClick={handleSmartBack}
              className={cn(
                "p-2 rounded-xl transition-all shrink-0",
                isStudyMode ? "hover:bg-white/10" : "hover:bg-slate-100"
              )}
              title="العودة"
            >
              <ChevronLeft className={cn("w-5 h-5", isStudyMode ? "text-slate-400" : "text-slate-500")} />
            </button>
            <div className="flex flex-col truncate">
              <h1 className={cn(
                "text-sm lg:text-lg font-black truncate",
                isStudyMode ? "text-white" : "text-slate-900"
              )}>
                {selectedLesson?.title || selectedModule?.title || course?.title}
              </h1>
              <div className="flex items-center gap-2">
                <span className={cn(
                  "text-[10px] font-bold uppercase tracking-widest truncate",
                  isStudyMode ? "text-slate-500" : "text-slate-400"
                )}>
                  {course?.title}
                </span>
                {selectedLesson && (
                  <>
                    <span className="text-[10px] text-slate-300">•</span>
                    <div className="flex items-center gap-1">
                      <div className={cn(
                        "w-16 h-1 rounded-full overflow-hidden",
                        isStudyMode ? "bg-slate-800" : "bg-slate-100"
                      )}>
                        <motion.div 
                          className="h-full bg-indigo-600"
                          initial={{ width: 0 }}
                          animate={{ width: `${(Object.values(progress).filter(Boolean).length / (allLessons.length || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                onClick={() => {
                  setEditTarget({ type: 'course', data: course });
                  setIsEditModalOpen(true);
                }}
                className={cn(
                  "hidden sm:flex p-2 rounded-xl transition-all",
                  isStudyMode ? "hover:bg-white/10" : "hover:bg-slate-100"
                )}
              >
                <SettingsIcon className="w-5 h-5 text-slate-400" />
              </button>
            )}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs transition-all",
                isStudyMode 
                  ? "bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30" 
                  : "bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
              )}
            >
              <Menu className="w-4 h-4" />
              <span className="hidden sm:inline">المحتوى</span>
              <span className="flex items-center justify-center bg-indigo-600 text-white text-[9px] w-4 h-4 rounded-full sm:hidden">
                {allModules.length}
              </span>
            </button>
          </div>
        </div>
      </header>
      )}

      <div className={cn("flex-1 flex overflow-hidden lg:max-w-screen-2xl lg:mx-auto lg:w-full", ['lesson', 'unit'].includes(viewLevel) && 'flex-col')}>
        {/* Desktop Sidebar - hidden in lesson/unit view */}
        {!['lesson', 'unit'].includes(viewLevel) && (
        <aside className={cn(
          "fixed lg:static inset-y-0 right-0 z-50 w-full sm:w-80 border-l transform transition-transform duration-300 lg:translate-x-0 flex flex-col shadow-2xl lg:shadow-none",
          isStudyMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200",
          isSidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
        )}>
          <div className={cn(
            "p-4 lg:p-6 border-b flex items-center justify-between sticky top-0 z-10 flex-row-reverse",
            isStudyMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          )}>
            <h2 className={cn("font-black text-xl text-right", isStudyMode ? "text-white" : "text-slate-900")}>محتوى الدورة</h2>
            <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2 hover:bg-slate-50 rounded-xl">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          <div className={cn(
            "flex-1 overflow-y-auto custom-scrollbar p-2 space-y-4",
            isStudyMode ? "bg-slate-900" : "bg-white"
          )}>
            {/* Subcourses horizontal scroll selector inside sidebar for context */}
            {subCourses.length > 0 && (
              <div className="px-2 space-y-2">
                <span className={cn(
                  "text-[10px] font-bold uppercase tracking-widest px-2 text-right block",
                  isStudyMode ? "text-slate-500" : "text-slate-400"
                )}>مسارات التعلم</span>
                <div className="flex flex-col gap-1">
                  {subCourses.map(sc => (
                    <Link
                      key={sc.id}
                      to={getSubCoursePath(sc)}
                      className={cn(
                        "px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3",
                        activeSubCourseId === sc.id 
                          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40" 
                          : isStudyMode ? "hover:bg-white/10 text-slate-400" : "hover:bg-slate-50 text-slate-600"
                      )}
                    >
                      <Layers className="w-4 h-4" />
                      {sc.title}
                    </Link>
                  ))}
                  {directModules.length > 0 && (
                     <Link
                      to={`${basePath}/${courseSlug}`}
                      className={cn(
                        "px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3",
                        !activeSubCourseId 
                          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40" 
                          : isStudyMode ? "hover:bg-white/10 text-slate-400" : "hover:bg-slate-50 text-slate-600"
                      )}
                    >
                      <Book className="w-4 h-4 ml-2" />
                      الوحدات الرئيسية
                    </Link>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1">
              {(activeSubCourseId ? subCourses.find(sc => sc.id === activeSubCourseId)?.modules : directModules)?.map((module: any, mIdx: number) => (
                <div key={module.id} className="group">
                  <button 
                    onClick={() => setActiveModuleId(activeModuleId === module.id ? null : module.id)}
                    className={cn(
                      "w-full p-3 flex items-center justify-between text-left transition-all rounded-xl mx-2 w-[calc(100%-16px)]",
                      activeModuleId === module.id 
                        ? (isStudyMode ? "bg-indigo-600 text-white" : "bg-slate-900 text-white shadow-md") 
                        : (isStudyMode ? "hover:bg-white/5 text-slate-300" : "hover:bg-slate-100 text-slate-900")
                    )}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={cn(
                        "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                        activeModuleId === module.id ? "bg-white/20" : "bg-indigo-50 text-indigo-600"
                      )}>
                        {mIdx + 1}
                      </div>
                      <span className="text-sm font-bold truncate">{module.title}</span>
                    </div>
                    <ChevronDown className={cn("w-4 h-4 transition-transform", activeModuleId === module.id ? "rotate-180" : "opacity-30")} />
                  </button>
                  <AnimatePresence>
                    {activeModuleId === module.id && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mt-1 px-4">
                        <div className={cn(
                          "py-1 space-y-0.5 border-l-2 ml-5",
                          isStudyMode ? "border-slate-800" : "border-slate-100"
                        )}>
                          {module.lessons.map((lesson: any) => (
                            <Link
                              key={lesson.id}
                              to={getLessonPath(activeSubCourseId ? subCourses.find(sc => sc.id === activeSubCourseId) : null, module, lesson)}
                              onClick={() => setIsSidebarOpen(false)}
                              className={cn(
                                "w-full p-2.5 flex items-center gap-3 text-left transition-all rounded-r-xl group/item relative",
                                lessonSlug === (lesson.slug || lesson.id) 
                                  ? (isStudyMode ? "bg-indigo-600/20 text-indigo-400" : "bg-indigo-50 text-indigo-600") 
                                  : (isStudyMode ? "text-slate-500 hover:bg-white/5 hover:text-slate-300" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900")
                              )}
                            >
                              <div className={cn(
                                "w-2 h-2 rounded-full flex-shrink-0 transition-all",
                                progress[lesson.id] 
                                  ? "bg-emerald-500" 
                                  : lessonSlug === (lesson.slug || lesson.id) ? "bg-indigo-600 ring-4 ring-indigo-600/20" : "bg-slate-200 group-hover/item:bg-slate-400"
                              )} />
                              <span className="text-xs font-semibold truncate leading-tight">{lesson.title}</span>
                              {progress[lesson.id] && <CheckCircle className="w-3 h-3 text-emerald-500 absolute right-2" />}
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        </aside>
        )}

        {/* Main Content Area */}
        <main className={cn(
          "flex-1 overflow-y-auto transition-colors duration-500",
          isStudyMode ? "bg-slate-950" : "bg-white"
        )}>
          <div className={['lesson', 'unit'].includes(viewLevel) ? '' : 'max-w-4xl mx-auto px-4 py-6 md:px-8 md:py-12 space-y-8'}>
            {(selectedLesson || selectedModule || selectedSubCourse || viewLevel === 'course') ? (
              <>
                {/* ── New Mobile-First Lesson View ── */}
                {['lesson', 'unit'].includes(viewLevel) && (selectedLesson || selectedModule) && (
                  <ModuleViewer
                    lesson={selectedLesson}
                    module={selectedModule}
                    subCourse={selectedSubCourse}
                    course={course}
                    allLessons={
                      viewLevel === 'unit' && selectedModule 
                        ? selectedModule.lessons.map((l: any) => ({
                            lesson: l,
                            module: selectedModule,
                            subCourse: selectedSubCourse
                          }))
                        : allLessons.map((l: any) => ({
                            lesson: l,
                            module: allModules.find(m => m.lessons.some((ll: any) => ll.id === l.id)),
                            subCourse: subCourses.find(sc => sc.modules.some((m: any) => m.lessons.some((ll: any) => ll.id === l.id))) || null
                          }))
                    }
                    onBack={handleSmartBack}
                    onLessonSelect={(l, m, sc) => navigate(getLessonPath(sc, m, l))}
                    isCompleted={selectedLesson ? !!progress[selectedLesson.id] : false}
                    onComplete={selectedLesson ? (score) => toggleLessonCompletion(selectedLesson.id, score) : undefined}
                    permissions={permissions}
                    progress={progress}
                  />
                )}
                {!['lesson', 'unit'].includes(viewLevel) && (viewLevel === 'course' || viewLevel === 'subcourse') && (
                  <HeroSection />
                )}

                {viewLevel === 'course' && (
                  <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center gap-1 p-1 bg-slate-50 border border-slate-100 rounded-2xl w-fit flex-row-reverse">
                      {[
                        { id: 'syllabus', label: 'الخطة الدراسية', icon: Book },
                        { id: 'leaderboard', label: 'لوحة المتصدرين', icon: Trophy }
                      ].map((tab: any) => (
                        <button
                          key={tab.id}
                          onClick={() => setCourseActiveTab(tab.id as any)}
                          className={cn(
                            "flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                            courseActiveTab === tab.id ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200" : "text-slate-400 hover:text-slate-600"
                          )}
                        >
                          <tab.icon className="w-3.5 h-3.5" />
                          <span>{tab.label}</span>
                        </button>
                      ))}
                    </div>

                    <AnimatePresence mode="wait">
                      {courseActiveTab === 'syllabus' ? (
                        <motion.div 
                          key="syllabus"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="space-y-12"
                        >
                          {/* Sub-courses Collection - Grid view for many subcourses */}
                          {subCourses.length > 5 && (
                            <section className="space-y-6">
                              <div className="flex items-center justify-between">
                                <h3 className="text-2xl font-black text-slate-900">مسارات التعلم</h3>
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{subCourses.length} مسارات</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {subCourses.map((sc) => {
                                  const totalLessons = sc.modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0);
                                  const completedLessons = sc.modules.reduce((acc: number, m: any) => acc + m.lessons.filter((l: any) => progress[l.id]).length, 0);
                                  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
                                  
                                  return (
                                    <Link 
                                      key={sc.id} 
                                      to={getSubCoursePath(sc)}
                                      className="group bg-white p-8 rounded-[2rem] border border-slate-200 hover:border-indigo-200 transition-all shadow-sm hover:shadow-xl hover:shadow-indigo-100/50 flex flex-col gap-6"
                                    >
                                      <div className="flex items-start justify-between">
                                        <SubcourseImage sc={sc} />
                                        <div className="flex flex-col items-end">
                                          <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest bg-indigo-50 px-3 py-1 rounded-full">وحدة</span>
                                        </div>
                                      </div>
                                      
                                      <div className="flex flex-col flex-grow space-y-2">
                                        <h4 className="text-xl font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight text-right">{sc.title}</h4>
                                        <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed text-right">{sc.metadata?.description || `استكشف ${sc.title} واتقن المفاهيم الأساسية.`}</p>
                                      </div>

                                      <div className="mt-auto space-y-4">
                                        <div className="flex justify-between items-center text-xs font-bold flex-row-reverse">
                                          <span className="text-slate-400 uppercase tracking-widest">{totalLessons} دروس</span>
                                          <span className="text-indigo-600">{progressPercent}%</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                          <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: `${progressPercent}%` }}
                                            className="h-full bg-indigo-600 rounded-full"
                                          />
                                        </div>
                                      </div>
                                    </Link>
                                  );
                                })}
                              </div>
                            </section>
                          )}

                          {/* Tabbed View for Sub-courses (up to 5 items, e.g. Parts, Semesters) */}
                          {subCourses.length >= 2 && subCourses.length <= 5 && (
                            <section className="space-y-8">
                              <div className="flex bg-slate-100 p-2 rounded-2xl border border-slate-200 gap-2">
                                {subCourses.map((sc) => (
                                  <button
                                    key={sc.id}
                                    onClick={() => setActiveCurriculumTab(sc.id)}
                                    className={cn(
                                      "flex-1 py-4 rounded-xl text-sm font-black transition-all",
                                      activeCurriculumTab === sc.id
                                        ? "bg-white text-indigo-600 shadow-lg shadow-slate-200 ring-1 ring-slate-200"
                                        : "text-slate-500 hover:text-slate-700 hover:bg-slate-50/50"
                                    )}
                                  >
                                    {sc.title}
                                  </button>
                                ))}
                              </div>

                              <div className="space-y-6">
                                {(() => {
                                  const activeSc = subCourses.find(sc => sc.id === activeCurriculumTab);
                                  if (!activeSc) return null;
                                  
                                  return (
                                    <>
                                      {activeSc.img_url && (
                                        <div className="relative h-48 rounded-[2rem] overflow-hidden shadow-lg border border-slate-200 mb-8">
                                          <img 
                                            src={resolveUrl(activeSc.img_url)} 
                                            alt={activeSc.title}
                                            className="w-full h-full object-cover"
                                            referrerPolicy="no-referrer"
                                          />
                                          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent flex items-bottom p-6 flex-col justify-end text-right">
                                            <h4 className="text-xl font-black text-white">{activeSc.title}</h4>
                                          </div>
                                        </div>
                                      )}
                                      
                                      {activeSc.modules.map((module: any, mIdx: number) => {
                                        const completionPercentage = Math.round((module.lessons.filter((l: any) => progress[l.id]).length / (module.lessons.length || 1)) * 100);
                                        const isCompleted = completionPercentage === 100;
                                        
                                        return (
                                          <div 
                                            key={module.id} 
                                            className={cn(
                                              "relative overflow-hidden bg-white rounded-[2rem] p-6 pr-8 border transition-all duration-300 shadow-sm hover:shadow-xl group cursor-pointer flex flex-col gap-4",
                                              isCompleted ? "border-emerald-200 hover:border-emerald-400" : "border-slate-200 hover:border-indigo-300"
                                            )}
                                            onClick={() => {
                                              setActiveModuleId(module.id);
                                              const firstLesson = module.lessons[0];
                                              if (firstLesson) navigate(getLessonPath(activeSc, module, firstLesson));
                                            }}
                                          >
                                            <div className="flex items-center justify-between gap-4 flex-row-reverse">
                                              <div className="flex items-center gap-6 flex-row-reverse w-full">
                                                <div className={cn(
                                                  "w-16 h-16 rounded-2xl flex items-center justify-center font-black shadow-inner border group-hover:scale-110 transition-transform shrink-0 text-xl",
                                                  isCompleted ? "bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-600 border-emerald-200" : "bg-gradient-to-br from-indigo-50 to-slate-50 text-indigo-600 border-indigo-100"
                                                )}>
                                                  {isCompleted ? <CheckCircle className="w-8 h-8" /> : String(mIdx + 1).padStart(2, '0')}
                                                </div>
                                                <div className="space-y-2 text-right flex-1">
                                                  <h4 className={cn(
                                                    "font-extrabold text-lg transition-colors leading-tight line-clamp-2",
                                                    isCompleted ? "text-emerald-950 group-hover:text-emerald-700" : "text-slate-900 group-hover:text-indigo-600"
                                                  )}>{module.title}</h4>
                                                  <div className="flex items-center gap-3 flex-row-reverse flex-wrap">
                                                    <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full flex items-center gap-1 flex-row-reverse">
                                                      <List className="w-3 h-3" /> {module.lessons.length} دروس
                                                    </span>
                                                    {completionPercentage > 0 && !isCompleted && (
                                                      <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                                                        جاري التعلم {completionPercentage}%
                                                      </span>
                                                    )}
                                                    {isCompleted && (
                                                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 flex-row-reverse">
                                                        <Sparkles className="w-3 h-3" /> مكتمل
                                                      </span>
                                                    )}
                                                  </div>
                                                </div>
                                              </div>
                                              <div className={cn(
                                                "p-3 rounded-xl shadow-sm transition-all shrink-0",
                                                isCompleted ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white" : "bg-slate-50 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white"
                                              )}>
                                                <ChevronRight className="w-6 h-6 rotate-180" />
                                              </div>
                                            </div>
                                            
                                            {/* Progress Bar */}
                                            {completionPercentage > 0 && (
                                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                                                <div 
                                                  className={cn("h-full transition-all duration-1000", isCompleted ? "bg-emerald-500" : "bg-indigo-600")}
                                                  style={{ width: `${completionPercentage}%` }}
                                                />
                                              </div>
                                            )}
                                            
                                            {/* Per-lesson progress icons */}
                                            <div className="flex flex-wrap gap-1.5 mt-2 flex-row-reverse">
                                              {module.lessons.map((l: any, lIdx: number) => {
                                                const done = !!progress[l.id];
                                                return (
                                                  <div 
                                                    key={l.id} 
                                                    className={cn(
                                                      "flex items-center justify-center transition-all",
                                                      done ? "text-emerald-500" : "text-slate-300"
                                                    )}
                                                    title={`${l.title} ${done ? '✓' : ''}`}
                                                  >
                                                    {done ? <CheckCircle className="w-4 h-4" /> : <Circle className="w-3.5 h-3.5" />}
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </>
                                  );
                                })()}
                              </div>
                            </section>
                          )}

                          {/* Direct Modules (if any) */}
                          {directModules.length > 0 && (
                            <section className="space-y-6">
                              <div className="flex items-center justify-between flex-row-reverse text-right">
                                <h3 className="text-2xl font-black text-slate-900">الوحدات التعليمية</h3>
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{directModules.length} وحدات</span>
                              </div>
                              <div className="grid gap-4">
                                {directModules.map((module, mIdx) => {
                                  const completionPercentage = Math.round((module.lessons.filter((l: any) => progress[l.id]).length / (module.lessons.length || 1)) * 100);
                                  const isCompleted = completionPercentage === 100;

                                  return (
                                    <div 
                                      key={module.id} 
                                      className={cn(
                                        "relative overflow-hidden bg-white rounded-[2rem] p-6 pr-8 border transition-all duration-300 shadow-sm hover:shadow-xl group cursor-pointer flex flex-col gap-4",
                                        isCompleted ? "border-emerald-200 hover:border-emerald-400" : "border-slate-200 hover:border-indigo-300"
                                      )}
                                      onClick={() => {
                                        setActiveModuleId(module.id);
                                        const firstLesson = module.lessons[0];
                                        if (firstLesson) navigate(getLessonPath(null, module, firstLesson));
                                      }}
                                    >
                                      <div className="flex items-center justify-between gap-4 flex-row-reverse">
                                        <div className="flex items-center gap-6 flex-row-reverse w-full">
                                          <div className={cn(
                                            "w-16 h-16 rounded-2xl flex items-center justify-center font-black shadow-inner border group-hover:scale-110 transition-transform shrink-0 text-xl",
                                            isCompleted ? "bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-600 border-emerald-200" : "bg-gradient-to-br from-indigo-50 to-slate-50 text-indigo-600 border-indigo-100"
                                          )}>
                                            {isCompleted ? <CheckCircle className="w-8 h-8" /> : String(mIdx + 1).padStart(2, '0')}
                                          </div>
                                          <div className="space-y-2 text-right flex-1">
                                            <h4 className={cn(
                                              "font-extrabold text-lg transition-colors leading-tight line-clamp-2",
                                              isCompleted ? "text-emerald-950 group-hover:text-emerald-700" : "text-slate-900 group-hover:text-indigo-600"
                                            )}>{module.title}</h4>
                                            <div className="flex items-center gap-3 flex-row-reverse flex-wrap">
                                              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full flex items-center gap-1 flex-row-reverse">
                                                <List className="w-3 h-3" /> {module.lessons.length} دروس
                                              </span>
                                              {completionPercentage > 0 && !isCompleted && (
                                                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                                                  جاري التعلم {completionPercentage}%
                                                </span>
                                              )}
                                              {isCompleted && (
                                                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 flex-row-reverse">
                                                  <Sparkles className="w-3 h-3" /> مكتمل
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                        <div className={cn(
                                          "p-3 rounded-xl shadow-sm transition-all shrink-0",
                                          isCompleted ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white" : "bg-slate-50 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white"
                                        )}>
                                          <ChevronRight className="w-6 h-6 rotate-180" />
                                        </div>
                                      </div>
                                      
                                      {/* Progress Bar */}
                                      {completionPercentage > 0 && (
                                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                                          <div 
                                            className={cn("h-full transition-all duration-1000", isCompleted ? "bg-emerald-500" : "bg-indigo-600")}
                                            style={{ width: `${completionPercentage}%` }}
                                          />
                                        </div>
                                      )}
                                      
                                      {/* Per-lesson progress icons */}
                                      <div className="flex flex-wrap gap-1.5 mt-2 flex-row-reverse">
                                        {module.lessons.map((l: any, lIdx: number) => {
                                          const done = !!progress[l.id];
                                          return (
                                            <div 
                                              key={l.id} 
                                              className={cn(
                                                "flex items-center justify-center transition-all",
                                                done ? "text-emerald-500" : "text-slate-300"
                                              )}
                                              title={`${l.title} ${done ? '✓' : ''}`}
                                            >
                                              {done ? <CheckCircle className="w-4 h-4" /> : <Circle className="w-3.5 h-3.5" />}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          )}
                        </motion.div>
                      ) : (
                        <motion.div 
                          key="leaderboard"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <CourseLeaderboard courseId={course?.id} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {!['course', 'lesson', 'unit'].includes(viewLevel) && (
                  <div className="space-y-6">

                    {viewLevel === 'lesson' && (
                      <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-2 flex-wrap flex-row-reverse">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest",
                                isStudyMode ? "bg-indigo-600/20 text-indigo-400" : "bg-indigo-50 text-indigo-600"
                              )}>
                                {{
                                  course: 'الدورة',
                                  subcourse: 'المسار',
                                  unit: 'الوحدة',
                                  lesson: 'الدرس'
                                }[viewLevel] || viewLevel}
                              </span>
                              {selectedLesson && progress[selectedLesson.id] && (
                                <span className="flex items-center gap-1 bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                                  <CheckCircle className="w-3 h-3" /> مكتمل
                                </span>
                              )}
                            </div>
                            <h2 className={cn(
                              "text-xl sm:text-2xl lg:text-4xl font-black text-right leading-tight",
                              isStudyMode ? "text-white" : "text-slate-900"
                            )}>
                              {selectedLesson?.title || selectedModule?.title || selectedSubCourse?.title}
                            </h2>
                      </div>
                    )}

                    <div className={cn(
                      "tab-bar border mb-6 sm:mb-8 transition-colors duration-500 w-full sm:w-fit",
                      isStudyMode ? "bg-slate-900 border-slate-800" : "bg-slate-50/80 border-slate-200/60"
                    )} dir="rtl">
                       {[
                        { id: 'content', label: 'المحتوى', icon: Book },
                        ...(['unit', 'lesson'].includes(viewLevel) ? [{ id: 'book-questions', label: 'أسئلة الكتاب', icon: HelpCircle }] : []),
                        ...(viewLevel === 'lesson' ? [{ id: 'quiz', label: 'تدريب', icon: HelpCircle }] : []),
                        ...(viewLevel === 'lesson' ? [{ id: 'notes', label: 'ملاحظات', icon: FileText }] : []),
                        ...(isAdmin && ['unit', 'lesson'].includes(viewLevel) ? [{ id: 'manage', label: 'إعدادات', icon: SettingsIcon }] : [])
                      ].map((tab: any) => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id as any)}
                          className={cn(
                            "tab-item",
                            activeTab === tab.id 
                              ? (isStudyMode ? "bg-[var(--brand-ocean)] text-white shadow-lg shadow-sky-900/30" : "bg-[var(--brand-ocean)] text-white shadow-md shadow-sky-200/50") 
                              : (isStudyMode ? "text-slate-500 hover:text-slate-300 hover:bg-white/5" : "text-slate-500 hover:text-slate-700 hover:bg-white/70")
                          )}
                        >
                          <tab.icon className="w-4 h-4" />
                          <span>{tab.label}</span>
                        </button>
                      ))}
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${selectedLesson?.id || selectedModule?.id || selectedSubCourse?.id || course?.id}-${activeTab}`}
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
                        className="markdown-container"
                      >
                        {activeTab === 'content' && (
                          <LearningContent 
                            targetId={selectedLesson?.id || selectedModule?.id || selectedSubCourse?.id || course?.id || ''} 
                            targetType={viewLevel}
                            unitIndex={selectedModule ? allModules.indexOf(selectedModule) : undefined}
                            lessonIndex={selectedLesson && selectedModule ? selectedModule.lessons.findIndex(l => l.id === selectedLesson.id) : undefined}
                            isCompleted={selectedLesson ? !!progress[selectedLesson.id] : false}
                            onComplete={(score) => selectedLesson && toggleLessonCompletion(selectedLesson.id, score)}
                            permissions={permissions}
                            courseId={course?.id}
                            subCourseSlug={subCourseSlug}
                            lessonSlug={lessonSlug}
                            htmlPath={selectedLesson?.metadata?.html_path}
                          />
                        )}

                        {viewLevel === 'subcourse' && activeTab === 'content' && selectedSubCourse?.modules?.length > 0 && (
                          <div className="mt-12 space-y-6 pt-8 border-t-2 border-slate-100">
                            <h3 className="text-2xl font-black text-slate-900 text-right">الوحدات في هذا المسار</h3>
                            <div className="grid gap-4">
                              {selectedSubCourse.modules.map((module: any, mIdx: number) => (
                                <div key={module.id} className="bg-white rounded-3xl p-6 border border-slate-200 hover:border-indigo-300 transition-all shadow-sm hover:shadow-md group cursor-pointer" onClick={() => {
                                      setActiveModuleId(module.id);
                                      const firstLesson = module.lessons?.[0];
                                      if (firstLesson) navigate(getLessonPath(selectedSubCourse, module, firstLesson));
                                    }}>
                                  <div className="flex items-start justify-between gap-4 flex-row-reverse">
                                    <div className="flex gap-4 items-center flex-row-reverse">
                                      <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 font-black shadow-sm group-hover:scale-110 transition-transform">
                                        {mIdx + 1}
                                      </div>
                                      <div className="space-y-1 text-right">
                                        <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{module.title}</h4>
                                        <div className="flex items-center gap-3 flex-row-reverse">
                                          <span className="text-xs font-medium text-slate-500">{module.lessons?.length || 0} دروس</span>
                                          {module.lessons?.length > 0 && (
                                            <>
                                              <div className="w-1 h-1 bg-slate-300 rounded-full" />
                                              <span className="text-xs font-bold text-indigo-600">
                                                منجز {Math.round((module.lessons.filter((l: any) => progress[l.id]).length / module.lessons.length) * 100)}%
                                              </span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-xl shadow-sm group-hover:bg-indigo-600 group-hover:text-white transition-all text-slate-400 group-hover:shadow-md shrink-0">
                                      <ChevronRight className="w-5 h-5 rotate-180" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {viewLevel === 'unit' && activeTab === 'content' && selectedModule?.lessons?.length > 0 && (
                          <div className="mt-12 space-y-6 pt-8 border-t-2 border-slate-100">
                            <h3 className="text-2xl font-black text-slate-900 text-right">دروس هذه الوحدة</h3>
                            <div className="grid gap-4">
                              {selectedModule.lessons.map((lesson: any, lIdx: number) => (
                                <Link 
                                  key={lesson.id}
                                  to={getLessonPath(selectedSubCourse, selectedModule, lesson)}
                                  className="bg-white rounded-3xl p-6 border border-slate-200 hover:border-indigo-300 transition-all shadow-sm hover:shadow-md group flex items-start justify-between gap-4 flex-row-reverse"
                                >
                                  <div className="flex gap-4 items-center flex-row-reverse">
                                    <div className={cn(
                                      "w-14 h-14 rounded-2xl flex items-center justify-center font-black shadow-sm transition-transform group-hover:scale-110",
                                      progress[lesson.id] ? "bg-emerald-100 text-emerald-600" : "bg-indigo-50 text-indigo-600"
                                    )}>
                                      {progress[lesson.id] ? <CheckCircle className="w-6 h-6" /> : lIdx + 1}
                                    </div>
                                    <div className="space-y-1 text-right">
                                      <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{lesson.title}</h4>
                                    </div>
                                  </div>
                                  <div className="p-3 bg-slate-50 rounded-xl shadow-sm group-hover:bg-indigo-600 group-hover:text-white transition-all text-slate-400 group-hover:shadow-md">
                                    <ChevronRight className="w-5 h-5 rotate-180" />
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}

                        {viewLevel === 'lesson' && activeTab === 'quiz' && selectedLesson && <QuizViewer targetId={selectedLesson.id} targetType="lesson" />}
                        {viewLevel === 'lesson' && activeTab === 'book-questions' && selectedLesson && <BookQuestionsViewer targetId={selectedLesson.id} targetType="lesson" />}
                        {viewLevel === 'unit' && activeTab === 'book-questions' && selectedModule && <BookQuestionsViewer targetId={selectedModule.id} targetType="unit" />}
                        {viewLevel === 'lesson' && activeTab === 'notes' && selectedLesson && <NoteSection targetId={selectedLesson.id} targetType="lesson" />}
                        {['unit', 'lesson'].includes(viewLevel) && activeTab === 'manage' && isAdmin && (selectedLesson || selectedModule) && (
                          <div className="space-y-6 sm:space-y-8 animate-slide-up">
                            {/* AI Content Generation Card */}
                            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[var(--brand-ocean)]/20 bg-gradient-to-br from-[var(--brand-navy-deep)] via-[var(--brand-navy-mid)] to-[var(--brand-ocean-deeper)] p-6 sm:p-8 text-white">
                              <div className="absolute top-0 left-0 w-40 h-40 bg-[var(--brand-ocean)]/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
                              <div className="absolute bottom-0 right-0 w-32 h-32 bg-[var(--brand-gold)]/8 rounded-full blur-2xl translate-x-1/4 translate-y-1/4" />
                              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 flex-row-reverse text-right">
                                <div className="flex items-start gap-4 flex-row-reverse">
                                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center shrink-0 border border-white/10">
                                    <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-[var(--brand-gold)]" />
                                  </div>
                                  <div>
                                    <h3 className="text-lg sm:text-xl font-black mb-1">الذكاء الاصطناعي لتوليد المحتوى</h3>
                                    <p className="text-sm text-sky-200/80 leading-relaxed">قم بتوليد اختبارات، شرائح، ألعاب، أو نصوص تفاعلية لهذا {viewLevel === 'lesson' ? 'الدرس' : 'الوحدة'}.</p>
                                  </div>
                                </div>
                                <button 
                                  onClick={() => setShowAIGenerator(true)}
                                  className="bg-white hover:bg-sky-50 text-[var(--brand-navy-deep)] px-6 py-3 rounded-xl font-black shadow-lg shadow-black/20 transition-all flex items-center gap-2 shrink-0 text-sm"
                                >
                                  <Sparkles className="w-5 h-5 text-[var(--brand-ocean)]" />
                                  توليد محتوى
                                </button>
                              </div>
                            </div>
                            
                            {viewLevel === 'lesson' && selectedLesson && (
                              <>
                                <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm">
                                  <div className="flex items-center gap-3 mb-4 flex-row-reverse text-right">
                                    <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center">
                                      <SettingsIcon className="w-5 h-5 text-[var(--brand-ocean)]" />
                                    </div>
                                    <h3 className="text-lg font-black text-slate-900">إعدادات المحرك التكيفي</h3>
                                  </div>
                                  <LessonAdaptiveEditor lessonId={selectedLesson.id} tenantId={activeTenant?.id || ''} />
                                </div>
                                <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm">
                                  <div className="flex items-center gap-3 mb-4 flex-row-reverse text-right">
                                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                                      <HelpCircle className="w-5 h-5 text-amber-600" />
                                    </div>
                                    <h3 className="text-lg font-black text-slate-900">إدارة اختبارات الدرس</h3>
                                  </div>
                                  <QuizManager targetId={selectedLesson.id} targetType="lesson" />
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                )}

                {/* Sticky Mobile Nav Footer */}
                {viewLevel === 'lesson' && (
                  <div className={cn(
                    "flex items-center justify-between py-6 md:py-12 border-t sticky bottom-0 z-10 transition-colors duration-500 flex-row-reverse",
                    isStudyMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
                  )} dir="rtl">
                    <button
                      onClick={() => {
                        const idx = allLessons.findIndex(l => l.id === selectedLesson.id);
                        if (idx > 0) {
                           const prevLesson = allLessons[idx - 1];
                           const prevModule = allModules.find(m => m.lessons.some((l: any) => l.id === prevLesson.id));
                           const prevSubCourse = subCourses.find(sc => sc.modules.some((m: any) => m.id === prevModule?.id));
                           navigate(getLessonPath(prevSubCourse, prevModule, prevLesson));
                        }
                      }}
                      disabled={allLessons.findIndex(l => l.id === selectedLesson?.id) === 0}
                      className={cn(
                        "flex items-center gap-2 disabled:opacity-20 font-bold transition-all p-4 -mr-4 flex-row-reverse",
                        isStudyMode ? "text-slate-400 hover:text-white" : "text-slate-400 hover:text-slate-900"
                      )}
                    >
                      <ChevronLeft className="w-6 h-6 rotate-180" />
                      <span className="text-sm">السابق</span>
                    </button>
                    
                    <button
                      onClick={async () => {
                        if (!user || !selectedLesson || !activeTenant) return;
                        const nextId = await adaptiveEngine.getNextLesson(user.id, selectedLesson.id, activeTenant.id);
                        if (nextId) {
                           const nl = allLessons.find(l => l.id === nextId);
                           const nm = allModules.find(m => m.lessons.some((l: any) => l.id === nextId));
                           const nsc = subCourses.find(sc => sc.modules.some((m: any) => m.id === nm?.id));
                           navigate(getLessonPath(nsc, nm, nl));
                           setActiveTab('content');
                        } else {
                          const idx = allLessons.findIndex(l => l.id === selectedLesson.id);
                          if (idx < allLessons.length - 1) {
                             const nl = allLessons[idx + 1];
                             const nm = allModules.find(m => m.lessons.some((l: any) => l.id === nl.id));
                             const nsc = subCourses.find(sc => sc.modules.some((m: any) => m.id === nm?.id));
                             navigate(getLessonPath(nsc, nm, nl));
                             setActiveTab('content');
                          }
                        }
                      }}
                      disabled={allLessons.findIndex(l => l.id === selectedLesson?.id) === allLessons.length - 1}
                      className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-slate-800 disabled:opacity-20 transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse"
                    >
                      <span>التالي</span>
                      <ChevronRight className="w-5 h-5 rotate-180" />
                    </button>
                  </div>
                )}
              </>
            ) : (
               <div className="py-20 text-center space-y-6">
                  <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center text-indigo-600 mx-auto">
                    <Book className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-900">اختر نقطة البداية</h3>
                  <p className="text-slate-500 max-w-sm mx-auto">حدد وحدة من مخطط الدورة التدريبية لبدء رحلة التعلم الخاصة بك.</p>
                  <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold shadow-xl">
                    عرض المخطط
                  </button>
               </div>
            )}
          </div>
        </main>
      </div>
      
      <AnimatePresence>
        {showAIGenerator && (selectedLesson || selectedModule) && (
          <AILessonGenerator 
            targetId={viewLevel === 'lesson' ? selectedLesson.id : selectedModule.id}
            targetType={viewLevel as 'lesson' | 'unit'}
            onSuccess={() => {
              fetchCourseData();
            }}
            onClose={() => setShowAIGenerator(false)}
          />
        )}
      </AnimatePresence>

      {/* Edit Modal remains identical but visually polished later if needed */}
      <AnimatePresence>
        {isEditModalOpen && editTarget && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
             <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsEditModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
             <div className="relative w-full max-w-lg bg-white rounded-2xl p-8">
                <div className="flex justify-between mb-4">
                   <h3 className="text-xl font-bold">Edit {editTarget.type}</h3>
                   <X className="cursor-pointer" onClick={() => setIsEditModalOpen(false)} />
                </div>
                <form onSubmit={handleSaveEdit} className="space-y-4">
                   <div>
                     <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
                     <input type="text" value={editTarget.data.title || ''} onChange={e => setEditTarget({...editTarget, data: {...editTarget.data, title: e.target.value}})} className="w-full p-2 border rounded border-slate-300" required />
                   </div>
                   {editTarget.type === 'course' && (
                     <>
                       <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                         <textarea value={editTarget.data.description || ''} onChange={e => setEditTarget({...editTarget, data: {...editTarget.data, description: e.target.value}})} className="w-full p-2 border rounded border-slate-300" rows={3} />
                       </div>
                       <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">Image URL</label>
                         <input type="url" value={editTarget.data.img_url || ''} onChange={e => setEditTarget({...editTarget, data: {...editTarget.data, img_url: e.target.value}})} className="w-full p-2 border rounded border-slate-300" />
                       </div>
                       <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Grade</label>
                            <select
                              value={editTarget.data.grade || ''}
                              onChange={e => setEditTarget({...editTarget, data: {...editTarget.data, grade: e.target.value}})}
                              className="w-full p-2 border rounded border-slate-300"
                            >
                              <option value="">Select Grade</option>
                              {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Subject</label>
                            <select
                              value={editTarget.data.subject || ''}
                              onChange={e => setEditTarget({...editTarget, data: {...editTarget.data, subject: e.target.value}})}
                              className="w-full p-2 border rounded border-slate-300"
                            >
                              <option value="">Select Subject</option>
                              {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </div>
                        </div>
                     </>
                   )}
                   <button type="submit" disabled={savingEdit} className="w-full bg-indigo-600 font-bold hover:bg-indigo-700 transition-colors text-white p-3 rounded-xl disabled:opacity-50">
                     {savingEdit ? 'Saving...' : 'Save Changes'}
                   </button>
                </form>
             </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

