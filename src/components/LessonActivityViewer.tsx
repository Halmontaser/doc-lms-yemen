import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, MonitorPlay, Layers, HelpCircle, X, FileText, Loader2, Video,
  Gamepad2, Presentation, PenTool, Users, ClipboardCheck, Beaker, Monitor,
  Eye, Sparkles, Navigation, Brain, Flame, Trophy, User, Shield, Rocket,
  GraduationCap, Lightbulb, Compass, Award, Star, Wand2, Dices, Cpu, MessageSquareQuote
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { PrintedPagesViewer } from './ActivityRenderers';
import {
  HtmlViewer, ContentReader, VideoPlayer,
  FlashcardDeck, QuestionBank, ClassroomViewer, WhiteboardCanvas,
  EmptyState, PlaceholderSection
} from './ActivityRenderers';
import { NoteSection } from './NoteSection';
import { generateHtmlUrl } from '../lib/utils';

export interface LessonActivityData {
  lesson_code: string;
  lesson_name: string;
  subject_code?: string;
  subject_name?: string;
  course_slug?: string;
  unit_code?: string;
  unit_name?: string;
  start_page?: number;
  end_page?: number;
  total_pages?: number;
  html_file_enabled?: boolean;
  html_view_enabled?: boolean;
  lesson_html?: string;
  htmlfolder?: string;
  classroomsid?: any[];
  content_pages?: any[];
  youtube_resources?: any[];
  generated_video?: any;
  slides?: any[];
  flashcards?: any[];
  edu_games?: any[];
  simulation?: any;
  practices?: any[];
  questions?: any[];
  challenges?: any[];
  test?: any;
  classrooms?: any[];
  classroom?: any;
  classroom_id?: string;
}

type Phase = 'learn' | 'practice' | 'apply';
type ActivityType = 'printed' | 'html_file' | 'html_view' | 'content' | 'videos' | 'generated_video' | 'slides' | 'flashcards' | 'edu_games' | 'simulations' | 'practices' | 'questions' | 'challenges' | 'test' | 'classrooms';
export type CoreActivityType = ActivityType;

export function LessonActivityViewer({ data, customBuckets = {} }: { data: LessonActivityData; customBuckets?: Record<string, string> }) {
  const appContext = useAppContext();
  const userRole = appContext.userRole;
  const setUserRole = appContext.setUserRole;
  const markActivityVisited = appContext.markActivityVisited;
  const visitedActivities = appContext.visitedActivities;
  const getLessonMastery = appContext.getLessonMastery;
  const getViewCount = appContext.getViewCount || ((actId: string) => Object.keys(visitedActivities || {}).filter(k => k.endsWith(`_${actId}`)).length + 1);
  
  const [activePhase, setActivePhase] = useState<Phase>('learn');
  const [activeActivity, setActiveActivity] = useState<ActivityType | null>(null);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdaptiveMode, setIsAdaptiveMode] = useState(true);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  // Handle browser back button to close the modal instead of leaving the page
  useEffect(() => {
    const handlePopState = () => {
      if (isActivityModalOpen) {
        setIsActivityModalOpen(false);
        setActiveActivity(null);
      }
    };

    if (isActivityModalOpen) {
      window.history.pushState({ modal: 'activity' }, '', window.location.pathname + window.location.search + '#activity');
      window.addEventListener('popstate', handlePopState);
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isActivityModalOpen]);

  const closeActivityModal = () => {
    if (window.location.hash === '#activity') {
      window.history.back();
    } else {
      setIsActivityModalOpen(false);
      setActiveActivity(null);
    }
  };

  const lessonMastery = data?.lesson_code ? getLessonMastery(data.lesson_code) : 0;

  const getMasteryLevel = (score: number) => {
    if (score >= 90) return { label: '🏆 خبير ممتاز', color: 'text-emerald-400' };
    if (score >= 70) return { label: '⭐ متقدم جيد', color: 'text-cyan-400' };
    if (score >= 40) return { label: '🚀 مبتدئ واعد', color: 'text-amber-400' };
    return { label: '🌱 البداية المشوقة', color: 'text-slate-400' };
  };

  // Activity availability
  const hasPrinted = !!((data?.start_page && data?.end_page) || (data?.subject_code && data?.unit_code && data?.lesson_code));
  const initialHasHtml = !!(data?.lesson_html || data?.htmlfolder || data?.html_file_enabled || data?.html_view_enabled || (data?.subject_code && data?.unit_code && data?.lesson_code));
  const [hasHtml, setHasHtml] = useState(initialHasHtml);

  useEffect(() => {
    if (!initialHasHtml) {
      setHasHtml(false);
      return;
    }
    const checkHtml = async () => {
      const url = generateHtmlUrl(data, customBuckets?.html || '');
      if (!url) {
        setHasHtml(false);
        return;
      }
      try {
        const res = await fetch(url, { method: 'HEAD' });
        setHasHtml(res.ok);
      } catch (err) {
        setHasHtml(false);
      }
    };
    checkHtml();
  }, [initialHasHtml, data, customBuckets?.html]);
  const hasVideos = !!(data?.youtube_resources && data.youtube_resources.length > 0);
  const hasGeneratedVideo = !!data?.generated_video;
  const hasSlides = !!(data?.slides && data.slides.length > 0);
  const hasFlashcards = !!(data?.flashcards && data.flashcards.length > 0);
  const hasGames = !!(data?.edu_games && data.edu_games.length > 0);
  const hasSimulations = !!data?.simulation;
  const hasPractices = !!(data?.practices && data.practices.length > 0);
  const hasQuestions = !!(data?.questions && data.questions.length > 0);
  const hasChallenges = !!(data?.challenges && data.challenges.length > 0);
  const hasTest = !!data?.test;
  const hasClassrooms = !!((data?.classrooms && data.classrooms.length > 0) || (data?.classroomsid && data.classroomsid.length > 0) || data?.classroom_id || data?.classroom);

  const phases = [
    {
      id: 'learn' as Phase,
      label: '1. مرحلة التعلم والاستكشاف',
      Icon: Compass,
      activeColor: 'bg-gradient-to-r from-emerald-600 to-teal-600',
      shadowColor: 'shadow-emerald-500/25',
      borderColor: 'border-emerald-400/40',
      textColor: 'text-emerald-400',
      activities: [
        { id: 'classrooms', label: 'الحصة الافتراضية التفاعلية', icon: Users, color: 'emerald', available: hasClassrooms },
        { id: 'printed', label: 'صفحات الكتاب المطبوع', icon: BookOpen, color: 'emerald', available: hasPrinted },
        { id: 'html_file', label: 'الدرس التفاعلي HTML', icon: MonitorPlay, color: 'sky', available: hasHtml },
        { id: 'videos', label: 'فيديوهات شروحات', icon: Video, color: 'rose', available: hasVideos },
        { id: 'generated_video', label: 'فيديو توليدي AI', icon: Sparkles, color: 'purple', available: hasGeneratedVideo },
        { id: 'slides', label: 'الشرائح والعروض', icon: Presentation, color: 'indigo', available: hasSlides },
      ],
    },
    {
      id: 'practice' as Phase,
      label: '2. مرحلة التدريب والتفاعل',
      Icon: Gamepad2,
      activeColor: 'bg-gradient-to-r from-amber-500 to-orange-600',
      shadowColor: 'shadow-amber-500/25',
      borderColor: 'border-amber-400/40',
      textColor: 'text-amber-400',
      activities: [
        { id: 'flashcards', label: 'البطاقات التعليمية', icon: Layers, color: 'amber', available: hasFlashcards },
        { id: 'edu_games', label: 'الألعاب التعليمية', icon: Dices, color: 'purple', available: hasGames },
        { id: 'simulations', label: 'المحاكاة والتجارب', icon: Cpu, color: 'cyan', available: hasSimulations },
        { id: 'practices', label: 'التمارين والأنشطة', icon: PenTool, color: 'emerald', available: hasPractices },
      ],
    },
    {
      id: 'apply' as Phase,
      label: '3. مرحلة التطبيق والتقييم',
      Icon: Rocket,
      activeColor: 'bg-gradient-to-r from-rose-600 to-pink-600',
      shadowColor: 'shadow-rose-500/25',
      borderColor: 'border-rose-400/40',
      textColor: 'text-rose-400',
      activities: [
        { id: 'questions', label: 'بنك الأسئلة', icon: MessageSquareQuote, color: 'sky', available: hasQuestions },
        { id: 'challenges', label: 'تحديات تنافسية', icon: Award, color: 'amber', available: hasChallenges },
        { id: 'test', label: 'الاختبار التقييمي', icon: Star, color: 'rose', available: hasTest },
      ],
    },
  ];

  const currentPhase = phases.find(p => p.id === activePhase) || phases[0];
  const recommendedActivityId = isAdaptiveMode ? (currentPhase?.activities[0]?.id || null) : null;

  const renderActivityContent = () => {
    if (!data) return <EmptyState icon={BookOpen} message="لا توجد بيانات للدرس" color="text-slate-400" />;
    switch (activeActivity) {
      case 'printed': return <PrintedPagesViewer data={data} customBuckets={customBuckets} />;
      case 'html_file': return <HtmlViewer data={data} customBuckets={customBuckets} mode="file" />;
      case 'html_view': return <HtmlViewer data={data} customBuckets={customBuckets} mode="view" />;
      case 'content': return <ContentReader pages={data.content_pages || []} data={data} customBuckets={customBuckets} />;
      case 'videos': return <VideoPlayer videos={data.youtube_resources || []} />;
      case 'generated_video': return <VideoPlayer videos={data.generated_video ? [data.generated_video] : []} />;
      case 'slides': return <PlaceholderSection icon={Presentation} title="الشرائح التعليمية" message="عرض ملخص المفاهيم والشرائح" color="text-purple-400" />;
      case 'flashcards': return <FlashcardDeck flashcards={data.flashcards || []} />;
      case 'edu_games': return <PlaceholderSection icon={Dices} title="الألعاب التعليمية" message="ألعاب تفاعلية لترسيخ المعلومات" color="text-purple-400" />;
      case 'simulations': return <PlaceholderSection icon={Cpu} title="المحاكاة العلمية" message="مختبر افتراضي تفاعلي" color="text-amber-400" />;
      case 'practices': return <PlaceholderSection icon={PenTool} title="التمارين" message="تدريبات عملية مخصصة للدرس" color="text-emerald-400" />;
      case 'questions': return <QuestionBank questions={data.questions || []} userRole={userRole} />;
      case 'challenges': return <PlaceholderSection icon={Award} title="تحديات الدرس" message="أسئلة وتحديات تنافسية" color="text-amber-400" />;
      case 'test': return <QuestionBank questions={data.test?.questions || data.questions || []} userRole={userRole} isTest={true} />;
      case 'classrooms': return <ClassroomViewer data={data} customBuckets={customBuckets} />;
      default: return <EmptyState icon={BookOpen} message="اختر نشاطاً لبدء العرض" color="text-slate-400" />;
    }
  };

  return (
    <div className={`w-full min-h-[85vh] bg-slate-950 text-slate-100 font-sans p-2 sm:p-4 md:p-8 transition-all duration-700 ease-out relative overflow-hidden ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`} dir="rtl">
      {/* Playful Kids Ambient Glow background */}
      <motion.div animate={{ rotate: 360, scale: [1, 1.15, 1] }} transition={{ duration: 22, repeat: Infinity, ease: "linear" }} className="absolute top-[-25%] right-[-15%] w-[850px] h-[850px] bg-gradient-to-br from-cyan-500/15 via-emerald-500/15 to-transparent rounded-full blur-[160px] pointer-events-none mix-blend-screen" />
      <motion.div animate={{ rotate: -360, scale: [1, 1.2, 1] }} transition={{ duration: 28, repeat: Infinity, ease: "linear" }} className="absolute bottom-[-15%] left-[-15%] w-[700px] h-[700px] bg-gradient-to-tr from-purple-500/15 via-pink-500/15 to-transparent rounded-full blur-[160px] pointer-events-none mix-blend-screen" />

      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8 relative z-10">
        {/* Header bar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-3 bg-slate-900/80 border border-white/10 backdrop-blur-2xl p-3 sm:px-6 rounded-3xl shadow-xl shadow-black/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-emerald-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-cyan-500/20">
              <GraduationCap size={22} />
            </div>
            <div>
              <span className="text-cyan-300 font-black text-xs sm:text-sm bg-cyan-950/60 border border-cyan-500/30 px-3 py-1 rounded-full flex items-center gap-1.5 w-fit">
                <Sparkles size={12} className="text-cyan-400 animate-pulse" />
                {data.lesson_name || 'الدرس'}
              </span>
            </div>
          </div>

          {userRole === 'student' && (
            <div className="flex items-center gap-3 bg-slate-950/60 px-4 py-1.5 rounded-2xl border border-white/10 shadow-inner">
              <div className="relative w-11 h-11 flex items-center justify-center">
                <svg className="w-11 h-11 -rotate-90" viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-slate-800" />
                  <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={2 * Math.PI * 20} strokeDashoffset={2 * Math.PI * 20 * (1 - lessonMastery / 100)} className={`transition-all duration-1000 ease-out ${lessonMastery >= 90 ? 'text-emerald-400' : lessonMastery >= 70 ? 'text-cyan-400' : lessonMastery >= 40 ? 'text-amber-400' : 'text-slate-500'}`} />
                </svg>
                <span className="absolute text-[10px] font-black text-white">{lessonMastery}%</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400">مستوى إتقان البطل</span>
                <span className={`text-[11px] font-black ${getMasteryLevel(lessonMastery).color}`}>{getMasteryLevel(lessonMastery).label}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <div className="flex bg-slate-950 p-1 rounded-2xl border border-white/10 shadow-inner">
              <button onClick={() => setUserRole('student')} className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${userRole === 'student' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>
                <User size={13} />
                <span>طالب</span>
              </button>
              <button onClick={() => setUserRole('teacher')} className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${userRole === 'teacher' ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'}`}>
                <Shield size={13} />
                <span>معلم</span>
              </button>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-2 rounded-2xl border border-white/10 cursor-pointer shadow-md" onClick={() => setIsAdaptiveMode(!isAdaptiveMode)}>
              <Navigation size={16} className={isAdaptiveMode ? 'text-emerald-400 animate-bounce' : 'text-slate-500'} />
              <span className="text-xs font-bold text-slate-300 hidden sm:inline">التوجيه الذكي</span>
              <div className={`w-8 h-5 rounded-full transition-colors p-0.5 ${isAdaptiveMode ? 'bg-emerald-500' : 'bg-slate-700'}`}>
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${isAdaptiveMode ? 'translate-x-3' : 'translate-x-0'}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Phases Navigator Tabs */}
        <div className="flex overflow-x-auto gap-3 sm:gap-4 pb-2 pt-1 justify-center no-scrollbar">
          {phases.map((phase) => {
            const isActive = activePhase === phase.id;
            const PhaseIcon = phase.Icon;
            return (
              <button
                key={phase.id}
                onClick={() => setActivePhase(phase.id)}
                className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl font-black transition-all text-xs sm:text-sm border shadow-lg ${isActive ? `${phase.activeColor} text-white ${phase.shadowColor} scale-105 -translate-y-0.5 ${phase.borderColor}` : 'bg-slate-900/80 border-white/10 text-slate-400 hover:bg-slate-800/90 hover:text-white'}`}
              >
                <div className={`p-1.5 rounded-xl ${isActive ? 'bg-black/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                  <PhaseIcon size={20} strokeWidth={2.5} />
                </div>
                <span>{phase.label}</span>
              </button>
            );
          })}
        </div>

        {/* Activity Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 pb-10" dir="rtl">
          {currentPhase?.activities.filter((act) => act.available).map((act) => {
            const ActIcon = act.icon;
            const isAvailable = act.available;
            const iv = !!visitedActivities[`${data.lesson_code}_${act.id}`];
            const vv = getViewCount(act.id);
            const isRec = isAdaptiveMode && recommendedActivityId === act.id && isAvailable;

            const clr: Record<string, any> = {
              emerald: { bg: 'from-emerald-500/25 via-emerald-600/10 to-transparent', icon: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30', glow: 'from-emerald-400/40', ring: 'ring-emerald-500/30', text: 'group-hover:text-emerald-300' },
              sky: { bg: 'from-sky-500/25 via-sky-600/10 to-transparent', icon: 'bg-sky-500/20 text-sky-300 border-sky-400/30', glow: 'from-sky-400/40', ring: 'ring-sky-500/30', text: 'group-hover:text-sky-300' },
              cyan: { bg: 'from-cyan-500/25 via-cyan-600/10 to-transparent', icon: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30', glow: 'from-cyan-400/40', ring: 'ring-cyan-500/30', text: 'group-hover:text-cyan-300' },
              amber: { bg: 'from-amber-500/25 via-amber-600/10 to-transparent', icon: 'bg-amber-500/20 text-amber-300 border-amber-400/30', glow: 'from-amber-400/40', ring: 'ring-amber-500/30', text: 'group-hover:text-amber-300' },
              rose: { bg: 'from-rose-500/25 via-rose-600/10 to-transparent', icon: 'bg-rose-500/20 text-rose-300 border-rose-400/30', glow: 'from-rose-400/40', ring: 'ring-rose-500/30', text: 'group-hover:text-rose-300' },
              purple: { bg: 'from-purple-500/25 via-purple-600/10 to-transparent', icon: 'bg-purple-500/20 text-purple-300 border-purple-400/30', glow: 'from-purple-400/40', ring: 'ring-purple-500/30', text: 'group-hover:text-purple-300' },
              indigo: { bg: 'from-indigo-500/25 via-indigo-600/10 to-transparent', icon: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30', glow: 'from-indigo-400/40', ring: 'ring-indigo-500/30', text: 'group-hover:text-indigo-300' },
            };

            const cc = clr[(act as any).color] || clr.emerald;
            const isBig = act.id === 'classrooms';

            return (
              <motion.div
                key={act.id}
                whileHover={isAvailable ? { y: -6, scale: 1.05 } : {}}
                whileTap={isAvailable ? { scale: 0.95 } : {}}
                onClick={() => {
                  if (!isAvailable) return;
                  if (data.lesson_code) markActivityVisited(data.lesson_code, act.id);
                  setActiveActivity(act.id as ActivityType);
                  setIsActivityModalOpen(true);
                }}
                className={`group relative flex flex-col items-center gap-2.5 p-4 sm:p-5 rounded-[2rem] transition-all duration-300 ${isBig ? 'col-span-full max-w-md mx-auto sm:p-6' : ''} ${
                  isAvailable
                    ? `cursor-pointer bg-gradient-to-b ${cc.bg} border border-white/10 hover:border-white/20 shadow-xl hover:shadow-2xl hover:shadow-black/50 ring-1 ring-inset ${cc.ring}`
                    : 'cursor-not-allowed bg-slate-900/40 border border-white/5 opacity-40 grayscale-[40%]'
                }`}
              >
                {isAvailable && (
                  <div className={`absolute top-0 right-0 ${isBig ? 'w-32 h-32' : 'w-20 h-20'} bg-gradient-to-br ${cc.glow} to-transparent rounded-full blur-2xl pointer-events-none opacity-30 group-hover:opacity-70 transition-opacity`} />
                )}
                
                <div className={`relative z-10 rounded-2xl flex items-center justify-center border transition-all duration-300 shadow-lg ${isBig ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-12 h-12 sm:w-14 sm:h-14'} ${
                  isAvailable ? `${cc.icon} group-hover:scale-110` : 'bg-slate-800/80 text-slate-500 border-white/5'
                }`}>
                  <ActIcon size={isBig ? 32 : 24} strokeWidth={2.2} />
                </div>

                <h4 className={`relative z-10 font-black text-center leading-tight transition-colors ${isBig ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'} ${
                  isAvailable ? `text-white ${cc.text}` : 'text-slate-500'
                }`}>
                  {act.label}
                </h4>

                <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-bold bg-slate-900/60 px-2 py-0.5 rounded-full border border-white/5 text-slate-400">
                  <Eye size={11} className={isAvailable ? 'text-cyan-400' : 'text-slate-600'} />
                  <span>{isAvailable ? `${vv} مشاهدة` : 'غير متوفر'}</span>
                </div>

                <div className="relative z-10 flex gap-1.5 flex-wrap justify-center mt-0.5">
                  {isRec && (
                    <span className="text-[8px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 flex items-center gap-1 shadow-lg shadow-amber-500/20">
                      <Sparkles size={8} className="animate-spin" /> موصى به
                    </span>
                  )}
                  {isAvailable ? (
                    <span className={`text-[8px] font-black px-2 py-0.5 rounded-full border ${iv ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300' : 'bg-slate-800 border-white/10 text-slate-400'}`}>
                      {iv ? '✓ تم الحل' : '✨ متاح'}
                    </span>
                  ) : (
                    <span className="text-[8px] font-bold px-2 py-0.5 rounded-full bg-slate-800/80 border border-white/5 text-slate-500">
                      قريباً
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

      {/* Lesson Notes Section */}
      {data?.lesson_code && (
        <div className="max-w-4xl mx-auto mt-8 bg-slate-900/60 border border-white/5 rounded-3xl p-6 sm:p-8 backdrop-blur-md shadow-2xl">
          <NoteSection targetId={data.lesson_code} targetType="lesson" />
        </div>
      )}
      </div>

      {/* Full-screen Dialogue / Modal for Activity viewing */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isActivityModalOpen && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md p-0 sm:p-2" dir="rtl">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.2 }}
                className={`w-full h-full ${['printed', 'html_file', 'html_view'].includes(activeActivity || '') ? 'max-w-none max-h-none rounded-none border-none' : 'max-w-7xl max-h-[96vh] rounded-3xl border border-white/10'} bg-slate-900 shadow-2xl flex flex-col overflow-hidden relative`}
              >
                {/* Modal Topbar - Hidden for full printed view */}
                {!['printed', 'html_file', 'html_view'].includes(activeActivity || '') ? (
                  <div className="h-14 bg-slate-950/80 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-cyan-400 bg-cyan-950/60 px-3 py-1 rounded-full border border-cyan-500/30">
                        {data.lesson_name || 'الدرس'}
                      </span>
                      <h3 className="text-sm font-bold text-white hidden sm:block">
                        {currentPhase?.activities.find(a => a.id === activeActivity)?.label}
                      </h3>
                    </div>

                    <button
                      onClick={closeActivityModal}
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors active:scale-95"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={closeActivityModal}
                    className="fixed top-3 left-4 z-[100] w-10 h-10 rounded-full bg-slate-900/90 border border-slate-700/80 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center shadow-2xl transition-all active:scale-95"
                    title="إغلاق"
                  >
                    <X size={20} />
                  </button>
                )}

                {/* Modal Body */}
                <div className={`flex-1 overflow-y-auto custom-scrollbar bg-slate-950 ${['printed', 'html_file', 'html_view'].includes(activeActivity || '') ? 'p-0' : 'p-2 sm:p-4'}`}>
                  {renderActivityContent()}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
