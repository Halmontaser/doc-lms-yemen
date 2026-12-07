import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { GifLoader } from './GifLoader';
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
  List,
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Zap,
  Star,
  Compass,
  Puzzle,
  Globe,
  Atom,
  Calculator,
  Palette,
  Brain,
  Rocket
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { KID_COLORS, GRADE_EMOJI, SUBJECT_EMOJI, CELEBRATION_EMOJIS, bounceSpring, staggerDelay } from '../lib/kidTheme';
import { LearningContent } from './LearningContent';
import { resolveUrl } from '../lib/r2';
import { CourseLeaderboard } from './CourseLeaderboard';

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

  const availableGrades = useMemo(() => {
    const grades = [...new Set(subCourses.map(sc => sc.metadata?.grade).filter(Boolean))];
    return grades.sort((a: number, b: number) => a - b).map(g => `Grade ${g}`);
  }, [subCourses]);

  const availableSubjects = useMemo(() => {
    const subjects = [...new Set(subCourses.map(sc => sc.metadata?.subject).filter(Boolean))];
    return subjects.sort();
  }, [subCourses]);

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

  // Dynamic unit icons — rotates through fun icon set per module index
  const UNIT_ICONS = [Compass, Puzzle, Brain, Atom, Calculator, Globe, Palette, Rocket, Zap, Star, BookOpen, Sparkles];
  const getUnitIcon = (idx: number) => UNIT_ICONS[idx % UNIT_ICONS.length];

  const HeroSection = () => {
    const title = selectedLesson?.title || selectedModule?.title || selectedSubCourse?.title || course?.title;
    const description = selectedLesson?.metadata?.description || selectedModule?.metadata?.description || selectedSubCourse?.metadata?.description || selectedSubCourse?.description || course?.description;
    const imageUrl = selectedSubCourse?.img_url || course?.img_url;

    if (viewLevel === 'lesson' && isStudyMode) return null;

    const completedLessons = viewLevel === 'subcourse'
      ? selectedSubCourse?.modules?.reduce((acc: number, m: any) => acc + m.lessons.filter((l: any) => progress[l.id]).length, 0) || 0
      : globalCompletedLessons;

    const totalLessons = viewLevel === 'subcourse'
      ? selectedSubCourse?.modules?.reduce((acc: number, m: any) => acc + m.lessons.length, 0) || 0
      : globalTotalLessons;

    const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    const subjectEmoji = SUBJECT_EMOJI[title] || '📚';
    const isSubcourse = viewLevel === 'subcourse';

    return (
      <div className={cn(
        "rounded-3xl sm:rounded-[3rem] p-5 sm:p-8 lg:p-12 relative overflow-hidden shadow-2xl mb-6 sm:mb-10 border transition-all duration-700",
        isSubcourse ? "min-h-[200px] sm:min-h-[320px]" : "min-h-[240px] sm:min-h-[420px]",
        isStudyMode 
          ? "bg-slate-900 border-slate-800" 
          : "bg-gradient-to-br from-indigo-950 via-violet-950 to-purple-950 border-indigo-800/50 text-white"
      )}>
        {/* Animated floating shapes in background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            animate={{ y: [-20, 20, -20], rotate: [0, 10, 0] }}
            transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
            className="absolute -top-10 -left-10 w-40 h-40 rounded-full bg-indigo-500/10 blur-3xl"
          />
          <motion.div
            animate={{ y: [20, -20, 20], rotate: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
            className="absolute -bottom-10 -right-10 w-48 h-48 rounded-full bg-violet-500/10 blur-3xl"
          />
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
            className="absolute top-1/2 left-1/2 w-32 h-32 rounded-full bg-purple-500/5 blur-3xl"
          />
        </div>

        {imageUrl && (
          <div className="absolute inset-0 opacity-20 sm:opacity-30 pointer-events-none">
            <img src={resolveUrl(imageUrl)} alt={title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/80 via-indigo-950/60 to-indigo-950/90" />
          </div>
        )}

        <div className="relative z-10 space-y-3 sm:space-y-5 text-white text-right">
          {/* Badge row with emoji */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 flex-row-reverse flex-wrap"
          >
            <span className="text-2xl sm:text-3xl">{subjectEmoji}</span>
            <span className="px-3 py-1.5 bg-white/10 backdrop-blur-md rounded-full text-[10px] sm:text-xs font-black text-indigo-300 border border-white/10">
              {viewLevel === 'course' ? '📋 الدورة الرئيسية' :
               viewLevel === 'subcourse' ? '🎯 مسار التعلم' :
               viewLevel === 'unit' ? '📦 الوحدة التعليمية' : '📖 الدرس'}
            </span>
          </motion.div>

          {/* Title */}
          <motion.h2
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className={cn(
              "font-black leading-tight",
              isSubcourse ? "text-xl sm:text-3xl lg:text-4xl" : "text-xl sm:text-2xl lg:text-5xl"
            )}
          >
            {title}
          </motion.h2>

          {/* Description */}
          {description && (viewLevel === 'course' || viewLevel === 'subcourse') && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-indigo-200/70 max-w-2xl text-xs sm:text-base leading-relaxed line-clamp-2 sm:line-clamp-none"
            >
              {description}
            </motion.p>
          )}

          {/* Stats row — compact for subcourse, full for course */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className={cn(
              "flex flex-wrap items-center gap-3 sm:gap-5 flex-row-reverse",
              isSubcourse ? "mt-3 sm:mt-6" : "mt-5 sm:mt-8"
            )}
          >
            {/* Progress ring */}
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 sm:px-5 sm:py-4 border border-white/10">
              <div className="relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="50%" cy="50%" r="40%" stroke="rgba(255,255,255,0.15)" strokeWidth="3" fill="none" />
                  <motion.circle 
                    cx="50%" cy="50%" r="40%" stroke="#818cf8" strokeWidth="3" fill="none"
                    strokeLinecap="round"
                    initial={{ strokeDashoffset: 251 }}
                    animate={{ strokeDashoffset: 251 - (251 * progressPercent / 100) }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                  />
                </svg>
                <span className="absolute text-[10px] sm:text-xs font-black">{progressPercent}%</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-base sm:text-xl font-black">{completedLessons}/{totalLessons}</span>
                <span className="text-[9px] sm:text-[10px] font-bold text-indigo-300">درس مكتمل</span>
              </div>
            </div>

            {/* Modules count */}
            {isSubcourse && selectedSubCourse?.modules && (
              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 sm:px-5 sm:py-4 border border-white/10">
                <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-400" />
                <div className="flex flex-col items-end">
                  <span className="text-base sm:text-xl font-black">{selectedSubCourse.modules.length}</span>
                  <span className="text-[9px] sm:text-[10px] font-bold text-indigo-300">وحدة</span>
                </div>
              </div>
            )}

            {/* CTA Button */}
            {(viewLevel === 'course' || viewLevel === 'subcourse') && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  if (viewLevel === 'subcourse') {
                    const fm = selectedSubCourse?.modules?.[0];
                    const fl = fm?.lessons?.[0];
                    if (fm && fl) navigate(getLessonPath(selectedSubCourse, fm, fl));
                  } else {
                    const fl = allLessons[0];
                    if (fl) {
                      const m = allModules.find(m2 => m2.lessons.some((l2: any) => l2.id === fl.id));
                      const sc = subCourses.find(s2 => s2.modules.some((m2: any) => m2.id === m?.id));
                      navigate(getLessonPath(sc, m, fl));
                    }
                  }
                }}
                className="bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 text-white px-5 py-3 sm:px-7 sm:py-3.5 rounded-2xl font-bold transition-all shadow-xl shadow-indigo-900/40 flex items-center gap-2 flex-row-reverse min-h-[48px]"
              >
                <Rocket className="w-5 h-5" />
                <span className="text-sm sm:text-base">ابدأ الآن 🚀</span>
              </motion.button>
            )}
          </motion.div>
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
      <GifLoader size="lg" label="جاري تحميل المنهج..." className="py-20" />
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

      <div className={cn("flex-1 flex overflow-hidden lg:max-w-screen-2xl lg:mx-auto lg:w-full", ['lesson', 'unit', 'subcourse'].includes(viewLevel) && 'flex-col')}>
        {/* Desktop Sidebar - hidden in lesson/unit/subcourse views — tabs handle navigation */}
        {!['lesson', 'unit', 'subcourse'].includes(viewLevel) && (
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
            {/* Subcourses selector inside sidebar */}
            {subCourses.length > 0 && (
              <div className="px-2 space-y-2">
                <span className={cn(
                  "text-[10px] font-bold uppercase tracking-widest px-2 text-right block",
                  isStudyMode ? "text-slate-500" : "text-slate-400"
                )}>مسارات التعلم</span>
                <div className="flex flex-col gap-1">
                  {subCourses.map((sc, idx) => {
                    const scCompleted = sc.modules?.every((m: any) => m.lessons?.every((l: any) => progress[l.id]));
                    const scProgress = sc.modules?.length ? Math.round(
                      (sc.modules.flatMap((m: any) => m.lessons || []).filter((l: any) => progress[l.id]).length /
                      (sc.modules.flatMap((m: any) => m.lessons || []).length || 1)) * 100
                    ) : 0;
                    const isActive = activeSubCourseId === sc.id;
                    
                    return (
                      <Link
                        key={sc.id}
                        to={getSubCoursePath(sc)}
                        className={cn(
                          "px-4 py-3 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-3 relative overflow-hidden group",
                          isActive 
                            ? "bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-900/30" 
                            : isStudyMode 
                              ? "hover:bg-white/10 text-slate-400" 
                              : "hover:bg-slate-50 text-slate-600 hover:shadow-sm"
                        )}
                      >
                        {/* Progress bar on hover */}
                        {!isActive && scProgress > 0 && (
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${scProgress}%` }}
                            className={cn(
                              "absolute inset-0 rounded-xl opacity-10 transition-opacity",
                              isStudyMode ? "bg-emerald-400" : "bg-emerald-400"
                            )}
                          />
                        )}
                        <motion.div 
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center transition-all shrink-0",
                            isActive 
                              ? "bg-white/20" 
                              : isStudyMode 
                                ? "bg-slate-800 group-hover:bg-slate-700" 
                                : "bg-indigo-50 group-hover:bg-indigo-100"
                          )}
                          whileTap={{ scale: 0.9 }}
                        >
                          {scCompleted ? (
                            <CheckCircle className={cn("w-4 h-4", isActive ? "text-white" : "text-emerald-500")} />
                          ) : (
                            <GraduationCap className={cn("w-4 h-4", isActive ? "text-white" : "text-indigo-500")} />
                          )}
                        </motion.div>
                        <div className="flex flex-col min-w-0 flex-1 text-right relative z-10">
                          <span className="truncate">{sc.title}</span>
                          {scProgress > 0 && !isActive && (
                            <span className="text-[9px] font-bold text-emerald-500">{scProgress}%</span>
                          )}
                        </div>
                        {isActive && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center"
                          >
                            <ChevronLeft className="w-3 h-3 text-white" />
                          </motion.div>
                        )}
                      </Link>
                    );
                  })}
                  {directModules.length > 0 && (
                     <Link
                      to={`${basePath}/${courseSlug}`}
                      className={cn(
                        "px-4 py-3 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-3",
                        !activeSubCourseId 
                          ? "bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-900/30" 
                          : isStudyMode ? "hover:bg-white/10 text-slate-400" : "hover:bg-slate-50 text-slate-600"
                      )}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                        !activeSubCourseId ? "bg-white/20" : "bg-indigo-50"
                      )}>
                        <Book className="w-4 h-4" />
                      </div>
                      <span>الوحدات الرئيسية</span>
                    </Link>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {(activeSubCourseId ? subCourses.find(sc => sc.id === activeSubCourseId)?.modules : directModules)?.map((module: any, mIdx: number) => {
                const moduleCompleted = module.lessons.every((l: any) => progress[l.id]);
                const moduleProgress = Math.round((module.lessons.filter((l: any) => progress[l.id]).length / (module.lessons.length || 1)) * 100);
                
                return (
                <div key={module.id} className="group/mod">
                  <button 
                    onClick={() => setActiveModuleId(activeModuleId === module.id ? null : module.id)}
                    className={cn(
                      "w-full p-3 flex items-center justify-between text-left transition-all duration-300 rounded-xl mx-2 w-[calc(100%-16px)] relative overflow-hidden",
                      activeModuleId === module.id 
                        ? (isStudyMode ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/30" : "bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-lg shadow-slate-900/20") 
                        : (isStudyMode ? "hover:bg-white/5 text-slate-300" : "hover:bg-slate-100 text-slate-900")
                    )}
                  >
                    {/* Progress bar background */}
                    {moduleProgress > 0 && activeModuleId !== module.id && (
                      <div className={cn(
                        "absolute inset-0 rounded-xl transition-all",
                        isStudyMode ? "bg-emerald-500/10" : "bg-emerald-50"
                      )} style={{ width: `${moduleProgress}%` }} />
                    )}
                    <div className="flex items-center gap-3 overflow-hidden relative z-10">
                      <div className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition-all duration-300",
                        activeModuleId === module.id 
                          ? "bg-white/20 text-white" 
                          : moduleCompleted 
                            ? "bg-emerald-100 text-emerald-600" 
                            : "bg-indigo-50 text-indigo-600 group-hover/mod:scale-105"
                      )}>
                        {moduleCompleted ? <CheckCircle className="w-4 h-4" /> : mIdx + 1}
                      </div>
                      <span className="text-sm font-bold truncate">{module.title}</span>
                    </div>
                    <div className="flex items-center gap-2 relative z-10">
                      {moduleCompleted && activeModuleId !== module.id && (
                        <Star className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded-md transition-all",
                        activeModuleId === module.id ? "bg-white/20" : isStudyMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"
                      )}>
                        {module.lessons.length}
                      </span>
                      <ChevronDown className={cn(
                        "w-4 h-4 transition-transform duration-300",
                        activeModuleId === module.id ? "rotate-180" : "opacity-40"
                      )} />
                    </div>
                  </button>
                  <AnimatePresence>
                    {activeModuleId === module.id && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }} 
                        animate={{ height: 'auto', opacity: 1 }} 
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="overflow-hidden mt-1 px-3"
                      >
                        <div className={cn(
                          "py-2 space-y-1 border-l-2 ml-4",
                          isStudyMode ? "border-slate-800" : "border-indigo-100"
                        )}>
                          {module.lessons.map((lesson: any, lIdx: number) => {
                            const isActive = lessonSlug === (lesson.slug || lesson.id);
                            const isDone = !!progress[lesson.id];
                            return (
                              <motion.div
                                key={lesson.id}
                                initial={{ x: -20, opacity: 0 }}
                                animate={{ x: 0, opacity: 1 }}
                                transition={{ delay: lIdx * 0.04, duration: 0.25 }}
                              >
                                <Link
                                  to={getLessonPath(activeSubCourseId ? subCourses.find(sc => sc.id === activeSubCourseId) : null, module, lesson)}
                                  onClick={() => setIsSidebarOpen(false)}
                                  className={cn(
                                    "w-full p-2.5 flex items-center gap-3 text-left transition-all duration-200 rounded-r-xl group/item relative",
                                    isActive 
                                      ? (isStudyMode ? "bg-indigo-600/20 text-indigo-300 shadow-sm" : "bg-indigo-50 text-indigo-700 shadow-sm") 
                                      : (isStudyMode ? "text-slate-500 hover:bg-white/5 hover:text-slate-300" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")
                                  )}
                                >
                                  {/* Lesson icon/number badge */}
                                  <div className={cn(
                                    "w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 transition-all duration-300",
                                    isDone 
                                      ? "bg-emerald-100 text-emerald-600" 
                                      : isActive 
                                        ? (isStudyMode ? "bg-indigo-600/50 text-indigo-200 ring-2 ring-indigo-500/30" : "bg-indigo-200 text-indigo-700 ring-2 ring-indigo-300/50")
                                        : (isStudyMode ? "bg-slate-800 text-slate-500 group-hover/item:bg-slate-700" : "bg-slate-100 text-slate-500 group-hover/item:bg-slate-200")
                                  )}>
                                    {isDone ? <CheckCircle className="w-3.5 h-3.5" /> : lIdx + 1}
                                  </div>
                                  
                                  {/* Lesson title */}
                                  <div className="flex flex-col min-w-0 flex-1">
                                    <span className={cn(
                                      "text-xs font-semibold truncate leading-tight transition-colors",
                                      isDone && !isActive && (isStudyMode ? "text-slate-500" : "text-slate-400")
                                    )}>
                                      {lesson.title}
                                    </span>
                                  </div>

                                  {/* Status icons */}
                                  <div className="flex items-center gap-1 shrink-0">
                                    {isDone && (
                                      <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className="text-emerald-500"
                                      >
                                        <CheckCircle className="w-4 h-4" />
                                      </motion.div>
                                    )}
                                    {isActive && !isDone && (
                                      <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className={isStudyMode ? "text-indigo-400" : "text-indigo-500"}
                                      >
                                        <Play className="w-3.5 h-3.5" />
                                      </motion.div>
                                    )}
                                  </div>
                                </Link>
                              </motion.div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
              })}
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
                  <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {/* 🎯 Sticky Tabs with animated indicator */}
                    <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl -mx-4 px-4 sm:mx-0 sm:px-0 py-3 sm:py-0 border-b border-indigo-50 sm:border-none">
                      <div className="flex items-center gap-1 p-1.5 bg-gradient-to-r from-indigo-50 via-violet-50 to-purple-50 rounded-[2.5rem] w-fit flex-row-reverse border-2 border-indigo-100 shadow-inner relative">
                        {/* Animated pill background */}
                        <motion.div
                          layoutId="activeTab"
                          className="absolute inset-1 bg-white rounded-[2rem] shadow-lg shadow-indigo-200/30 ring-1 ring-indigo-200"
                          transition={{ type: "spring", stiffness: 300, damping: 25 }}
                          style={{
                            width: courseActiveTab === 'syllabus' ? 'calc(50% - 4px)' : 'calc(50% - 4px)',
                            [courseActiveTab === 'syllabus' ? 'right' : 'left']: '4px',
                          }}
                        />
                        {[
                          { id: 'syllabus', label: 'المنهج', emoji: '📚', icon: BookOpen },
                          { id: 'leaderboard', label: 'المتصدرين', emoji: '🏆', icon: Trophy }
                        ].map((tab: any) => (
                          <motion.button
                            key={tab.id}
                            onClick={() => setCourseActiveTab(tab.id as any)}
                            whileTap={{ scale: 0.95 }}
                            className={cn(
                              "relative z-10 flex items-center gap-2 px-6 sm:px-10 py-3 rounded-[2rem] text-sm sm:text-base font-black transition-colors duration-300",
                              courseActiveTab === tab.id 
                                ? "text-indigo-600" 
                                : "text-slate-400 hover:text-slate-600"
                            )}
                          >
                            <span className="text-lg">{tab.emoji}</span>
                            <span className="hidden sm:inline">{tab.label}</span>
                          </motion.button>
                        ))}
                      </div>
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
                          {/* Kid-friendly Sub-course Tabs */}
                          {subCourses.length > 1 && (
                            <section className="sticky top-0 z-20 bg-white/90 backdrop-blur-xl py-4 -mx-4 px-4 sm:mx-0 sm:px-0 border-b-2 border-dashed border-indigo-100 sm:border-none mb-4">
                              <div className="flex gap-2 overflow-x-auto scrollbar-hide flex-row-reverse pb-1">
                                {subCourses.map((sc, idx) => {
                                  const isActive = selectedSubCourse?.id === sc.id || activeCurriculumTab === sc.id;
                                  const emoji = SUBJECT_EMOJI[sc.title] || '📘';
                                  const color = KID_COLORS.rainbow[idx % KID_COLORS.rainbow.length];
                                  return (
                                    <motion.div
                                      key={sc.id}
                                      whileHover={{ scale: 1.03 }}
                                      whileTap={{ scale: 0.96 }}
                                    >
                                      <Link
                                        to={getSubCoursePath(sc)}
                                        className={cn(
                                          "flex items-center gap-2 px-5 py-3 rounded-[2rem] text-sm sm:text-base font-black transition-all duration-300 whitespace-nowrap border-2",
                                          isActive
                                            ? `${color.gradient} bg-gradient-to-r text-white ${color.border} shadow-xl shadow-${color.badge}/30 scale-105` 
                                            : `bg-white text-slate-600 border-slate-200 hover:border-${color.border} hover:${color.text}`
                                        )}
                                        onClick={() => setActiveCurriculumTab(sc.id)}
                                      >
                                        <span className="text-lg">{emoji}</span>
                                        <span>{sc.title}</span>
                                        {isActive && (
                                          <motion.span
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={bounceSpring}
                                            className="text-xs"
                                          >✨</motion.span>
                                        )}
                                      </Link>
                                    </motion.div>
                                  );
                                })}
                              </div>
                            </section>
                          )}

                          {/* 🌈 Kid-Friendly Unit Cards */}
                          <div className="space-y-8">
                            {(() => {
                              const activeSc = selectedSubCourse || subCourses.find(sc => sc.id === activeCurriculumTab) || subCourses[0] || null;
                              const modulesToShow = activeSc ? activeSc.modules : directModules;

                              if (modulesToShow.length === 0) {
                                return (
                                  <motion.div 
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="py-24 text-center space-y-6"
                                  >
                                    <motion.div 
                                      animate={{ y: [0, -10, 0] }}
                                      transition={{ repeat: Infinity, duration: 2 }}
                                      className="text-7xl"
                                    >📭</motion.div>
                                    <div>
                                      <h3 className="text-xl font-black text-slate-700">لا يوجد محتوى بعد</h3>
                                      <p className="text-sm text-slate-400 mt-2">سيتم إضافة المحتوى التعليمي قريباً 🚀</p>
                                    </div>
                                  </motion.div>
                                );
                              }

                              const totalLessons = modulesToShow.flatMap((m: any) => m.lessons || []).length;
                              const completedLessons = modulesToShow.flatMap((m: any) => m.lessons || []).filter((l: any) => progress[l.id]).length;
                              const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

                              return (
                                <>
                                  {/* Fun stats header */}
                                  <motion.div 
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-gradient-to-r from-indigo-50 via-violet-50 to-purple-50 rounded-[2.5rem] p-4 sm:p-6 border-2 border-indigo-100 flex flex-col sm:flex-row items-center justify-between gap-4 flex-row-reverse"
                                  >
                                    <div className="flex items-center gap-4 flex-row-reverse">
                                      <motion.div
                                        animate={{ rotate: [0, 10, -10, 0] }}
                                        transition={{ repeat: Infinity, duration: 3, repeatDelay: 2 }}
                                        className="text-4xl sm:text-5xl"
                                      >
                                        {overallPercent >= 100 ? '🏆' : overallPercent >= 50 ? '🌟' : '📚'}
                                      </motion.div>
                                      <div className="text-right">
                                        <h3 className="text-xl sm:text-2xl font-black text-indigo-900">
                                          {overallPercent >= 100 ? 'أحسنت! أكملت كل الدروس 👏' : 
                                           overallPercent >= 50 ? 'واصل التقدم! أنت في منتصف الطريق 💪' : 
                                           'لنبدأ رحلة التعلم! 🚀'}
                                        </h3>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3 flex-row-reverse flex-wrap justify-center">
                                      <span className="px-4 py-2 bg-white rounded-2xl text-sm font-black text-indigo-600 shadow-sm border border-indigo-100 flex items-center gap-1.5">
                                        📦 {modulesToShow.length} وحدات
                                      </span>
                                      <span className="px-4 py-2 bg-white rounded-2xl text-sm font-black text-violet-600 shadow-sm border border-violet-100 flex items-center gap-1.5">
                                        📖 {totalLessons} درس
                                      </span>
                                      {completedLessons > 0 && (
                                        <motion.span 
                                          initial={{ scale: 0 }}
                                          animate={{ scale: 1 }}
                                          transition={bounceSpring}
                                          className="px-4 py-2 bg-emerald-500 text-white rounded-2xl text-sm font-black shadow-md flex items-center gap-1.5"
                                        >
                                          ✅ {completedLessons}
                                        </motion.span>
                                      )}
                                    </div>
                                  </motion.div>

                                  {/* Unit Cards — Candy-colored grid */}
                                  <div className="grid gap-5 sm:gap-6">
                                    {modulesToShow.map((module: any, mIdx: number) => {
                                      const completionPercentage = Math.round((module.lessons.filter((l: any) => progress[l.id]).length / (module.lessons.length || 1)) * 100);
                                      const isCompleted = completionPercentage === 100;
                                      const unitPath = activeSc 
                                        ? getUnitPath(activeSc, module)
                                        : `${basePath}/${courseSlug}/${module.slug || module.id}`;
                                      const color = KID_COLORS.rainbow[mIdx % KID_COLORS.rainbow.length];

                                      return (
                                        <motion.div
                                          key={module.id}
                                          initial={{ opacity: 0, y: 30, scale: 0.95 }}
                                          animate={{ opacity: 1, y: 0, scale: 1 }}
                                          transition={{ delay: staggerDelay(mIdx, 0.08), ...bounceSpring }}
                                          whileHover={{ y: -4 }}
                                        >
                                          <Link
                                            to={unitPath}
                                            className={cn(
                                              "relative overflow-hidden bg-white rounded-[2.5rem] p-5 sm:p-7 border-[3px] transition-all duration-300 shadow-md hover:shadow-2xl group cursor-pointer flex flex-row-reverse items-center gap-5 sm:gap-7",
                                              isCompleted 
                                                ? "border-emerald-300 hover:border-emerald-400 hover:shadow-emerald-200/60" 
                                                : `${color.border} hover:shadow-${color.badge}/20`
                                            )}
                                            onClick={() => setActiveModuleId(module.id)}
                                          >
                                            {/* Rainbow top stripe */}
                                            <div className={cn(
                                              "absolute top-0 left-6 right-6 h-1.5 rounded-b-full bg-gradient-to-r transition-all duration-500",
                                              isCompleted ? "from-emerald-400 to-teal-400 opacity-100" : `${color.gradient} opacity-60 group-hover:opacity-100`
                                            )} />

                                            {/* Dynamic unit icon badge */}
                                            <motion.div 
                                              whileHover={{ scale: 1.1, rotate: -5 }}
                                              className={cn(
                                                "w-16 h-16 sm:w-24 sm:h-24 rounded-[2rem] flex items-center justify-center shadow-inner border-[3px] shrink-0 relative",
                                                isCompleted 
                                                  ? "bg-gradient-to-br from-emerald-100 to-emerald-200 text-emerald-600 border-emerald-300" 
                                                  : `bg-gradient-to-br from-white to-${color.bg.split('-')[1]}-50 ${color.text} ${color.border}`
                                              )}
                                            >
                                              {isCompleted ? (
                                                <motion.div
                                                  initial={{ scale: 0, rotate: -180 }}
                                                  animate={{ scale: 1, rotate: 0 }}
                                                  transition={{ type: "spring", stiffness: 150, damping: 10 }}
                                                >
                                                  <Star className="w-8 h-8 sm:w-10 sm:h-10 fill-current" />
                                                </motion.div>
                                              ) : (
                                                (() => {
                                                  const IconComp = getUnitIcon(mIdx);
                                                  return <IconComp className="w-7 h-7 sm:w-10 sm:h-10" />;
                                                })()
                                              )}
                                              {/* Completion sparkle */}
                                              {isCompleted && (
                                                <motion.span 
                                                  className="absolute -top-2 -right-2 text-lg"
                                                  animate={{ scale: [1, 1.3, 1], rotate: [0, 20, 0] }}
                                                  transition={{ repeat: Infinity, duration: 1.5 }}
                                                >✨</motion.span>
                                              )}
                                            </motion.div>

                                            {/* Content */}
                                            <div className="flex flex-col flex-grow text-right space-y-3 min-w-0">
                                              <div>
                                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                                  🎯 الوحدة {mIdx + 1}
                                                </span>
                                                <h4 className={cn(
                                                  "font-black text-lg sm:text-2xl transition-colors leading-snug line-clamp-2 mt-1",
                                                  isCompleted ? "text-emerald-800" : "text-slate-900 group-hover:text-indigo-600"
                                                )}>{module.title}</h4>
                                              </div>

                                              <div className="flex items-center gap-2 flex-row-reverse flex-wrap">
                                                <span className={cn(
                                                  "text-xs sm:text-sm font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 flex-row-reverse border-2 transition-colors",
                                                  isCompleted ? "text-emerald-600 bg-emerald-50 border-emerald-200" : "text-slate-500 bg-slate-50 border-slate-200"
                                                )}>
                                                  📖 {module.lessons.length} درس
                                                </span>
                                                {completionPercentage > 0 && !isCompleted && (
                                                  <motion.span 
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={bounceSpring}
                                                    className={cn(
                                                      "text-xs sm:text-sm font-black px-3 py-1.5 rounded-full border-2",
                                                      color.text, color.light, color.border
                                                    )}
                                                  >
                                                    {completionPercentage}% ✅
                                                  </motion.span>
                                                )}
                                                {isCompleted && (
                                                  <motion.span 
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={bounceSpring}
                                                    className="text-xs sm:text-sm font-black text-white bg-emerald-500 px-3 py-1.5 rounded-full flex items-center gap-1.5 flex-row-reverse shadow-md"
                                                  >
                                                    🎉 مكتمل
                                                  </motion.span>
                                                )}
                                              </div>

                                              {/* Rainbow Progress Bar */}
                                              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                                <motion.div 
                                                  initial={{ width: 0 }}
                                                  animate={{ width: `${completionPercentage}%` }}
                                                  transition={{ duration: 1.2, ease: "easeOut" }}
                                                  className={cn(
                                                    "h-full rounded-full",
                                                    isCompleted 
                                                      ? "bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" 
                                                      : `bg-gradient-to-r ${color.gradient}`
                                                  )}
                                                />
                                              </div>
                                            </div>

                                            {/* Bouncy action button */}
                                            <motion.div 
                                              whileHover={{ scale: 1.15, rotate: isCompleted ? 360 : -5 }}
                                              whileTap={{ scale: 0.85 }}
                                              className={cn(
                                                "p-3 sm:p-5 rounded-[1.5rem] shadow-sm transition-all duration-300 shrink-0 border-[3px]",
                                                isCompleted 
                                                  ? "bg-emerald-100 text-emerald-600 border-emerald-200 group-hover:bg-emerald-500 group-hover:text-white group-hover:border-emerald-500" 
                                                  : `bg-slate-50 text-slate-400 border-slate-100 group-hover:bg-indigo-500 group-hover:text-white group-hover:border-indigo-500`
                                              )}
                                            >
                                              <motion.span
                                                animate={isCompleted ? { x: [0, -4, 0] } : {}}
                                                transition={{ repeat: Infinity, duration: 1.5 }}
                                                className="text-xl sm:text-2xl"
                                              >
                                                {isCompleted ? '🎓' : '▶️'}
                                              </motion.span>
                                            </motion.div>
                                          </Link>
                                        </motion.div>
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
                              {availableGrades.map(g => <option key={g} value={g}>{g}</option>)}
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
                              {availableSubjects.map(s => <option key={s} value={s}>{s}</option>)}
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

