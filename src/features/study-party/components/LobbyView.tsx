import React, { useMemo } from 'react';
import {
  Sparkles,
  X,
  Video,
  Radio,
  Zap,
  Mic,
  Wifi,
  Users,
  Trophy,
  Gem,
  Clock,
  ArrowRight,
  Flame,
  BookOpen,
  Layers,
  FlaskConical,
  Target,
  RefreshCw,
  Headphones,
  HelpCircle,
  Loader2
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { WhatsAppIcon } from '../../../components/ui';
import { StudyTaskList } from './StudyTools/StudyTaskList';
import type { CourseData } from '../../../components/CourseCard';
import type {
  CourseStructureData,
  LessonStructureSummary,
  UnitStructureSummary
} from '../../../services/courseApi';
import type {
  HonorEntry,
  LiveClassSession,
  NetworkProfile,
  PartyStageView,
  StudyTaskItem,
  VideoProvider
} from '../types';
import type { LessonResourcesSummary } from '../hooks/useTargetLessonResources';

interface LobbyViewProps {
  initialTitle?: string;
  sessionTitle?: string;
  onClose?: () => void;
  isCreatingMeet: boolean;
  onStartMeet: (provider: VideoProvider, initialView?: PartyStageView) => void;
  networkProfile: NetworkProfile;
  setNetworkProfile: (profile: NetworkProfile) => void;
  customMeetInput: string;
  setCustomMeetInput: (val: string) => void;
  onJoinCustomMeet: (input: string) => void;
  onJoinLiveSession?: (shareToken: string) => void;
  // Dynamic data
  userXp?: number;
  userStreak?: number;
  gemsBalance?: number;
  todaySessions?: number;
  activeGrade?: string;
  liveSessions?: LiveClassSession[];
  loadingSessions?: boolean;
  onRefreshSessions?: () => void;
  honorBoard?: HonorEntry[];
  loadingHonor?: boolean;
  isGuest?: boolean;
  // Target Lesson & Resources context
  hasFixedCourse?: boolean;
  courseCatalog?: CourseData[];
  selectedCourseSlug?: string;
  onSelectCourseSlug?: (slug: string) => void;
  activeCourseData?: CourseStructureData | null;
  units?: UnitStructureSummary[];
  selectedUnitIdx?: number;
  selectedLessonIdx?: number;
  onSelectTargetLesson?: (uIdx: number, lIdx: number) => void;
  currentLesson?: LessonStructureSummary | null;
  loadingCourse?: boolean;
  loadingLesson?: boolean;
  resourceSummary?: LessonResourcesSummary;
  targetCourseTitle?: string;
  targetLessonTitle?: string;
  // Study checklist
  tasks?: StudyTaskItem[];
  onAddTask?: (text: string, subject?: string) => void;
  onToggleTask?: (taskId: string) => void;
  onRemoveTask?: (taskId: string) => void;
  onClearCompletedTasks?: () => void;
  onOpenGuide?: () => void;
  onShareWhatsApp?: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  initialTitle,
  sessionTitle = '',
  onClose,
  isCreatingMeet,
  onStartMeet,
  networkProfile,
  setNetworkProfile,
  customMeetInput,
  setCustomMeetInput,
  onJoinCustomMeet,
  onJoinLiveSession,
  userXp = 0,
  userStreak = 0,
  gemsBalance = 0,
  todaySessions = 0,
  activeGrade = '10',
  liveSessions = [],
  loadingSessions = false,
  onRefreshSessions = () => {},
  honorBoard = [],
  loadingHonor = false,
  isGuest = false,
  hasFixedCourse = false,
  courseCatalog = [],
  selectedCourseSlug = '',
  onSelectCourseSlug,
  activeCourseData,
  units = [],
  selectedUnitIdx = 0,
  selectedLessonIdx = 0,
  onSelectTargetLesson,
  currentLesson,
  loadingCourse = false,
  loadingLesson = false,
  resourceSummary,
  targetCourseTitle,
  targetLessonTitle,
  tasks = [],
  onAddTask = () => {},
  onToggleTask = () => {},
  onRemoveTask = () => {},
  onClearCompletedTasks = () => {},
  onOpenGuide,
  onShareWhatsApp
}) => {
  const handleJoinSession = (token: string) => {
    if (onJoinLiveSession) {
      onJoinLiveSession(token);
    } else if (typeof window !== 'undefined' && window.location?.assign) {
      window.location.assign(`/session/${token}`);
    }
  };

  const networkEstimate =
    networkProfile === '2g_voice'
      ? '~10 MB/س'
      : networkProfile === '3g_saver'
        ? '~30 MB/س'
        : '~150 MB/س';

  const uniqueCatalogCourses = useMemo(() => {
    const seen = new Set<string>();
    return courseCatalog.filter(c => {
      const key = c.subject_code || c.filename;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courseCatalog]);

  const currentUnit = units[selectedUnitIdx] || null;
  const currentUnitLessons = currentUnit?.lessons || [];
  const resolvedCourseLabel = targetCourseTitle || activeCourseData?.title || '';
  const resolvedLessonLabel = targetLessonTitle || currentLesson?.lesson_name || '';
  const activeHeadline = resolvedLessonLabel || initialTitle || sessionTitle || resolvedCourseLabel;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 relative z-10 text-right">
      {/* ── Clean Header + Live Personal Stats Bar ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-indigo-400">
              <Sparkles className="w-4 h-4" />
              <span>مساحة المذاكرة والتركيز • الصف {activeGrade}</span>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-all flex items-center gap-1.5 text-xs font-bold lg:hidden cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
                <span>إغلاق</span>
              </button>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
            {activeHeadline ? `جلسة مذاكرة: ${activeHeadline}` : 'مساحة المذاكرة والتركيز الذكية'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            حدّد الدرس المستهدف لاستخدام صفحات الكتاب والبطاقات والتمارين مباشرة داخل غرفتك الفردية أو مع زملائك.
          </p>
        </div>

        {/* Live User Metrics + Guide + WhatsApp + Desktop Close */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/25 text-orange-300 text-xs font-bold flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            <span>{userStreak} يوم</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-bold flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-mono">{userXp} XP</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
            <Gem className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono">{gemsBalance}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-300 text-xs font-bold flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-sky-400" />
            <span>{todaySessions} جلسات اليوم</span>
          </div>

          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="px-3 py-1.5 min-h-[40px] rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 text-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="عرض شرح طريقة الاستخدام"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-300" />
              <span>كيف أستخدمها؟</span>
            </button>
          )}

          {onShareWhatsApp && (
            <button
              type="button"
              onClick={onShareWhatsApp}
              className="px-3 py-1.5 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer shrink-0"
              title="دعوة زميل عبر واتساب"
            >
              <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
              <span>دعوة واتساب</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-all items-center gap-1.5 text-xs font-bold active:scale-95 cursor-pointer"
              title="العودة"
            >
              <X className="w-4 h-4" />
              <span>العودة</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Target Lesson & Resources Selector ── */}
      <div className="bg-slate-900/85 border border-indigo-500/30 rounded-2xl p-4 space-y-3 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-white">
            <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>الدرس المستهدف وموارده:</span>
            {resolvedCourseLabel && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px]">
                {resolvedCourseLabel}
              </span>
            )}
          </div>

          {resolvedLessonLabel && (
            <button
              type="button"
              onClick={() => onStartMeet('solo', 'resources')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>فتح أنشطة وموارد الدرس الآن</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {!hasFixedCourse && onSelectCourseSlug && (
            <select
              aria-label="اختر المقرر"
              value={selectedCourseSlug}
              onChange={(e) => onSelectCourseSlug(e.target.value)}
              className="min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-indigo-500"
            >
              <option value="">-- اختر المقرر الدراسي --</option>
              {uniqueCatalogCourses.map(c => {
                const slug = c.subject_code || c.filename;
                return (
                  <option key={slug} value={slug}>
                    {c.title}
                  </option>
                );
              })}
            </select>
          )}

          {units.length > 0 && onSelectTargetLesson && (
            <select
              aria-label="اختر الوحدة"
              value={selectedUnitIdx}
              onChange={(e) => onSelectTargetLesson(Number(e.target.value), 0)}
              className="min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-indigo-500"
            >
              {units.map((u, idx) => (
                <option key={u.id || idx} value={idx}>
                  {u.unit_name || `الوحدة ${idx + 1}`}
                </option>
              ))}
            </select>
          )}

          {currentUnitLessons.length > 0 && onSelectTargetLesson && (
            <select
              aria-label="اختر الدرس المستهدف"
              value={selectedLessonIdx}
              onChange={(e) => onSelectTargetLesson(selectedUnitIdx, Number(e.target.value))}
              className="min-h-[44px] bg-slate-950 border border-indigo-500/40 rounded-xl px-3 py-2 text-xs font-bold text-indigo-200 outline-none focus:border-indigo-400"
            >
              {currentUnitLessons.map((l, idx) => (
                <option key={l.id || idx} value={idx}>
                  {l.lesson_name || `الدرس ${idx + 1}`}
                </option>
              ))}
            </select>
          )}
        </div>

        {(loadingCourse || loadingLesson) ? (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
            <span>جاري تحضير أنشطة وموارد الدرس...</span>
          </div>
        ) : resourceSummary?.hasAny ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {resourceSummary.availableKinds.includes('printed') && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                <span>الكتاب ({resourceSummary.counts.pages} ص)</span>
              </span>
            )}
            {resourceSummary.availableKinds.includes('html_view') && (
              <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>درس تفاعلي</span>
              </span>
            )}
            {resourceSummary.counts.videos > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold flex items-center gap-1">
                <Video className="w-3 h-3" />
                <span>{resourceSummary.counts.videos} فيديو</span>
              </span>
            )}
            {resourceSummary.counts.flashcards > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold flex items-center gap-1">
                <Layers className="w-3 h-3" />
                <span>{resourceSummary.counts.flashcards} بطاقة</span>
              </span>
            )}
            {resourceSummary.counts.simulations > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold flex items-center gap-1">
                <FlaskConical className="w-3 h-3" />
                <span>{resourceSummary.counts.simulations} محاكاة</span>
              </span>
            )}
            {resourceSummary.counts.practices > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 font-bold flex items-center gap-1">
                <HelpCircle className="w-3 h-3" />
                <span>{resourceSummary.counts.practices} سؤال وتمرين</span>
              </span>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            اختر المقرر والدرس أعلاه لإتاحة الكتاب المدرسي، الشرح التفاعلي، البطاقات والتمارين مباشرة داخل جلستك.
          </p>
        )}
      </div>

      {/* ── 3 In-Platform Study Modes (Solo Focus + Native Voice + In-App Video) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => onStartMeet('solo')}
          disabled={isCreatingMeet}
          className="group relative bg-gradient-to-br from-indigo-950/90 via-slate-900 to-slate-900 p-5 rounded-2xl border border-indigo-500/50 hover:border-indigo-400 transition-all cursor-pointer flex flex-col justify-between gap-4 text-right hover:-translate-y-0.5 shadow-lg"
        >
          <div className="flex items-start justify-between w-full">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center border border-indigo-500/30 group-hover:scale-105 transition-transform">
              <Headphones className="w-5 h-5" />
            </div>
            <span className="text-[10px] bg-indigo-500/25 text-indigo-200 font-black px-2.5 py-0.5 rounded-full border border-indigo-400/40">
              دخول فوري • 0 بيانات
            </span>
          </div>

          <div>
            <h3 className="text-base font-black text-white group-hover:text-indigo-300 transition-colors">
              جلسة تركيز فردية 🎯
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              مؤقت بومودورو (+25/+50 نقطة)، موارد الدرس، خطة المهام، أصوات الهدوء والمفكرة.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-indigo-300 w-full">
            <span>ابدأ التركيز الآن</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartMeet('native_voice')}
          disabled={isCreatingMeet}
          className="group relative bg-slate-900/90 p-5 rounded-2xl border border-emerald-500/40 hover:border-emerald-400 transition-all cursor-pointer flex flex-col justify-between gap-4 text-right hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between w-full">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 group-hover:scale-105 transition-transform">
              <Radio className="w-5 h-5" />
            </div>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-black px-2.5 py-0.5 rounded-full border border-emerald-500/30">
              توفير 95% نت
            </span>
          </div>

          <div>
            <h3 className="text-base font-black text-white group-hover:text-emerald-300 transition-colors">
              غرفة صوتية خفيفة 🎙️
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              الأفضل لشبكات اليمن 2G/3G: صوت خفيف + تصفح متزامن لأنشطة الدرس ودردشة الغرفة.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-emerald-400 w-full">
            <span>إنشاء غرفة صوتية</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartMeet('in_app')}
          disabled={isCreatingMeet}
          className="group relative bg-slate-900/90 p-5 rounded-2xl border border-sky-500/35 hover:border-sky-400 transition-all cursor-pointer flex flex-col justify-between gap-4 text-right hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between w-full">
            <div className="w-11 h-11 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-500/30 group-hover:scale-105 transition-transform">
              <Video className="w-5 h-5" />
            </div>
            <span className="text-[10px] bg-sky-500/20 text-sky-300 font-black px-2.5 py-0.5 rounded-full border border-sky-500/30">
              فيديو مدمج (WiFi)
            </span>
          </div>

          <div>
            <h3 className="text-base font-black text-white group-hover:text-sky-300 transition-colors">
              غرفة فيديو تفاعلية
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              مشاركة الشاشة والفيديو داخل المنصة مع موارد الدرس (يفضل اتصال WiFi، وقد يتطلب دخول Jitsi).
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-bold text-sky-400 w-full">
            <span>فتح غرفة فيديو</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </button>
      </div>

      {/* ── Compact Inline Strip: Network Saver + Join Room by Code ── */}
      <div className="bg-slate-900/75 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 ml-1">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>وضع الشبكة:</span>
          </span>
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
            <button
              type="button"
              aria-pressed={networkProfile === '2g_voice'}
              onClick={() => setNetworkProfile('2g_voice')}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                networkProfile === '2g_voice'
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Mic className="w-3 h-3" />
              <span>2G صوت</span>
            </button>
            <button
              type="button"
              aria-pressed={networkProfile === '3g_saver'}
              onClick={() => setNetworkProfile('3g_saver')}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                networkProfile === '3g_saver'
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Zap className="w-3 h-3" />
              <span>3G مخفف</span>
            </button>
            <button
              type="button"
              aria-pressed={networkProfile === 'wifi_standard'}
              onClick={() => setNetworkProfile('wifi_standard')}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                networkProfile === 'wifi_standard'
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Wifi className="w-3 h-3" />
              <span>WiFi</span>
            </button>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
            {networkEstimate}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <input
            type="text"
            placeholder="أدخل كود الغرفة (مثال: yem-study-123)"
            value={customMeetInput}
            onChange={(e) => setCustomMeetInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onJoinCustomMeet(customMeetInput)}
            className="bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 min-h-[40px] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 flex-1 lg:w-64"
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => onJoinCustomMeet(customMeetInput)}
            disabled={!customMeetInput.trim()}
            className="px-4 py-2 min-h-[40px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            انضمام
          </button>
        </div>
      </div>

      {/* ── Dynamic Bottom Grid: Study Plan & Live Sessions + Honor Board ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <StudyTaskList
            tasks={tasks}
            sessionTitle={sessionTitle}
            onAddTask={onAddTask}
            onToggleTask={onToggleTask}
            onRemoveTask={onRemoveTask}
            onClearCompletedTasks={onClearCompletedTasks}
            variant="lobby"
          />

          {/* Dynamic Live & Scheduled Class Sessions from Supabase */}
          <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>الجلسات المباشرة والمجدولة</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  حصص وجلسات استذكار حقيقية منشأة عبر المنصة
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshSessions}
                disabled={loadingSessions}
                className="p-2 min-h-[38px] min-w-[38px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                title="تحديث الجلسات"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", loadingSessions && "animate-spin")} />
              </button>
            </div>

            {loadingSessions ? (
              <div className="space-y-2.5">
                {[1, 2].map(i => (
                  <div key={i} className="h-16 rounded-2xl bg-slate-950/60 border border-slate-800 animate-pulse" />
                ))}
              </div>
            ) : liveSessions.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-950/60 border border-slate-800/80 text-center space-y-1.5">
                <p className="text-xs font-bold text-slate-300">لا توجد جلسات عامة مجدولة حالياً</p>
                <p className="text-[11px] text-slate-500">
                  يمكنك بدء جلسة تركيز فردية أو إنشاء غرفة صوتية خاصة ومشاركة رمزها مع زملائك.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {liveSessions.map(sess => {
                  const isLive = sess.status === 'live';
                  return (
                    <div
                      key={sess.id}
                      className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 hover:border-sky-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1",
                              isLive
                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                                : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                            )}
                          >
                            {isLive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />}
                            <span>{isLive ? 'مباشر الآن' : 'مجدولة'}</span>
                          </span>
                          {sess.subject && (
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md">
                              {sess.subject} {sess.grade ? `• الصف ${sess.grade}` : ''}
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs sm:text-sm font-black text-white truncate">{sess.title}</h4>
                        <div className="flex items-center gap-3 text-[11px] text-slate-400">
                          {sess.teacher_name && <span>أ. {sess.teacher_name}</span>}
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{sess.duration_minutes} دقيقة</span>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleJoinSession(sess.share_token)}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <span>دخول الحصة</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right (1 col): Dynamic Honor Board from /api/leaderboard */}
        <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>لوحة شرف المتفوقين</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                أكثر الطلاب تفاعلاً وإنجازاً على المنصة
              </p>
            </div>

            {isGuest ? (
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
                <p className="text-xs font-bold text-slate-300">سجّل حسابك لحفظ تقدمك ونقاطك</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  كل جلسة بومودورو تنجزها تضيف +25 إلى +50 نقطة خبرة لرصيدك وترفع ترتيبك بين زملائك.
                </p>
              </div>
            ) : loadingHonor ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-12 rounded-2xl bg-slate-950/60 border border-slate-800 animate-pulse" />
                ))}
              </div>
            ) : honorBoard.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
                أكمل جلستك الأولى اليوم لتتصدر قائمة المذاكرة!
              </div>
            ) : (
              <div className="space-y-2">
                {honorBoard.map((entry, idx) => {
                  const medals = ['🥇', '🥈', '🥉'];
                  const badge = medals[idx] || `#${idx + 1}`;
                  return (
                    <div
                      key={entry.user_id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-2xl border",
                        idx === 0
                          ? "bg-amber-500/10 border-amber-500/30"
                          : "bg-slate-950/80 border-slate-800"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-black text-sm w-6 text-center shrink-0">{badge}</span>
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center font-bold text-indigo-300 text-xs shrink-0">
                          {entry.full_name[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{entry.full_name}</div>
                          <div className="text-[10px] text-slate-500">المستوى {entry.level}</div>
                        </div>
                      </div>
                      <span className="text-[11px] bg-slate-800 text-amber-300 font-black px-2.5 py-1 rounded-lg font-mono shrink-0">
                        {entry.total_xp} XP
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-3.5 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-[11px] text-indigo-200 leading-relaxed">
            💡 <strong>مكافأة التركيز:</strong> إتمام جلسة 25د يمنحك <strong>+25 نقطة</strong>، وجلسة التركيز المكثف 50د تمنحك <strong>+50 نقطة 💎</strong> تلقائياً!
          </div>
        </div>
      </div>
    </motion.div>
  );
};
