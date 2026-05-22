import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Play, 
  FileText, 
  HelpCircle, 
  CheckCircle, 
  ChevronRight, 
  ChevronLeft, 
  Loader2, 
  Award,
  BookOpen,
  Link as LinkIcon,
  Video,
  Layout,
  Layers,
  Zap,
  Maximize2,
  Minimize2,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useRef } from 'react';
import { resolveUrl, getStaticBaseUrl } from '../lib/r2';

import { useAuth } from '../context/AuthContext';

interface LearningContentProps {
  targetId: string;
  targetType: 'course' | 'subcourse' | 'unit' | 'lesson';
  onComplete?: (score?: number) => void;
  isCompleted?: boolean;
  unitIndex?: number;
  lessonIndex?: number;
  courseId?: string;
  permissions?: any[];
  subCourseSlug?: string;
  lessonSlug?: string;
  htmlPath?: string;
}

type ActivityCategory = 'all' | 'video' | 'html' | 'questions' | 'simulators' | 'resources';

export const LearningContent: React.FC<LearningContentProps> = ({ 
  targetId, 
  targetType, 
  onComplete, 
  isCompleted, 
  unitIndex, 
  lessonIndex,
  courseId,
  permissions = [],
  subCourseSlug,
  lessonSlug,
  htmlPath
}) => {
  const { user, memberships, activeTenant } = useAuth();
  const myRole = memberships.find(m => m.tenant_id === activeTenant?.id)?.role;
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeStudyModeId, setActiveStudyModeId] = useState<string | null>(null);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const activityRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const toggleStudyMode = (id: string | null) => {
    setActiveStudyModeId(id === activeStudyModeId ? null : id);
  };

  const handleActivityNativeFullscreen = (id: string) => {
    const el = activityRefs.current[id];
    if (el) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        el.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    }
  };

  const [activities, setActivities] = useState<any[]>([]);

  const toggleFullScreen = () => {
    setIsFullscreen(!isFullscreen);
  };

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
  const [staticContent, setStaticContent] = useState<string | null>(null);
  const [staticUrl, setStaticUrl] = useState<string | null>(null);
  const [activityProgress, setActivityProgress] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<ActivityCategory>('all');

  useEffect(() => {
    const init = async () => {
      const fetchedActivities = await fetchActivities();
      const hasEmbed = fetchedActivities.some(a => a.activity_type === 'embed');
      if (targetType === 'lesson' && !hasEmbed) {
        checkDynamicStaticContent();
      } else {
        setStaticContent(null);
        setStaticUrl(null);
      }
    };
    init();
  }, [targetId, targetType, unitIndex, lessonIndex, subCourseSlug, lessonSlug]);

  const injectBaseTag = (html: string, baseUrl: string) => {
    // Standardize baseUrl to ensure it ends with /
    const normalizedBaseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    const baseTag = `<base href="${normalizedBaseUrl}">`;
    
    // Remove any existing base tags to avoid conflicts
    let cleanHtml = html.replace(/<base\b[^>]*>/gi, '');
    
    if (/<head\b[^>]*>/i.test(cleanHtml)) {
      return cleanHtml.replace(/(<head\b[^>]*>)/i, `$1${baseTag}`);
    }
    if (/<html\b[^>]*>/i.test(cleanHtml)) {
      return cleanHtml.replace(/(<html\b[^>]*>)/i, `$1<head>${baseTag}</head>`);
    }
    // If no head or html tags, prepend it at least
    return `<head>${baseTag}</head>${cleanHtml}`;
  };

  const checkDynamicStaticContent = async () => {
    const baseUrl = getStaticBaseUrl();
    const isRemote = !!(baseUrl && (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')));

    // Helper: For remote URLs (R2), skip fetch HEAD checks (blocked by CORS)
    // and set the URL directly — iframes don't have CORS restrictions.
    const trySetUrl = async (url: string): Promise<boolean> => {
      if (isRemote) {
        setStaticUrl(url);
        setStaticContent(null);
        return true;
      }
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (res.ok) {
          setStaticUrl(url);
          setStaticContent(null);
          return true;
        }
      } catch { /* ignore */ }
      return false;
    };

    try {
      // 0. Use direct html_path from metadata if provided
      if (htmlPath) {
        const cleanPath = htmlPath.replace(/\\/g, '/');
        const resolvedUrl = resolveUrl(`/static-courses/${cleanPath}`);
        if (await trySetUrl(resolvedUrl)) return;
      }

      // 1. Try to find if there's a structure.json in the subcourse folder
      if (subCourseSlug) {
        const resolvedStructUrl = resolveUrl(`/static-courses/${subCourseSlug}/structure.json`);
        try {
          const structResponse = await fetch(resolvedStructUrl);
          if (structResponse.ok) {
            const structure = await structResponse.json();
            const fileName = structure.lessons?.[lessonSlug || ''] || structure.lessons?.[targetId];
            
            if (fileName) {
              const resolvedContentUrl = resolveUrl(`/static-courses/${subCourseSlug}/${fileName}`);
              if (await trySetUrl(resolvedContentUrl)) return;
            }
          }
        } catch {
          // structure.json fetch failed (likely CORS) — fall through to slug-based resolution
        }

        // For remote: directly construct the URL from the lesson slug
        if (isRemote && lessonSlug) {
          const resolvedUrl = resolveUrl(`/static-courses/${subCourseSlug}/${lessonSlug}.html`);
          if (await trySetUrl(resolvedUrl)) return;
        }
      }

      // 2. Fallback to old u1l1.html pattern if indices are provided
      if (unitIndex !== undefined && lessonIndex !== undefined) {
        const fileName = `u${unitIndex + 1}l${lessonIndex + 1}.html`;
        
        if (subCourseSlug) {
          const resolvedScUrl = resolveUrl(`/static-courses/${subCourseSlug}/${fileName}`);
          if (await trySetUrl(resolvedScUrl)) return;
        }

        const resolvedRootUrl = resolveUrl(`/static-courses/${fileName}`);
        if (await trySetUrl(resolvedRootUrl)) return;
      }

      setStaticContent(null);
      setStaticUrl(null);
    } catch (err) {
      console.error('Error checking static content:', err);
      setStaticContent(null);
      setStaticUrl(null);
    }
  };

  const fetchActivities = async () => {
    setLoading(true);
    try {
      // Direct query using polymorphic relationship
      const { data: activitiesData, error } = await supabase
        .from('activities')
        .select('*, activity_types(name)')
        .eq('parent_type', targetType)
        .eq('parent_id', targetId)
        .order('order_index', { ascending: true });

      if (error) throw error;
      
      // Transform data to match previous structure for compatibility if needed
      // Or update the rest of the component to use new fields
      const transformed = (activitiesData || []).map(a => ({
        ...a,
        activity_id: a.id,
        activity_type: a.activity_types?.name,
        content: a.data
      }));

      // If we have a primary static URL/content, filter out redundant embed/html activities
      const hasPrimaryContent = !!staticUrl || !!staticContent;
      
      const filtered = transformed.filter(a => {
        // If we have a primary document, don't show additional embed/html activities that might be the same thing
        if (hasPrimaryContent && (a.activity_type === 'embed' || a.activity_type === 'html')) {
          return false;
        }

        // Exclude book quiz variant as it has its own viewer tab
        if (a.content?.variant === 'book quiz') return false;

        // Check if there is a restrictive permission for this role and activity type
        if (!permissions || permissions.length === 0) return true;
        
        const perm = permissions.find(p => p.role === myRole && p.activity_type === a.activity_type);
        if (perm) return perm.can_view;
        
        return true;
      });
      
      setActivities(filtered);

      if (user && filtered.length > 0) {
        const { data: progressData } = await supabase
          .from('activity_progress')
          .select('activity_id, status')
          .eq('user_id', user.id)
          .in('activity_id', filtered.map(a => a.id));
        
        const progressMap: Record<string, boolean> = {};
        progressData?.forEach(p => {
          if (p.status === 'completed') progressMap[p.activity_id] = true;
        });
        setActivityProgress(progressMap);
      }
      return filtered;
    } catch (error) {
      console.error('Error fetching activities:', error);
      return [];
    } finally {
      setLoading(false);
      setQuizSubmitted(false);
      setQuizScore(null);
      setQuizAnswers({});
      setActiveCategory('all');
    }
  };

  const categories = useMemo(() => {
    const counts = {
      all: activities.length,
      video: activities.filter(a => a.activity_type === 'video').length,
      html: activities.filter(a => a.activity_type === 'html' || a.activity_type === 'text').length,
      questions: activities.filter(a => ['quiz', 'challenge', 'flashcards', 'book_questions'].includes(a.activity_type)).length,
      simulators: activities.filter(a => a.activity_type === 'external_simulator' || a.activity_type === 'internal_simulator').length,
      resources: activities.filter(a => a.activity_type === 'link' || a.activity_type === 'embed' || a.activity_type === 'pdf').length,
    };
    return counts;
  }, [activities]);

  const filteredActivities = useMemo(() => {
    if (activeCategory === 'all') return activities;
    return activities.filter(a => {
      if (activeCategory === 'video') return a.activity_type === 'video';
      if (activeCategory === 'html') return a.activity_type === 'html' || a.activity_type === 'text';
      if (activeCategory === 'questions') return ['quiz', 'challenge', 'flashcards', 'book_questions'].includes(a.activity_type);
      if (activeCategory === 'simulators') return a.activity_type === 'external_simulator' || a.activity_type === 'internal_simulator';
      if (activeCategory === 'resources') return a.activity_type === 'link' || a.activity_type === 'embed' || a.activity_type === 'pdf';
      return true;
    });
  }, [activities, activeCategory]);

  const markActivityComplete = async (activityId: string | null, score?: number) => {
    if (!user) return;
    
    if (activityId) {
      setActivityProgress(prev => ({ ...prev, [activityId]: true }));
    }
    
    // Find the activity if it exists
    const activity = activityId ? activities.find(a => a.id === activityId || a.activity_id === activityId) : null;

    try {
      // 1. Track in activity_progress if it's a specific activity
      if (activityId) {
        await supabase.from('activity_progress').upsert({
          user_id: user.id,
          activity_id: activityId,
          status: 'completed',
          score: score || null,
          completed_at: new Date().toISOString()
        }, { onConflict: 'user_id,activity_id' });
      }

      // 2. Track in user_progress (the main progress table)
      const lessonId = targetType === 'lesson' ? targetId : null;
      
      // According to requirements: status 'completed', recording completion_date
      await supabase.from('user_progress').upsert({
        user_id: user.id,
        lesson_id: lessonId,
        activity_id: activityId, // Can be null if it's a general lesson completion
        status: 'completed',
        completed: true,
        score: score || null,
        completion_date: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        xp_earned: activity?.xp_reward || (targetType === 'lesson' ? 50 : 0) // Default lesson XP
      }, { onConflict: 'user_id,lesson_id,activity_id' });

      // 3. Award XP/Points
      const xpPoints = activity?.xp_reward || (targetType === 'lesson' ? 50 : 0);
      if (xpPoints > 0) {
        await supabase.rpc('track_learning_event', {
          p_user_id: user.id,
          p_tenant_id: activeTenant?.id || null,
          p_event_type: 'activity_completed',
          p_points: xpPoints
        });
      }

      if (!activityId && onComplete) {
        onComplete(score);
      }
    } catch (error) {
      console.error('Error marking progress complete:', error);
    }
  };

  const handleQuizSubmit = async (activityId: string, questions: any[]) => {
    let correct = 0;
    questions.forEach((q, idx) => {
      if (quizAnswers[`${activityId}_${idx}`] === q.correctAnswer) {
        correct++;
      }
    });
    const score = Math.round((correct / questions.length) * 100);
    setQuizScore(score);
    setQuizSubmitted(true);
    
    if (score >= 70) {
      await markActivityComplete(activityId, score);
      onComplete(score);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  const tabItems: { id: ActivityCategory; label: string; icon: any }[] = [
    { id: 'all', label: 'الكل', icon: Layout },
    { id: 'video', label: 'فيديوهات', icon: Video },
    { id: 'html', label: 'الدروس', icon: BookOpen },
    { id: 'questions', label: 'اختبارات', icon: HelpCircle },
    { id: 'simulators', label: 'معامل افتراضية', icon: Zap },
    { id: 'resources', label: 'مصادر', icon: LinkIcon },
  ];

  return (
    <div className="space-y-6" dir="rtl">
      {/* Activity Type Toolbar */}
      <div className="flex bg-white/80 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200/60 overflow-x-auto no-scrollbar shadow-sm sticky top-0 z-30 gap-1.5">
        {tabItems.map((tab) => (
          (categories[tab.id] > 0 || (tab.id === 'html' && (staticContent || staticUrl)) || tab.id === 'all') ? (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all whitespace-nowrap flex-1 justify-center sm:flex-none",
                activeCategory === tab.id 
                  ? "bg-[var(--brand-ocean)] text-white shadow-lg shadow-sky-200/50" 
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              )}
            >
              <tab.icon className="w-4.5 h-4.5" />
              <span className="hidden xs:inline">{tab.label}</span>
              <span className={cn(
                "text-[10px] px-2 py-0.5 rounded-full mr-auto sm:mr-0 sm:ml-1 font-bold",
                activeCategory === tab.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
              )}>
                {categories[tab.id] + (tab.id === 'html' && (staticContent || staticUrl) ? 1 : 0)}
              </span>
            </button>
          ) : null
        ))}
      </div>

      <div className="space-y-8 pb-20">
        <AnimatePresence mode="wait">
          {/* Static Lesson Content - Only show in Overview or Lessons tab */}
          {(staticContent || staticUrl) && (activeCategory === 'all' || activeCategory === 'html') && (
            <motion.div
              key="static-content"
              ref={(el) => { activityRefs.current['static-lesson'] = el; }}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className={cn(
                "bg-white border flex flex-col transition-all duration-500",
                activeStudyModeId === 'static-lesson'
                  ? "fixed inset-0 z-[9999] rounded-none border-none" 
                  : "rounded-3xl border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.1)] ring-8 ring-slate-100/30 overflow-hidden"
              )}
            >
              <div className="bg-[var(--brand-navy-mid)] px-6 py-4 flex items-center justify-between font-black text-white uppercase tracking-wider text-xs shadow-lg relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                    <BookOpen className="w-4.5 h-4.5 text-sky-300" />
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="opacity-60 text-[9px] font-bold">محتوى تفاعلي</span>
                    <span className="text-sm sm:text-base font-black truncate max-w-[150px] sm:max-w-none">
                      {activeStudyModeId === 'static-lesson' ? 'تم تفعيل وضع الدراسة' : 'مستعرض الدرس التفاعلي'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 flex-row-reverse">
                  <button
                    onClick={() => markActivityComplete(null)}
                    disabled={isCompleted}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl border transition-all font-bold text-xs uppercase tracking-wider",
                      isCompleted 
                        ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-400" 
                        : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
                    )}
                  >
                    {isCompleted ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span className="hidden sm:inline">أكتمل</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-4 h-4" />
                        <span className="hidden sm:inline">تمت القراءة</span>
                      </>
                    )}
                  </button>
                  {staticUrl && (
                    <a
                      href={staticUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 hover:bg-white/10 rounded-xl transition-all border border-white/20 flex items-center gap-2 group"
                      title="فتح في نافذة جديدة"
                    >
                      <ExternalLink className="w-3.5 h-3.5 transition-transform" />
                      <span className="hidden md:inline">المصدر</span>
                    </a>
                  )}
                    <button
                    onClick={() => handleActivityNativeFullscreen('static-lesson')}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all border border-white/20 flex items-center gap-2"
                    title="ملء الشاشة"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleStudyMode('static-lesson')}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl transition-all border border-white/20 group",
                      activeStudyModeId === 'static-lesson'
                        ? "bg-red-500/20 hover:bg-red-500/30" 
                        : "bg-white/10 hover:bg-white/20"
                    )}
                  >
                    {activeStudyModeId === 'static-lesson' ? (
                      <>
                        <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider">إغلاق</span>
                        <Minimize2 className="w-5 h-5" />
                      </>
                    ) : (
                      <>
                        <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider">وضع الدراسة</span>
                        <Maximize2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className={cn(
                "bg-white relative", 
                activeStudyModeId === 'static-lesson' ? "flex-1" : "aspect-[16/10] w-full"
              )}>
                {/* Shadow overlay inside the iframe container for depth */}
                {activeStudyModeId !== 'static-lesson' && (
                  <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-black/10 to-transparent z-1 pointer-events-none" />
                )}
                {/* Side shadows for more depth */}
                {activeStudyModeId !== 'static-lesson' && (
                  <>
                    <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/5 to-transparent z-1 pointer-events-none" />
                    <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-black/5 to-transparent z-1 pointer-events-none" />
                  </>
                )}
                
                <iframe
                  src={staticUrl || undefined}
                  srcDoc={staticContent || undefined}
                  className="w-full h-full border-0"
                  title="Static Lesson Content"
                  allowFullScreen
                />
              </div>
            </motion.div>
          )}

          {filteredActivities.length === 0 && (!(staticContent || staticUrl) || activeCategory !== 'html') ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200"
            >
              <Layers className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">لا يوجد محتوى من نوع {activeCategory === 'html' ? 'الدروس' : activeCategory === 'video' ? 'فيديو' : activeCategory === 'questions' ? 'اختبارات' : activeCategory === 'simulators' ? 'معامل افتراضية' : activeCategory === 'resources' ? 'مصادر' : activeCategory} في هذا الدرس.</p>
            </motion.div>
          ) : (
            filteredActivities.map((activity, index) => {
              const isInteractive = ['embed', 'external_simulator', 'internal_simulator', 'html'].includes(activity.activity_type);
              const isStudyModeActive = activeStudyModeId === activity.activity_id;

              return (
                <motion.div
                  key={activity.activity_id}
                  layout
                  ref={(el) => { activityRefs.current[activity.activity_id] = el; }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={cn(
                    "bg-white transition-all duration-500 flex flex-col",
                    isStudyModeActive 
                      ? "fixed inset-0 z-[9999] rounded-none border-none" 
                      : "rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                  )}
                >
                  <div className={cn(
                    "px-6 py-3 border-b flex items-center justify-between",
                    isStudyModeActive ? "bg-slate-900 border-slate-800 text-white" : "bg-slate-50 border-slate-200"
                  )}>
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                        isStudyModeActive ? "bg-white/10 text-white" : "bg-indigo-100 text-indigo-600"
                      )}>
                        {activity.order_index || index + 1}
                      </span>
                      <span className={cn(
                        "text-sm font-bold uppercase tracking-wider",
                        isStudyModeActive ? "text-slate-300" : "text-slate-700"
                      )}>
                        {activity.title || activity.activity_type}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {isInteractive && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleActivityNativeFullscreen(activity.activity_id)}
                            className={cn(
                              "p-1.5 rounded-lg transition-all border",
                              isStudyModeActive ? "bg-white/5 border-white/10 text-slate-400" : "bg-white border-slate-200 text-slate-400"
                            )}
                            title="ملء الشاشة"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleStudyMode(activity.activity_id)}
                            className={cn(
                              "flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all border font-bold text-[10px] uppercase tracking-wider",
                              isStudyModeActive 
                                ? "bg-red-500/20 border-red-500/30 text-red-400" 
                                : "bg-indigo-600 text-white border-indigo-500"
                            )}
                          >
                            {isStudyModeActive ? (
                              <>
                                <span>إغلاق</span>
                                <Minimize2 className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <>
                                <span>وضع الدراسة</span>
                                <Maximize2 className="w-3.5 h-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      {!isStudyModeActive && (
                        <>
                          {activity.time_estimate_minutes && (
                            <span className="text-xs font-medium text-slate-500 bg-white px-2 py-1 rounded-md border border-slate-200">
                              {activity.time_estimate_minutes} دقيقة
                            </span>
                          )}
                          {activity.is_required && (
                            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">
                              إلزامي
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div className={cn(
                    "flex-1 relative",
                    isStudyModeActive ? "bg-slate-900" : ""
                  )}>
                    {activity.activity_type === 'video' && (

                  <div className="aspect-video bg-slate-900">
                    {activity.content.video_url ? (
                      <iframe
                        src={resolveUrl(activity.content.video_url).replace('watch?v=', 'embed/')}
                        className="w-full h-full"
                        allowFullScreen
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center relative group">
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 group-hover:bg-slate-900/20 transition-all cursor-pointer">
                          <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/30 shadow-2xl group-hover:scale-110 transition-all">
                            <Play className="w-10 h-10 text-white fill-white" />
                          </div>
                        </div>
                        <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-white/80 text-sm font-medium flex-row-reverse">
                          <span>درس فيديو</span>
                          <span>{activity.time_estimate_minutes ? `${activity.time_estimate_minutes} دقيقة` : '12:45'}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(activity.activity_type === 'text' || activity.activity_type === 'html') && (
                  <div className="prose prose-slate max-w-none">
                    {activity.activity_type === 'html' && (activity.content.html?.includes('<html') || activity.content.html?.includes('<body') || activity.content.html?.includes('<style')) ? (
                      <div className="aspect-[4/3] w-full bg-white relative">
                        <iframe
                          srcDoc={`
                            <!DOCTYPE html>
                            <html>
                              <head>
                                <meta charset="utf-8">
                                <meta name="viewport" content="width=device-width, initial-scale=1">
                                <style>
                                  body { margin: 0; padding: 2rem; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
                                  img { max-width: 100%; height: auto; }
                                </style>
                              </head>
                              <body>${activity.content.html}</body>
                            </html>
                          `}
                          className="w-full h-full border-0"
                          title={activity.title || 'HTML Content'}
                        />
                      </div>
                    ) : (
                      <div className="p-8">
                        <div dangerouslySetInnerHTML={{ __html: activity.content.text || activity.content.html || '' }} />
                      </div>
                    )}
                  </div>
                )}

                {activity.activity_type === 'pdf' && (
                  <div className="aspect-[3/4] md:aspect-video w-full bg-slate-100">
                    {activity.content.url ? (
                      <iframe
                        src={(() => {
                           const url = resolveUrl(activity.content.url);
                           return url.includes('drive.google.com') 
                            ? url.replace('/view', '/preview') 
                            : url;
                        })()}
                        className="w-full h-full"
                        title={activity.title || 'PDF Document'}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 p-10 text-center">
                        <div>
                          <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                          <p>لم يتم توفير رابط PDF</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activity.activity_type === 'link' && (
                  <div className="p-8 flex items-center justify-between flex-row-reverse">
                    <div className="text-right">
                      <h3 className="text-xl font-bold text-slate-900">{activity.title || 'مورد خارجي'}</h3>
                      <p className="text-slate-500 mt-1">{activity.content.description || 'اضغط على الرابط لعرض المورد.'}</p>
                    </div>
                    <a 
                      href={resolveUrl(activity.content.url)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="px-6 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all"
                    >
                      فتح الرابط
                    </a>
                  </div>
                )}

                {activity.activity_type === 'quiz' && (
                  <div className="p-8">
                    <div className="flex items-center gap-3 mb-8">
                      <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
                        <HelpCircle className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900">{activity.title || 'اختبار المعرفة'}</h3>
                        <p className="text-slate-500 text-sm">اختبر فهمك لهذا الدرس.</p>
                      </div>
                    </div>

                    <div className="space-y-8">
                      {activity.content.questions?.map((q: any, qIdx: number) => (
                        <div key={qIdx} className="space-y-4">
                          <p className="font-bold text-slate-900 text-lg">{qIdx + 1}. {q.question}</p>
                          <div className="grid grid-cols-1 gap-3">
                            {q.options.map((option: string, oIdx: number) => (
                              <button
                                key={oIdx}
                                disabled={quizSubmitted}
                                onClick={() => setQuizAnswers({ ...quizAnswers, [`${activity.activity_id}_${qIdx}`]: oIdx })}
                                className={cn(
                                  "w-full p-4 rounded-xl border text-left font-medium transition-all flex items-center justify-between",
                                  quizAnswers[`${activity.activity_id}_${qIdx}`] === oIdx 
                                    ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm" 
                                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100",
                                  quizSubmitted && q.correctAnswer === oIdx && "bg-emerald-50 border-emerald-200 text-emerald-700",
                                  quizSubmitted && quizAnswers[`${activity.activity_id}_${qIdx}`] === oIdx && q.correctAnswer !== oIdx && "bg-red-50 border-red-200 text-red-700"
                                )}
                              >
                                {option}
                                {quizSubmitted && q.correctAnswer === oIdx && <CheckCircle className="w-5 h-5 text-emerald-600" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {!quizSubmitted ? (
                      <button
                        onClick={() => handleQuizSubmit(activity.activity_id, activity.content.questions || [])}
                        className="mt-10 w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                      >
                        تسجيل الإجابات
                      </button>
                    ) : (
                      <div className={cn(
                        "mt-10 p-6 rounded-2xl border flex items-center justify-between",
                        quizScore! >= 70 ? "bg-emerald-50 border-emerald-100 text-emerald-900" : "bg-red-50 border-red-100 text-red-900"
                      )}>
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-12 h-12 rounded-xl flex items-center justify-center",
                            quizScore! >= 70 ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"
                          )}>
                            <Award className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="text-2xl font-black">{quizScore}%</div>
                            <div className="text-sm font-bold uppercase tracking-wider opacity-60">
                              {quizScore! >= 70 ? 'ناجح' : 'حاول مرة أخرى'}
                            </div>
                          </div>
                        </div>
                        {quizScore! < 70 && (
                          <button 
                            onClick={() => {
                              setQuizSubmitted(false);
                              setQuizAnswers({});
                            }}
                            className="px-6 py-2 bg-white border border-red-200 text-red-600 font-bold rounded-xl hover:bg-red-50 transition-all"
                          >
                            إعادة المحاولة
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {activity.activity_type === 'flashcards' && (
                  <div className="p-8 text-center bg-indigo-50">
                    <h3 className="text-xl font-bold text-slate-900 mb-4">{activity.title || 'بطاقات الذاكرة'}</h3>
                    <p className="text-slate-600 mb-6">راجع المفاهيم الأساسية باستخدام البطاقات التفاعلية.</p>
                    <button className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all">
                      بدء البطاقات
                    </button>
                  </div>
                )}

                 {activity.activity_type === 'embed' && (
                  <div className={cn(
                    "embed-frame w-full transition-all duration-500",
                    isStudyModeActive ? "h-full rounded-none" : "h-[75vh] min-h-[600px]"
                  )}>
                    {activity.content.url || activity.content.embed_url ? (
                      <iframe
                        src={resolveUrl(activity.content.url || activity.content.embed_url)}
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 font-bold bg-slate-50">
                        لم يتم توفير رابط التضمين
                      </div>
                    )}
                  </div>
                )}

                {activity.activity_type === 'external_simulator' && (
                  <div className={cn(
                    "w-full bg-slate-100 overflow-hidden border-slate-200 shadow-inner flex flex-col",
                    isStudyModeActive ? "h-full" : "h-[70vh] min-h-[600px] rounded-xl border"
                  )}>
                    <div className="bg-slate-800 text-white p-3 flex justify-between items-center shrink-0 flex-row-reverse">
                      <div className="flex items-center gap-2 flex-row-reverse">
                        <Layout className="w-5 h-5 text-indigo-400" />
                        <span className="font-semibold">{activity.title || 'محاكي خارجي'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {activity.content.url && (
                          <a 
                            href={resolveUrl(activity.content.url)} 
                            target="_blank" 
                            rel="noreferrer"
                            className="flex items-center gap-1 text-sm bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg font-medium transition-colors flex-row-reverse"
                          >
                            <ExternalLink className="w-4 h-4" />
                            فتح في علامة تبويب جديدة
                          </a>
                        )}
                      </div>
                    </div>
                    {activity.content.url ? (
                      <iframe
                        src={resolveUrl(activity.content.url)}
                        className="w-full h-full border-0 grow"
                        title={activity.title || 'External Simulator'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : activity.content.html ? (
                      <iframe
                        srcDoc={activity.content.html}
                        className="w-full h-full border-0 grow"
                        title={activity.title || 'External Simulator'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 p-10 text-center grow">
                        <div>
                          <Layout className="w-12 h-12 mx-auto mb-3 opacity-20" />
                          <p>لم يتم توفير محتوى للمحاكي الخارجي</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activity.activity_type === 'internal_simulator' && (
                  <div className={cn(
                    "w-full bg-slate-100 overflow-hidden border-slate-200 shadow-inner flex flex-col",
                    isStudyModeActive ? "h-full" : "h-[70vh] min-h-[600px] rounded-xl border"
                  )}>
                    <div className="bg-slate-800 text-white p-3 flex justify-between items-center shrink-0 flex-row-reverse">
                      <div className="flex items-center gap-2 flex-row-reverse">
                        <Layers className="w-5 h-5 text-indigo-400" />
                        <span className="font-semibold">{activity.title || 'محاكي داخلي'}</span>
                      </div>
                      <button 
                        onClick={() => {
                          const w = window.open('', '_blank');
                          if (w) {
                            if (activity.content.js_code) {
                              w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body { margin: 0; padding: 0; overflow: hidden; height: 100vh; width: 100vw; display: flex; align-items: center; justify-content: center; }</style></head><body><div id="simulator-root"></div><script>${activity.content.js_code}</script></body></html>`);
                            } else if (activity.content.js_url) {
                              w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body { margin: 0; padding: 0; overflow: hidden; height: 100vh; width: 100vw; display: flex; align-items: center; justify-content: center; }</style></head><body><div id="simulator-root"></div><script src="${activity.content.js_url}"></script></body></html>`);
                            } else if (activity.content.file) {
                              w.location.href = resolveUrl(`/phet/${activity.content.file}`);
                            }
                            w.document.close();
                          }
                        }}
                        className="flex items-center gap-1 text-sm bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg font-medium transition-colors flex-row-reverse"
                      >
                        <ExternalLink className="w-4 h-4" />
                        فتح في علامة تبويب جديدة
                      </button>
                    </div>
                    {activity.content.js_code ? (
                      <iframe
                        srcDoc={`<!DOCTYPE html>
                          <html>
                            <head>
                              <meta charset="utf-8">
                              <meta name="viewport" content="width=device-width, initial-scale=1">
                              <style>body { margin: 0; padding: 0; overflow: hidden; height: 100vh; width: 100vw; display: flex; align-items: center; justify-content: center; }</style>
                            </head>
                            <body>
                              <div id="simulator-root"></div>
                              <script>${activity.content.js_code}</script>
                            </body>
                          </html>`}
                        className="w-full h-full border-0 grow"
                        title={activity.title || 'Internal Simulator'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : activity.content.js_url ? (
                      <iframe
                        srcDoc={`<!DOCTYPE html>
                          <html>
                            <head>
                              <meta charset="utf-8">
                              <meta name="viewport" content="width=device-width, initial-scale=1">
                              <style>body { margin: 0; padding: 0; overflow: hidden; height: 100vh; width: 100vw; display: flex; align-items: center; justify-content: center; }</style>
                            </head>
                            <body>
                              <div id="simulator-root"></div>
                              <script src="${activity.content.js_url}"></script>
                            </body>
                          </html>`}
                        className="w-full h-full border-0 grow"
                        title={activity.title || 'Internal Simulator'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : activity.content.file ? (
                      <iframe
                        src={resolveUrl(`/phet/${activity.content.file}`)}
                        className="w-full h-full border-0 grow"
                        title={activity.title || 'PhET Simulator'}
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 p-10 text-center grow">
                        <div>
                          <Layers className="w-12 h-12 mx-auto mb-3 opacity-20" />
                          <p>لم يتم توفير كود JS للمحاكي الداخلي</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activity.activity_type === 'challenge' && (
                  <div className="p-8 border-r-4 border-amber-500 bg-amber-50/50">
                    <h3 className="text-xl font-bold text-slate-900 mb-2">تحدي: {activity.title}</h3>
                    <p className="text-slate-700 mb-6">{activity.content.description}</p>
                    <button className="px-6 py-3 bg-amber-500 text-white font-bold rounded-xl hover:bg-amber-600 transition-all">
                      بدء التحدي
                    </button>
                  </div>
                )}

                {activity.activity_type !== 'quiz' && (
                  <div className={cn(
                    "p-4 flex justify-end",
                    isStudyModeActive ? "bg-slate-900/50 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"
                  )}>
                    {activityProgress[activity.activity_id] ? (
                      <div className="flex items-center gap-2 text-emerald-600 font-bold px-4 py-2">
                        <CheckCircle className="w-5 h-5" />
                        تم الإنجاز
                      </div>
                    ) : (
                      <button
                        onClick={() => markActivityComplete(activity.activity_id)}
                        className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all text-sm shadow-md shadow-indigo-100"
                      >
                        {{
                          video: 'تمت المشاهدة',
                          html: 'تمت القراءة',
                          text: 'تمت القراءة',
                          pdf: 'تم الإنجاز',
                          link: 'تمت الزيارة',
                          embed: 'تم الإنجاز',
                          external_simulator: 'تم الإنجاز',
                          internal_simulator: 'تم الإنجاز',
                          challenge: 'تم التحدي'
                        }[activity.activity_type as string] || 'تم الإنجاز'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })
      )}
    </AnimatePresence>

        {targetType === 'lesson' && !isCompleted && activities.length > 0 && activities.every(a => a.activity_type !== 'quiz') && activeCategory === 'all' && onComplete && (
          <div className="flex justify-center pt-8">
            <button
              onClick={() => markActivityComplete(null)}
              className="px-10 py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 flex items-center gap-3"
            >
              <CheckCircle className="w-6 h-6" />
              إكمال الدرس الحالي
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

