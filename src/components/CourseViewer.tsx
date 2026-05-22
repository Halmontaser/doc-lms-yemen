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
      <div className="w-14 h-14 sm:w-20 sm:h-20 bg-gradient-to-br from-indigo-50 to-white rounded-2xl flex items-center justify-center text-indigo-600 group-hover:scale-105 transition-all duration-500 overflow-hidden shrink-0 border border-indigo-100/50 shadow-inner">
        <Layers className="w-6 h-6 sm:w-10 sm:h-10" />
      </div>
    );
  }

  return (
    <div className="relative group/img">
      <img 
        src={resolveUrl(sc.img_url || defaultUrl)} 
        alt={sc.title} 
        className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 shadow-lg border border-white/80 group-hover:scale-105 transition-all duration-500"
        onError={() => setError(true)}
        referrerPolicy="no-referrer"
      />
      <div className="absolute inset-0 rounded-2xl bg-indigo-600/0 group-hover/img:bg-indigo-600/10 transition-colors" />
    </div>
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

  const globalTotalLessons = allLessons.length;
  const globalCompletedLessons = allLessons.filter(l => progress[l.id]).length;
  const globalProgressPercent = globalTotalLessons > 0 ? Math.round((globalCompletedLessons / globalTotalLessons) * 100) : 0;

  const splat = params["*"] || "";
  const parts = splat.split('/').filter(Boolean);
  
  let matchedSubCourse: any = null;
  let matchedModule: any = null;
  let matchedLesson: any = null;

  if (parts.length > 0) {
    matchedSubCourse = subCourses.find(sc => sc.slug === parts[0] || sc.id === parts[0]);
    if (matchedSubCourse) {
      if (parts.length > 1) {
        const uMatch = parts[1].match(/-u(\d+)$/);
        if (uMatch) {
          const uIdx = parseInt(uMatch[1]) - 1;
          matchedModule = matchedSubCourse.modules[uIdx];
        } else {
          matchedModule = matchedSubCourse.modules.find((m: any) => m.slug === parts[1] || m.id === parts[1]);
        }
      }
      if (matchedModule && parts.length > 2) {
        matchedLesson = matchedModule.lessons.find((l: any) => l.slug === parts[2] || l.id === parts[2]);
      }
    } else {
      const uMatch = parts[0].match(/-u(\d+)$/);
      if (uMatch) {
        const uIdx = parseInt(uMatch[1]) - 1;
        matchedModule = directModules[uIdx];
      } else {
        matchedModule = directModules.find(m => m.slug === parts[0] || m.id === parts[0]);
      }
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

    const completedLessons = viewLevel === 'subcourse'
      ? selectedSubCourse?.modules?.reduce((acc: number, m: any) => acc + m.lessons.filter((l: any) => progress[l.id]).length, 0) || 0
      : globalCompletedLessons;

    const totalLessons = viewLevel === 'subcourse'
      ? selectedSubCourse?.modules?.reduce((acc: number, m: any) => acc + m.lessons.length, 0) || 0
      : globalTotalLessons;

    const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    return (
      <div className={cn(
        "rounded-3xl sm:rounded-[2.5rem] p-5 sm:p-8 lg:p-14 relative overflow-hidden shadow-2xl mb-6 sm:mb-12 border min-h-[240px] sm:min-h-[420px] flex flex-col justify-center transition-all duration-700",
        isStudyMode ? "bg-slate-900 border-slate-800" : "bg-gradient-to-br from-[var(--brand-navy-deep)] via-[var(--brand-navy-mid)] to-[var(--brand-navy-deep)] border-slate-800 text-white"
      )}>
        {imageUrl && (
          <div className="absolute inset-0 opacity-30 sm:opacity-40 pointer-events-none">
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
            <div className="absolute inset-0 bg-gradient-to-r from-slate-900/70 via-transparent to-slate-900/70" />
          </div>
        )}
        <div className="relative z-10 space-y-4 sm:space-y-6 text-white text-right">
          {/* Badge - compact on mobile */}
          <div className="flex items-center gap-2 flex-row-reverse">
            <Sparkles className="w-4 h-4 sm:w-6 sm:h-6 text-indigo-400 flex-shrink-0" />
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-indigo-400">
              {viewLevel === 'course' ? 'الدورة الرئيسية' :
               viewLevel === 'subcourse' ? 'مسار التعلم' :
               viewLevel === 'unit' ? 'الوحدة التعليمية' : 'الدرس'}
            </span>
          </div>

          {/* Title - responsive */}
          <motion.h2
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-xl sm:text-2xl lg:text-5xl font-black leading-tight line-clamp-3 sm:line-clamp-none"
          >
            {title}
          </motion.h2>

          {/* Description - hide on very small screens to save space */}
          {description && (viewLevel === 'course' || viewLevel === 'subcourse') && (
            <motion.p
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-slate-300 max-w-2xl text-sm sm:text-lg leading-relaxed hidden sm:block line-clamp-3 sm:line-clamp-none"
            >
              {description}
            </motion.p>
          )}

          {/* Statistics Grid - Inspired by deepseek_html */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6 mt-6 sm:mt-10 flex-row-reverse max-w-3xl">
            {/* Progress Stat */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-6 flex flex-col items-center gap-2 border border-white/10 shadow-lg group hover:bg-white/20 transition-all">
              <div className="relative w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="50%" cy="50%" r="40%" stroke="rgba(255,255,255,0.2)" strokeWidth="4" fill="none" />
                  <motion.circle 
                    cx="50%" cy="50%" r="40%" 
                    stroke="currentColor" 
                    strokeWidth="4" 
                    fill="none" 
                    strokeDasharray="100" 
                    initial={{ strokeDashoffset: 100 }}
                    animate={{ strokeDashoffset: 100 - progressPercent }}
                    strokeLinecap="round"
                    className="text-white transition-all duration-1000"
                  />
                </svg>
                <span className="absolute text-xs sm:text-sm font-black">{progressPercent}%</span>
              </div>
              <span className="text-[10px] sm:text-xs font-bold opacity-80 uppercase tracking-widest">المعدل العام</span>
            </div>

            {/* Units/Lessons Stat */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center gap-1 border border-white/10 shadow-lg group hover:bg-white/20 transition-all">
              <div className="text-xl sm:text-3xl font-black">{completedLessons}/{totalLessons}</div>
              <span className="text-[10px] sm:text-xs font-bold opacity-80 uppercase tracking-widest">درس منجز</span>
            </div>

            {/* Modules Count Stat - Hidden on mobile */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center gap-1 border border-white/10 shadow-lg group hover:bg-white/20 transition-all hidden sm:flex">
              <div className="text-xl sm:text-3xl font-black">{viewLevel === 'subcourse' ? selectedSubCourse.modules.length : allModules.length}</div>
              <span className="text-[10px] sm:text-xs font-bold opacity-80 uppercase tracking-widest">وحدة تعليمية</span>
            </div>
          </div>

          {/* CTA - improved mobile layout */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-4 pt-6 sm:pt-10 flex-row-reverse">
            {/* Action Button */}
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
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 sm:px-8 sm:py-4 rounded-2xl font-bold transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse w-full sm:w-auto justify-center min-h-[48px]"
              >
                <Play className="w-5 h-5 fill-current rotate-180 flex-shrink-0" />
                <span>ابدأ التعلم</span>
              </button>
            )}

            {viewLevel === 'subcourse' && (
              <button
                onClick={() => {
                  const firstModule = selectedSubCourse.modules?.[0];
                  const firstLesson = firstModule?.lessons?.[0];
                  if (firstModule && firstLesson) {
                    navigate(getLessonPath(selectedSubCourse, firstModule, firstLesson));
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 sm:px-8 sm:py-4 rounded-2xl font-bold transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse w-full sm:w-auto justify-center min-h-[48px]"
              >
                <Play className="w-5 h-5 fill-current rotate-180 flex-shrink-0" />
                <span>{completedLessons > 0 ? 'متابعة التعلم' : 'ابدأ التعلم'}</span>
              </button>
            )}

            {isAdmin && (viewLevel === 'lesson' || viewLevel === 'unit') && (
              <button
                onClick={() => setShowAIGenerator(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 sm:px-8 sm:py-4 rounded-2xl font-bold transition-all shadow-xl flex items-center gap-2 flex-row-reverse w-full sm:w-auto justify-center min-h-[48px]"
              >
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <span>توليد محتوى ذكي</span>
              </button>
            )}

            {/* Stats - Compact on mobile */}
            <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-bold text-slate-400 px-2 sm:px-4 flex-row-reverse w-full sm:w-auto">
              <div className="flex items-center gap-2 flex-row-reverse">
                <span className="text-white text-base sm:text-xl font-black">{totalLessons}</span>
                <span className="whitespace-nowrap">درس</span>
              </div>
              <div className="w-px h-6 sm:h-8 bg-slate-800/50 flex-shrink-0" />
              <div className="flex items-center gap-2 flex-row-reverse flex-1 sm:flex-none">
                <div className="flex flex-col items-end sm:items-center">
                  <span className="text-white text-base sm:text-xl font-black">{progressPercent}%</span>
                  <span className="text-[9px] sm:text-xs whitespace-nowrap">مكتمل</span>
                </div>
                {/* Mini progress bar on mobile */}
                <div className="flex-1 sm:hidden h-2 bg-slate-800/50 rounded-full overflow-hidden max-w-[80px]">
                  <div
                    className="h-full bg-indigo-500 rounded-full transition-all duration-1000"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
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

                {(viewLevel === 'course' || viewLevel === 'subcourse') && (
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
                          className="space-y-8"
                        >
                          {/* Sub-courses Tabs - Premium Design under Hero */}
                          {subCourses.length > 1 && (
                            <section className="sticky top-0 z-20 bg-white/80 backdrop-blur-md py-4 -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-slate-100 sm:border-none mb-4">
                              <div className="flex bg-slate-100 p-1.5 rounded-[1.5rem] border border-slate-200 gap-1 overflow-x-auto scrollbar-hide flex-row-reverse">
                                {subCourses.map((sc) => {
                                  const isActive = selectedSubCourse?.id === sc.id || activeCurriculumTab === sc.id;
                                  return (
                                    <Link
                                      key={sc.id}
                                      to={getSubCoursePath(sc)}
                                      className={cn(
                                        "flex-1 min-w-max px-6 py-3 rounded-xl text-xs sm:text-sm font-black transition-all whitespace-nowrap text-center",
                                        isActive
                                          ? "bg-white text-indigo-600 shadow-md ring-1 ring-slate-200"
                                          : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                                      )}
                                      onClick={() => setActiveCurriculumTab(sc.id)}
                                    >
                                      {sc.title}
                                    </Link>
                                  );
                                })}
                              </div>
                            </section>
                          )}

                          {/* Unit List (Modules) - Clean and Direct */}
                          <div className="space-y-6">
                            {(() => {
                              const activeSc = selectedSubCourse || subCourses.find(sc => sc.id === activeCurriculumTab) || subCourses[0] || null;
                              const modulesToShow = activeSc ? activeSc.modules : directModules;
                              
                              if (modulesToShow.length === 0) {
                                return (
                                  <div className="py-20 text-center opacity-50 space-y-4">
                                    <Layers className="w-12 h-12 mx-auto text-slate-300" />
                                    <p className="text-slate-500 font-bold">لا يوجد محتوى في هذا المسار حالياً</p>
                                  </div>
                                );
                              }

                              return (
                                <>
                                  <div className="flex items-center justify-between flex-row-reverse">
                                    <h3 className="text-xl font-black text-slate-900">المحتوى التعليمي</h3>
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{modulesToShow.length} وحدات</span>
                                  </div>

                                  <div className="grid gap-4">
                                    {modulesToShow.map((module: any, mIdx: number) => {
                                      const completionPercentage = Math.round((module.lessons.filter((l: any) => progress[l.id]).length / (module.lessons.length || 1)) * 100);
                                      const isCompleted = completionPercentage === 100;
                                      const unitId = `${courseSlug}-u${mIdx + 1}`;
                                      const unitPath = activeSc 
                                        ? `${basePath}/${courseSlug}/${activeSc.slug || activeSc.id}/${unitId}`
                                        : `${basePath}/${courseSlug}/${unitId}`;

                                      return (
                                        <Link
                                          key={module.id}
                                          to={unitPath}
                                          className={cn(
                                            "relative overflow-hidden bg-white rounded-[2rem] p-4 sm:p-6 border transition-all duration-300 shadow-sm hover:shadow-xl hover:-translate-y-1 group cursor-pointer flex flex-row-reverse items-center gap-4 sm:gap-6",
                                            isCompleted ? "border-emerald-200 hover:border-emerald-400" : "border-slate-200 hover:border-indigo-300"
                                          )}
                                          onClick={() => setActiveModuleId(module.id)}
                                        >
                                          {/* Icon/Index */}
                                          <div className={cn(
                                            "w-14 h-14 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center font-black shadow-inner border group-hover:scale-105 transition-transform shrink-0 text-lg sm:text-2xl relative",
                                            isCompleted ? "bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-600 border-emerald-200" : "bg-gradient-to-br from-indigo-50 to-slate-50 text-indigo-600 border-indigo-100"
                                          )}>
                                            {isCompleted ? <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10" /> : String(mIdx + 1).padStart(2, '0')}
                                            <div className={cn(
                                              "absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-white",
                                              isCompleted ? "bg-emerald-500" : completionPercentage > 0 ? "bg-indigo-500 animate-pulse" : "bg-slate-300"
                                            )} />
                                          </div>

                                          {/* Content */}
                                          <div className="flex flex-col flex-grow text-right space-y-2 min-w-0">
                                            <div className="flex flex-col gap-1">
                                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{unitId.toUpperCase()} • وحدة تعليمية</span>
                                              <h4 className={cn(
                                                "font-black text-base sm:text-xl transition-colors leading-tight line-clamp-2",
                                                isCompleted ? "text-emerald-950 group-hover:text-emerald-700" : "text-slate-900 group-hover:text-indigo-600"
                                              )}>{module.title}</h4>
                                            </div>

                                            <div className="flex items-center gap-3 flex-row-reverse flex-wrap">
                                              <span className="text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1 rounded-full flex items-center gap-1.5 flex-row-reverse border border-slate-100">
                                                <List className="w-3.5 h-3.5" /> {module.lessons.length} دروس
                                              </span>
                                              {completionPercentage > 0 && !isCompleted && (
                                                <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
                                                  منجز {completionPercentage}%
                                                </span>
                                              )}
                                              {isCompleted && (
                                                <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1.5 flex-row-reverse border border-emerald-100">
                                                  <Sparkles className="w-3.5 h-3.5" /> مكتمل
                                                </span>
                                              )}
                                            </div>

                                            {/* Progress Bar */}
                                            <div className="w-full h-1.5 sm:h-2 bg-slate-100 rounded-full overflow-hidden mt-1">
                                              <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${completionPercentage}%` }}
                                                className={cn("h-full transition-all duration-1000", isCompleted ? "bg-emerald-500" : "bg-indigo-600")}
                                              />
                                            </div>
                                          </div>

                                          {/* Action Arrow */}
                                          <div className={cn(
                                            "p-2 sm:p-4 rounded-2xl shadow-sm transition-all shrink-0 border",
                                            isCompleted ? "bg-emerald-50 text-emerald-600 border-emerald-100 group-hover:bg-emerald-500 group-hover:text-white" : "bg-slate-50 text-slate-400 border-slate-100 group-hover:bg-indigo-600 group-hover:text-white"
                                          )}>
                                            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 rotate-180" />
                                          </div>
                                        </Link>
                                      );
                                    })}
                                  </div>
                                </>
                              );
                            })()}
                          </div>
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

                {/* Legacy Content Rendering Removed - Handled by ModuleViewer or Syllabus Tab */}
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

        {/* Resume FAB - Best UX Skill: Quick Resume */}
        <AnimatePresence>
          {globalProgressPercent > 0 && globalProgressPercent < 100 && viewLevel !== 'lesson' && (
            <motion.button
              initial={{ y: 100, opacity: 0, x: '-50%' }}
              animate={{ y: 0, opacity: 1, x: '-50%' }}
              exit={{ y: 100, opacity: 0, x: '-50%' }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                const nextLesson = allLessons.find(l => !progress[l.id]);
                if (nextLesson) {
                  const module = allModules.find(m => m.lessons.some((l: any) => l.id === nextLesson.id));
                  const sc = subCourses.find(sc => sc.modules.some((m: any) => m.id === module?.id));
                  navigate(getLessonPath(sc, module, nextLesson));
                }
              }}
              className="fixed bottom-6 sm:bottom-10 left-1/2 z-50 bg-indigo-600 text-white px-6 sm:px-10 py-3 sm:py-5 rounded-full font-black shadow-[0_20px_50px_rgba(79,70,229,0.4)] flex items-center gap-3 border border-indigo-400/30 backdrop-blur-sm group"
            >
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-white/20 rounded-full flex items-center justify-center group-hover:bg-white/30 transition-colors">
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current rotate-180" />
              </div>
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[10px] sm:text-xs opacity-80 font-bold uppercase tracking-widest">متابعة التعلم</span>
                <span className="text-sm sm:text-lg">{globalProgressPercent}% منجز</span>
              </div>
            </motion.button>
          )}
        </AnimatePresence>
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

