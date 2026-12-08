import React, { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, ChevronLeft, Download, CheckCircle2, Award, 
  BarChart3, Settings, FileCheck, Layers, Sparkles, 
  Clock, Play, Trash2, Loader2, Check, RefreshCw,
  Zap, Video, Brain, FlaskConical, Trophy, WifiOff,
  RotateCcw, Shuffle, HelpCircle, XCircle, ChevronRight,
  FolderOpen, Bookmark, CheckCircle, Circle, PlayCircle,
  FileText, Flame, Filter, ChevronDown, Users, Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { FeatureGuard, useFeaturesMap, useUiSetting } from '../features';
import { StudentTrackingSummaryCard, studentTrackingAgent } from '../features/student-tracking';
import { GuestLockModal } from './Subscription/GuestLockModal';
import { GuestBanner } from './GuestBanner';
import { GifLoader } from './GifLoader';
import { 
  fetchCourseFlashcardsAndQuestions,
  fetchLessonData,
  type CourseStructureData, 
  type UnitStructureSummary, 
  type LessonStructureSummary,
  type LessonActivityData,
  type ProcessedFlashcard,
  type ProcessedQuestion
} from '../services/courseApi';
import { clearCourseStructureCache } from '../lib/courseStorageCache';
import { getSubjectMeta, formatGrade, formatTerm } from '../lib/subjectIcons';
import { generateImageUrl, cleanUnitCode, cleanLessonCode } from '../lib/utils';
import { buildCourseDeepTutorContexts, findNextRecommendedLesson } from '../lib/courseStudyContext';
import type { CourseLessonContext } from './DeepTutor/deeptutor-types';
import { 
  downloadSingleLesson,
  removeLessonOffline,
  removeUnitOffline,
  getLessonOfflineStatus,
  getCourseDailyDownloadStatus,
  getDownloadedUnits,
  getCourseLessonDownloadStates,
  subscribeLessonDownloadStates,
  type LessonDownloadProgress,
} from '../services/unitOfflineManager';
import { QuotaExceededError } from '../services/contentProtectionService';
import { isMobileApp } from '../lib/mobileBridge';
import { useAutoHideHeader } from '../hooks/useAutoHideHeader';

const StudyParty = lazy(() =>
  import('./StudyParty').then(m => ({ default: m.StudyParty }))
);
const DeepTutorPlugin = lazy(() =>
  import('./DeepTutor').then(m => ({ default: m.DeepTutorPlugin }))
);

const baseImageUrl =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_R2_IMAGE_PAGES_BUCKET_URL) ||
  'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

interface MasterBranchCardProps {
  sc: any;
  branchRaw: any;
  cleanSub: string;
  isActive: boolean;
  onSelect: () => void;
  unitsCount: number;
  lessonsCount: number;
  percent: number;
}

const MasterBranchCard: React.FC<MasterBranchCardProps> = ({
  sc,
  branchRaw,
  cleanSub,
  isActive,
  onSelect,
  unitsCount,
  lessonsCount,
  percent
}) => {
  const [imgError, setImgError] = useState(false);
  const branchTitle = sc.title || branchRaw?.title || sc.subject || sc.filename;
  const branchSubject = branchRaw?.subject || sc.subject || branchTitle;
  const scMeta = getSubjectMeta(branchSubject, branchTitle);
  const BranchIcon = scMeta.icon;

  const rawCover = sc.cover_image_url || branchRaw?.metadata?.cover_image || sc.metadata?.cover_image || branchRaw?.img_url || sc.img_url;
  const initialThumbSrc = rawCover
    ? generateImageUrl(rawCover, baseImageUrl, { ...sc, ...(branchRaw || {}) })
    : `${baseImageUrl}/thumbnails/${sc.subject_code || branchRaw?.subject_code || cleanSub}.webp`;

  return (
    <button
      onClick={onSelect}
      className={`rounded-2xl border text-right transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer group relative flex-1 min-w-[135px] sm:min-w-[160px] lg:min-w-0 shrink-0 lg:shrink snap-start ${
        isActive
          ? 'bg-emerald-950/20 border-emerald-400 shadow-lg shadow-emerald-500/15 ring-2 ring-emerald-400/40 -translate-y-0.5'
          : 'bg-slate-900/80 border-white/10 hover:border-emerald-500/40 hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-md'
      }`}
    >
      {/* ─── Card Thumbnail / Banner ─── */}
      <div className="h-20 sm:h-24 w-full bg-slate-950 relative overflow-hidden flex items-center justify-center border-b border-white/5 shrink-0">
        {!imgError ? (
          <img
            src={initialThumbSrc}
            alt={branchTitle}
            onError={(e: any) => {
              if (!e.target.dataset.stage) {
                e.target.dataset.stage = '1';
                e.target.src = `/api/thumbnails/${sc.subject_code || branchRaw?.subject_code || cleanSub}`;
              } else {
                setImgError(true);
              }
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${scMeta.gradient} flex items-center justify-center relative p-3 group-hover:scale-105 transition-transform duration-500`}>
            <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-white/5 blur-sm pointer-events-none" />
            <div className="absolute -left-4 -top-4 w-16 h-16 rounded-full bg-black/10 blur-xs pointer-events-none" />
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-md">
              <BranchIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
          </div>
        )}

        {/* Gradient shadow for text contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/30 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none">
          {isActive ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black shadow-md flex items-center gap-1 border border-emerald-400">
              <Check className="w-3 h-3" />
              <span>النشط</span>
            </span>
          ) : (
            <span />
          )}
        </div>

        {/* Bottom miniature progress bar */}
        <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-950/60 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* ─── Card Info Body ─── */}
      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-1.5 bg-slate-900/30 w-full">
        <div>
          <h4 className={`text-xs sm:text-sm font-black truncate transition-colors leading-tight ${
            isActive ? 'text-white' : 'text-slate-200 group-hover:text-emerald-300'
          }`}>
            {branchTitle}
          </h4>
        </div>

        <div className="flex items-center justify-between text-[10px] font-bold pt-1 border-t border-white/5 w-full">
          <span className="text-slate-400">الإنجاز</span>
          <span className={percent > 0 ? 'text-emerald-400 font-black' : 'text-slate-500'}>
            {percent}%
          </span>
        </div>
      </div>
    </button>
  );
};

const UNIT_THEMES = [
  {
    name: 'emerald',
    border: 'border-emerald-500/40 hover:border-emerald-400',
    headerBg: 'bg-emerald-950/80',
    headerHover: 'hover:from-emerald-950 hover:via-emerald-900/50 hover:to-slate-900',
    badge: 'bg-emerald-500/25 text-emerald-200 border-emerald-500/40 font-black',
    bar: 'from-emerald-400 to-teal-300',
    text: 'text-emerald-400',
    tagText: 'text-emerald-400',
    iconBg: 'bg-emerald-600 text-slate-950 font-black ring-2 ring-emerald-400/50',
  },
  {
    name: 'sky',
    border: 'border-sky-500/40 hover:border-sky-400',
    headerBg: 'bg-sky-950/80',
    headerHover: 'hover:from-sky-950 hover:via-blue-900/50 hover:to-slate-900',
    badge: 'bg-sky-500/25 text-sky-200 border-sky-500/40 font-black',
    bar: 'from-sky-400 to-blue-300',
    text: 'text-sky-400',
    tagText: 'text-sky-400',
    iconBg: 'bg-sky-600 text-slate-950 font-black ring-2 ring-sky-400/50',
  },
  {
    name: 'violet',
    border: 'border-purple-500/40 hover:border-purple-400',
    headerBg: 'bg-purple-950/80',
    headerHover: 'hover:from-purple-950 hover:via-violet-900/50 hover:to-slate-900',
    badge: 'bg-purple-500/25 text-purple-200 border-purple-500/40 font-black',
    bar: 'from-purple-400 to-pink-300',
    text: 'text-purple-400',
    tagText: 'text-purple-400',
    iconBg: 'bg-purple-600 text-white font-black ring-2 ring-purple-400/50',
  },
  {
    name: 'amber',
    border: 'border-amber-500/40 hover:border-amber-400',
    headerBg: 'bg-amber-950/80',
    headerHover: 'hover:from-amber-950 hover:via-orange-900/50 hover:to-slate-900',
    badge: 'bg-amber-500/25 text-amber-200 border-amber-500/40 font-black',
    bar: 'from-amber-400 to-orange-300',
    text: 'text-amber-400',
    tagText: 'text-amber-400',
    iconBg: 'bg-amber-600 text-slate-950 font-black ring-2 ring-amber-400/50',
  },
  {
    name: 'rose',
    border: 'border-rose-500/40 hover:border-rose-400',
    headerBg: 'bg-rose-950/80',
    headerHover: 'hover:from-rose-950 hover:via-pink-900/50 hover:to-slate-900',
    badge: 'bg-rose-500/25 text-rose-200 border-rose-500/40 font-black',
    bar: 'from-rose-400 to-pink-300',
    text: 'text-rose-400',
    tagText: 'text-rose-400',
    iconBg: 'bg-rose-600 text-white font-black ring-2 ring-rose-400/50',
  },
  {
    name: 'teal',
    border: 'border-teal-500/40 hover:border-teal-400',
    headerBg: 'bg-teal-950/80',
    headerHover: 'hover:from-teal-950 hover:via-cyan-900/50 hover:to-slate-900',
    badge: 'bg-teal-500/25 text-teal-200 border-teal-500/40 font-black',
    bar: 'from-teal-400 to-cyan-300',
    text: 'text-teal-400',
    tagText: 'text-teal-400',
    iconBg: 'bg-teal-600 text-slate-950 font-black ring-2 ring-teal-400/50',
  },
];

type LessonDownloadUiState = 'idle' | 'downloading' | 'paused_or_interrupted' | 'downloaded' | 'error' | 'quota_locked';

interface LessonListRowProps {
  uIdx: number;
  lIdx: number;
  unit: UnitStructureSummary;
  lesson: LessonStructureSummary;
  isDone: boolean;
  isGuestLessonLocked: boolean;
  isDownloaded: boolean;
  downloadState: LessonDownloadUiState;
  density?: 'minimal_one_line' | 'detailed';
  downloadPercent?: number;
  downloadErrorMsg?: string;
  onOpen: (uIdx: number, lIdx: number, unit: UnitStructureSummary, lesson: LessonStructureSummary, isGuestLocked: boolean, isDownloaded: boolean) => void;
  onDownload: (unit: UnitStructureSummary, lesson: LessonStructureSummary, e: React.MouseEvent) => void;
  onRemoveDownload: (unit: UnitStructureSummary, lesson: LessonStructureSummary, e: React.MouseEvent) => void;
}

const LessonListRow = React.memo<LessonListRowProps>(({
  uIdx,
  lIdx,
  unit,
  lesson,
  isDone,
  isGuestLessonLocked,
  isDownloaded,
  downloadState,
  density = 'minimal_one_line',
  downloadPercent,
  downloadErrorMsg,
  onOpen,
  onDownload,
  onRemoveDownload,
}) => (
  <div
    role="button"
    tabIndex={0}
    onClick={() => onOpen(uIdx, lIdx, unit, lesson, isGuestLessonLocked, isDownloaded)}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen(uIdx, lIdx, unit, lesson, isGuestLessonLocked, isDownloaded);
      }
    }}
    style={{ contentVisibility: 'auto', containIntrinsicSize: density === 'detailed' ? '64px' : '52px' }}
    className={`${density === 'detailed' ? 'min-h-[58px] py-3' : 'min-h-[48px] py-2'} px-3 sm:px-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2.5 cursor-pointer group ${
      isGuestLessonLocked
        ? 'border-amber-500/20 bg-slate-900/50 hover:bg-slate-900/80'
        : isDone
        ? 'border-emerald-500/25 bg-emerald-950/15 hover:bg-emerald-950/30'
        : isDownloaded
        ? 'border-teal-500/25 bg-teal-950/15 hover:bg-teal-950/30'
        : 'border-white/5 bg-slate-900/60 hover:bg-slate-800/80 hover:border-white/15'
    }`}
  >
    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
          isGuestLessonLocked
            ? 'bg-amber-500/15 text-amber-400'
            : downloadState === 'downloading'
            ? 'bg-sky-500/20 text-sky-300'
            : isDone
            ? 'bg-emerald-500/20 text-emerald-300'
            : isDownloaded
            ? 'bg-teal-500/20 text-teal-300'
            : 'bg-white/5 text-slate-300 group-hover:text-white'
        }`}
      >
        {isGuestLessonLocked ? (
          <Lock className="w-3.5 h-3.5" />
        ) : downloadState === 'downloading' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isDone ? (
          <CheckCircle2 className="w-4 h-4" />
        ) : (
          <span>{lIdx + 1}</span>
        )}
      </div>

      <div className={`min-w-0 flex-1 ${density === 'detailed' ? 'flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2' : 'flex items-center gap-2'}`}>
        <span className="text-xs sm:text-sm font-bold text-slate-100 group-hover:text-white truncate">
          {lesson.lesson_name}
        </span>
        {lesson.start_page && lesson.end_page && (
          <span className={`${density === 'detailed' ? 'inline' : 'hidden sm:inline'} text-[10px] font-semibold text-slate-500 shrink-0`}>
            ص {lesson.start_page}-{lesson.end_page}
          </span>
        )}
        {isDownloaded && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-400 shrink-0" title="متاح بدون اتصال">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            <span className="hidden sm:inline">أوفلاين</span>
          </span>
        )}
      </div>
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      {!isGuestLessonLocked && (
        downloadState === 'downloading' ? (
          <span
            className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 flex items-center justify-center text-[10px] font-black shrink-0"
            title="جاري تحميل الدرس بدون إنترنت..."
          >
            {typeof downloadPercent === 'number' && downloadPercent > 0 ? `${downloadPercent}%` : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          </span>
        ) : downloadState === 'downloaded' ? (
          <button
            type="button"
            onClick={(e) => onRemoveDownload(unit, lesson, e)}
            className="w-8 h-8 rounded-lg bg-teal-500/15 hover:bg-rose-500/20 text-teal-300 hover:text-rose-300 border border-teal-500/30 hover:border-rose-500/40 flex items-center justify-center transition-colors active:scale-95 cursor-pointer group/dl"
            title="الدرس محفوظ أوفلاين — اضغط لحذف النسخة المحفوظة"
            aria-label={`حذف تحميل ${lesson.lesson_name}`}
          >
            <Check className="w-3.5 h-3.5 group-hover/dl:hidden" />
            <Trash2 className="w-3.5 h-3.5 hidden group-hover/dl:block" />
          </button>
        ) : downloadState === 'error' || downloadState === 'paused_or_interrupted' ? (
          <button
            type="button"
            onClick={(e) => onDownload(unit, lesson, e)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors active:scale-95 cursor-pointer ${
              downloadState === 'paused_or_interrupted'
                ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40'
                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40'
            }`}
            title={
              downloadErrorMsg ||
              (downloadState === 'paused_or_interrupted'
                ? `توقف التحميل عند ${downloadPercent ?? 0}% — اضغط للاستئناف`
                : 'تعذر تحميل الدرس — اضغط لإعادة المحاولة')
            }
            aria-label={`إعادة تحميل ${lesson.lesson_name}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${downloadState === 'paused_or_interrupted' ? 'text-amber-400' : 'text-rose-400'}`} />
          </button>
        ) : downloadState === 'quota_locked' ? (
          <button
            type="button"
            onClick={(e) => onDownload(unit, lesson, e)}
            className="w-8 h-8 rounded-lg bg-slate-800/70 text-slate-500 border border-white/10 flex items-center justify-center cursor-not-allowed opacity-75"
            title="الحد اليومي: يمكن تحميل درس واحد فقط لكل مادة في اليوم الواحد"
            aria-label={`الحد اليومي مكتمل للدرس ${lesson.lesson_name}`}
          >
            <Lock className="w-3.5 h-3.5 text-slate-400" />
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => onDownload(unit, lesson, e)}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 border border-white/10 hover:border-emerald-500/40 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
            title={`تحميل درس "${lesson.lesson_name}" للعمل بدون اتصال`}
            aria-label={`تحميل ${lesson.lesson_name}`}
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
          </button>
        )
      )}
      <ChevronLeft className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors" />
    </div>
  </div>
));
LessonListRow.displayName = 'LessonListRow';

interface CourseOverviewProps {
  courseData: CourseStructureData;
  activeSubcourseSlug: string | null;
  onSwitchSubcourse: (slug: string) => void;
  units: UnitStructureSummary[];
  onSelectLesson: (unitIdx: number, lessonIdx: number) => void;
  onNavigateHome: () => void;
  userRole?: string;
  getLessonMastery?: (lessonCode: string) => number;
}

type OverviewTab = 'units' | 'dashboard' | 'tests' | 'reviews' | 'settings';

export const CourseOverview: React.FC<CourseOverviewProps> = ({
  courseData,
  activeSubcourseSlug,
  onSwitchSubcourse,
  units,
  onSelectLesson,
  onNavigateHome,
  userRole = 'student',
  getLessonMastery = () => 0,
}) => {
  const { progress: authProgress, isGuest } = useAuth();
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string; lessonName?: string; unitName?: string } | null>(null);
  const { activeAcademicYear, isArchiveView } = useAppContext();
  const [activeTab, setActiveTab] = useState<OverviewTab>('units');
  const [expandedUnitIdxs, setExpandedUnitIdxs] = useState<Set<number>>(() => new Set([0]));
  const isMobileNative = isMobileApp();
  const { isHeaderVisible, handleScroll: handleOverviewScroll } = useAutoHideHeader(isMobileNative, true);
  const [lessonDownloadProgress, setLessonDownloadProgress] = useState<Record<string, LessonDownloadProgress>>(() =>
    getCourseLessonDownloadStates(activeSubcourseSlug || courseData.slug || courseData.id || '')
  );
  const [lessonOfflineRevision, setLessonOfflineRevision] = useState<number>(0);
  const [downloadedUnits, setDownloadedUnits] = useState<Set<string>>(() => 
    getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id)
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // ═══ Flashcards State ═══
  const [flashcardFilter, setFlashcardFilter] = useState<'completed' | 'all'>('completed');
  const [flashcardsList, setFlashcardsList] = useState<ProcessedFlashcard[]>([]);
  const [isLoadingFlashcards, setIsLoadingFlashcards] = useState(false);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [masteredCards, setMasteredCards] = useState<Set<string>>(new Set());

  // ═══ Random Test Quiz State ═══
  const [testFilter, setTestFilter] = useState<'completed' | 'all'>('completed');
  const [questionsList, setQuestionsList] = useState<ProcessedQuestion[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [testScore, setTestScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [isTestFinished, setIsTestFinished] = useState(false);
  const [studyPartyConfig, setStudyPartyConfig] = useState<{
    isOpen: boolean;
    unitIdx: number;
    lessonIdx: number;
    initialView: 'session' | 'resources';
    title?: string;
  }>({ isOpen: false, unitIdx: 0, lessonIdx: 0, initialView: 'session' });
  const [deepTutorModal, setDeepTutorModal] = useState<{
    isOpen: boolean;
    lessonContext?: CourseLessonContext;
    selectedUnitIndices?: number[];
    loadingLesson?: boolean;
  }>({ isOpen: false });
  const [selectedRevisionUnitIdxs, setSelectedRevisionUnitIdxs] = useState<number[]>([]);
  const deepTutorSeqRef = useRef(0);
  const { evaluate: evaluateFeature } = useFeaturesMap();
  const studyPartyAccess = evaluateFeature('study-party');
  const deeptutorAccess = evaluateFeature('deeptutor');
  const flashcardsAccess = evaluateFeature('flashcards');
  const trackingAccess = evaluateFeature('student-tracking');
  const isStudyPartyVisible = !studyPartyAccess.isHidden;
  const isDeepTutorVisible = !deeptutorAccess.isHidden;
  const isFlashcardsVisible = !flashcardsAccess.isHidden;
  const isTrackingActive = !trackingAccess.isHidden;

  useEffect(() => {
    const courseKey = activeSubcourseSlug || courseData.slug || courseData.id || '';
    if (!courseKey) return;
    setLessonDownloadProgress(getCourseLessonDownloadStates(courseKey));
    return subscribeLessonDownloadStates(courseKey, (states) => {
      setLessonDownloadProgress(states);
    });
  }, [activeSubcourseSlug, courseData.slug, courseData.id]);

  useEffect(() => {
    if (!studyPartyConfig.isOpen && !deepTutorModal.isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStudyPartyConfig(prev => (prev.isOpen ? { ...prev, isOpen: false } : prev));
        setDeepTutorModal(prev => (prev.isOpen ? { ...prev, isOpen: false } : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studyPartyConfig.isOpen, deepTutorModal.isOpen]);

  const subjectMeta = getSubjectMeta(courseData.subject, courseData.title);
  const SubjectIcon = subjectMeta.icon;

  const studyPartySubject = useMemo((): 'chemistry' | 'physics' | 'math' => {
    const slug = (activeSubcourseSlug || courseData.slug || courseData.id || '').toLowerCase();
    if (slug.includes('chm') || slug.includes('chem')) return 'chemistry';
    if (slug.includes('phy')) return 'physics';
    if (slug.includes('math')) return 'math';
    return 'physics';
  }, [activeSubcourseSlug, courseData.slug, courseData.id]);

  const courseDeepTutorContexts = useMemo(
    () => (deepTutorModal.isOpen ? buildCourseDeepTutorContexts(courseData, units, activeSubcourseSlug) : []),
    [deepTutorModal.isOpen, courseData, units, activeSubcourseSlug]
  );

  const selectedDeepTutorContexts = useMemo(() => {
    if (!deepTutorModal.isOpen) return [];
    if (selectedRevisionUnitIdxs.length > 0) {
      const idxSet = new Set(selectedRevisionUnitIdxs);
      const filtered = units
        .filter((_, idx) => idxSet.has(idx))
        .map(u => {
          const uCode = cleanUnitCode(u.unit_code || '');
          return courseDeepTutorContexts.find(ctx => ctx.unit_code === uCode);
        })
        .filter((ctx): ctx is NonNullable<typeof ctx> => Boolean(ctx));
      if (filtered.length > 0) return filtered;
    }
    return courseDeepTutorContexts;
  }, [deepTutorModal.isOpen, selectedRevisionUnitIdxs, units, courseDeepTutorContexts]);

  const toggleRevisionUnit = useCallback((uIdx: number) => {
    setSelectedRevisionUnitIdxs(prev =>
      prev.includes(uIdx) ? prev.filter(i => i !== uIdx) : [...prev, uIdx].slice(-3)
    );
  }, []);

  const openCourseStudyParty = useCallback(
    (uIdx = 0, lIdx = 0, initialView: 'session' | 'resources' = 'session', lessonTitle?: string) => {
      setStudyPartyConfig({
        isOpen: true,
        unitIdx: uIdx,
        lessonIdx: lIdx,
        initialView,
        title: lessonTitle || `مذاكرة: ${courseData.title}`
      });
    },
    [courseData.title]
  );

  const openCourseDeepTutor = useCallback(() => {
    if (isGuest) {
      setGuestLockModal({
        isOpen: true,
        title: 'المعلم الذكي DeepTutor متاح للطلاب المسجلين',
        description: 'أنشئ حسابك المجاني في ثوانٍ للاستفادة من الشرح التفاعلي وحل التمارين ومراجعة وحدات هذا المقرر بالذكاء الاصطناعي!'
      });
      return;
    }
    deepTutorSeqRef.current++;
    setDeepTutorModal({
      isOpen: true,
      lessonContext: {
        subject_name: courseData.subject || courseData.title,
        subject_code: courseData.subject_code || activeSubcourseSlug || courseData.slug,
        unit_name: selectedRevisionUnitIdxs.length > 0 ? `مراجعة ${selectedRevisionUnitIdxs.length} وحدات` : courseData.title,
        lesson_name: `مراجعة شاملة: ${courseData.title}`
      },
      loadingLesson: false
    });
  }, [isGuest, courseData, activeSubcourseSlug, selectedRevisionUnitIdxs.length]);

  const openLessonDeepTutor = useCallback(
    (uIdx: number, lIdx: number, lesson: LessonStructureSummary, unit: UnitStructureSummary) => {
      if (isGuest) {
        setGuestLockModal({
          isOpen: true,
          title: 'المعلم الذكي DeepTutor متاح للطلاب المسجلين',
          description: 'سجّل حسابك المجاني في ثوانٍ لطرح أسئلتك والحصول على شرح فوري خطوة بخطوة لهذا الدرس!',
          lessonName: lesson.lesson_name,
          unitName: unit.unit_name
        });
        return;
      }

      const cleanU = cleanUnitCode(unit.unit_code || `u${uIdx + 1}`);
      const cleanL = cleanLessonCode(lesson.lesson_code || `l${lIdx + 1}`);
      const baseContext: CourseLessonContext = {
        subject_name: courseData.subject || courseData.title,
        subject_code: courseData.subject_code || activeSubcourseSlug || courseData.slug,
        unit_name: unit.unit_name,
        unit_code: cleanU,
        lesson_name: lesson.lesson_name,
        lesson_code: cleanL
      };

      const seq = ++deepTutorSeqRef.current;
      setDeepTutorModal({ isOpen: true, lessonContext: baseContext, loadingLesson: true });

      fetchLessonData(
        lesson.id,
        {
          subject_code: baseContext.subject_code,
          subject_name: baseContext.subject_name,
          unit_code: cleanU,
          unit_name: unit.unit_name,
          course_slug: activeSubcourseSlug || courseData.slug || courseData.id,
          htmlfolder: courseData.metadata?.htmlfolder || courseData.subject_code || activeSubcourseSlug || ''
        },
        activeAcademicYear
      )
        .then((fullData: LessonActivityData) => {
          if (deepTutorSeqRef.current !== seq) return;
          setDeepTutorModal(prev =>
            prev.isOpen
              ? {
                  ...prev,
                  loadingLesson: false,
                  lessonContext: {
                    ...baseContext,
                    content_pages: fullData.content_pages,
                    questions: fullData.questions,
                    flashcards: fullData.flashcards,
                    lesson_html: fullData.lesson_html,
                    slides: fullData.slides,
                    practices: fullData.practices,
                    classrooms: fullData.classrooms
                  }
                }
              : prev
          );
        })
        .catch(() => {
          if (deepTutorSeqRef.current !== seq) return;
          setDeepTutorModal(prev => (prev.isOpen ? { ...prev, loadingLesson: false } : prev));
        });
    },
    [isGuest, courseData, activeSubcourseSlug, activeAcademicYear]
  );

  // Refresh downloaded units & per-lesson offline state
  useEffect(() => {
    setDownloadedUnits(getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id));

    const handleLessonDownloaded = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode && !e.detail?.singleLesson) {
        setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
      }
      setLessonOfflineRevision(r => r + 1);
    };
    const handleUnitDeleted = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode) {
        setDownloadedUnits(prev => {
          const next = new Set(prev);
          next.delete(uCode.toLowerCase());
          return next;
        });
      }
      setLessonOfflineRevision(r => r + 1);
    };
    const handleLessonDeleted = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode) {
        setDownloadedUnits(prev => {
          const next = new Set(prev);
          next.delete(uCode.toLowerCase());
          return next;
        });
      }
      setLessonOfflineRevision(r => r + 1);
    };
    const handleAllCleared = () => {
      setDownloadedUnits(new Set());
      setLessonOfflineRevision(r => r + 1);
    };

    window.addEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
    window.addEventListener('lms:offline-lesson-deleted', handleLessonDeleted);
    window.addEventListener('lms:offline-unit-deleted', handleUnitDeleted);
    window.addEventListener('lms:offline-all-cleared', handleAllCleared);

    return () => {
      window.removeEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
      window.removeEventListener('lms:offline-lesson-deleted', handleLessonDeleted);
      window.removeEventListener('lms:offline-unit-deleted', handleUnitDeleted);
      window.removeEventListener('lms:offline-all-cleared', handleAllCleared);
    };
  }, [activeSubcourseSlug, courseData.slug, courseData.id]);

  // Determine if a lesson is completed
  const isLessonCompleted = useCallback((lesson: LessonStructureSummary): boolean => {
    if (authProgress?.[lesson.id] || authProgress?.[lesson.lesson_code]) return true;
    if (getLessonMastery(lesson.lesson_code || lesson.id) >= 80) return true;
    return false;
  }, [authProgress, getLessonMastery]);

  const activeCourseKey = activeSubcourseSlug || courseData.slug || courseData.id;

  // Single-pass unit stats & mastery computation
  const { unitStatsList, totalLessons, totalCompletedLessons, totalMastery } = useMemo(() => {
    let lessonsTotal = 0;
    let completedTotal = 0;
    let masterySum = 0;

    const perUnit = units.map((u) => {
      const unitLessons = u.lessons || [];
      const uTotal = unitLessons.length;
      let uCompleted = 0;
      for (const l of unitLessons) {
        if (isLessonCompleted(l)) uCompleted++;
        masterySum += getLessonMastery(l.lesson_code || l.id);
      }
      lessonsTotal += uTotal;
      completedTotal += uCompleted;
      const uPercent = uTotal > 0 ? Math.round((uCompleted / uTotal) * 100) : 0;
      return {
        completedInUnit: uCompleted,
        unitTotal: uTotal,
        unitPercent: uPercent,
        isUnitFinished: uTotal > 0 && uCompleted === uTotal,
      };
    });

    return {
      unitStatsList: perUnit,
      totalLessons: lessonsTotal,
      totalCompletedLessons: completedTotal,
      totalMastery: lessonsTotal > 0 ? Math.round(masterySum / lessonsTotal) : 0,
    };
  }, [units, isLessonCompleted, getLessonMastery]);

  const courseCompletionPercent = totalLessons > 0 
    ? Math.round((totalCompletedLessons / totalLessons) * 100) 
    : 0;

  const dailyOfflineLimitSetting = useUiSetting('offlineDailyLessonLimit');
  const lessonListDensitySetting = useUiSetting('lessonListDensity');

  // Hoist course-level daily quota & expanded-unit offline checks out of per-lesson JSX render loops
  const dailyCourseQuota = useMemo(
    () => getCourseDailyDownloadStatus(activeCourseKey, Date.now(), dailyOfflineLimitSetting),
    [activeCourseKey, lessonOfflineRevision, dailyOfflineLimitSetting]
  );

  const expandedOfflineStatusMap = useMemo(() => {
    const map = new Map<string, boolean>();
    expandedUnitIdxs.forEach((uIdx) => {
      const unit = units[uIdx];
      if (!unit) return;
      const uCode = unit.unit_code || `u${uIdx + 1}`;
      for (const lesson of unit.lessons || []) {
        const lCode = cleanLessonCode(lesson.lesson_code);
        const key = `${cleanUnitCode(uCode).toLowerCase()}/${lCode.toLowerCase()}`;
        map.set(key, getLessonOfflineStatus(activeCourseKey, uCode, lCode).isDownloaded);
      }
    });
    return map;
  }, [units, expandedUnitIdxs, activeCourseKey, lessonOfflineRevision, downloadedUnits]);

  const displaySubcourses = useMemo(() => {
    const masterSlug = (courseData.slug || courseData.id || '').toLowerCase();
    return (courseData.sub_courses || []).filter(sc => {
      const scSlug = (sc.slug || sc.filename || sc.id || '').toLowerCase();
      const isMasterSelf = scSlug === masterSlug || sc.subject_code?.toLowerCase() === masterSlug;
      const isEmpty = !(sc as any).units_count || (sc as any).units_count === 0;
      return !(isMasterSelf && isEmpty);
    });
  }, [courseData.sub_courses, courseData.slug, courseData.id]);

  const isMasterCourse = useMemo(() => {
    return Boolean(
      (courseData as any).is_master ||
      courseData.metadata?.is_master ||
      displaySubcourses.length > 1
    );
  }, [courseData, displaySubcourses]);

  const { branchStatsMap, masterStats } = useMemo(() => {
    const bMap = new Map<string, { branchRaw: any; unitsCount: number; lessonsCount: number; percent: number }>();
    if (displaySubcourses.length <= 1) {
      return {
        branchStatsMap: bMap,
        masterStats: { totalBranches: 1, totalUnits: units.length, totalLessons, totalCompleted: totalCompletedLessons, percent: courseCompletionPercent },
      };
    }

    const rawLookup = new Map<string, any>();
    for (const r of courseData.raw_subcourses || []) {
      const rSlug = (r.slug || r.id || r.filename || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
      if (rSlug) rawLookup.set(rSlug, r);
    }

    let allUnitsCount = 0;
    let allLessonsCount = 0;
    let allCompletedCount = 0;

    for (const sc of displaySubcourses) {
      const subSlug = sc.slug || sc.filename || sc.id || '';
      const cleanSub = subSlug.trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
      const branchRaw = rawLookup.get(cleanSub);
      const bUnits = branchRaw?.units?.length || (sc as any).units_count || 0;
      let bLessons = 0;
      let bCompleted = 0;
      if (branchRaw?.units) {
        for (const u of branchRaw.units) {
          allUnitsCount++;
          for (const l of u.lessons || []) {
            bLessons++;
            allLessonsCount++;
            if (isLessonCompleted(l)) {
              bCompleted++;
              allCompletedCount++;
            }
          }
        }
      } else {
        bLessons = (sc as any).lessons_count || 0;
      }
      const bPercent = bLessons > 0 ? Math.round((bCompleted / bLessons) * 100) : 0;
      bMap.set(cleanSub, { branchRaw, unitsCount: bUnits, lessonsCount: bLessons, percent: bPercent });
    }

    return {
      branchStatsMap: bMap,
      masterStats: {
        totalBranches: displaySubcourses.length,
        totalUnits: allUnitsCount || units.length,
        totalLessons: allLessonsCount || totalLessons,
        totalCompleted: allCompletedCount,
        percent: allLessonsCount > 0 ? Math.round((allCompletedCount / allLessonsCount) * 100) : courseCompletionPercent,
      },
    };
  }, [courseData.raw_subcourses, displaySubcourses, units.length, totalLessons, totalCompletedLessons, courseCompletionPercent, isLessonCompleted]);

  const activeSubcourse = useMemo(() => {
    if (displaySubcourses.length <= 1) return null;
    const cleanActive = (activeSubcourseSlug || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
    return displaySubcourses.find(sc => {
      const s = (sc.slug || sc.id || sc.filename || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
      return s === cleanActive;
    }) || displaySubcourses[0];
  }, [displaySubcourses, activeSubcourseSlug]);

  const toggleUnitExpand = useCallback((idx: number) => {
    const targetUnit = units[idx];
    const willExpand = !expandedUnitIdxs.has(idx);
    setExpandedUnitIdxs(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
    if (!isGuest && isTrackingActive && targetUnit) {
      const uCode = cleanUnitCode(targetUnit.unit_code || `u${idx + 1}`);
      void studentTrackingAgent.recordXApiActivity({
        verb: 'interacted',
        activityId: `${activeCourseKey}/${uCode}/accordion`,
        activityType: 'unit_accordion',
        courseSlug: activeCourseKey,
        unitCode: uCode,
        metadata: { action: willExpand ? 'expand_unit' : 'collapse_unit', unitName: targetUnit.unit_name },
      });
    }
  }, [units, expandedUnitIdxs, isGuest, isTrackingActive, activeCourseKey]);

  // Contextual fallback generators
  const generateContextualFlashcards = (): ProcessedFlashcard[] => {
    const cards: ProcessedFlashcard[] = [];
    units.forEach((u) => {
      (u.lessons || []).forEach((l) => {
        cards.push({
          id: `fc-${u.unit_code}-${l.lesson_code}-1`,
          front: `ما هو المفهوم الجوهري الذي يعالجه درس "${l.lesson_name}"؟`,
          back: `يتناول درس "${l.lesson_name}" ضمن ${u.unit_name} المفاهيم والتطبيقات العملية الأساسية لتعزيز استيعاب مادة ${courseData.subject}.`,
          unit_code: u.unit_code,
          unit_name: u.unit_name,
          lesson_code: l.lesson_code,
          lesson_name: l.lesson_name,
          lesson_id: l.id,
        });
        cards.push({
          id: `fc-${u.unit_code}-${l.lesson_code}-2`,
          front: `أهم النقاط المستخلصة من درس: ${l.lesson_name}`,
          back: `التركيز على القواعد والأمثلة والأنشطة الداعمة في الصفحات ${l.start_page && l.end_page ? `${l.start_page} إلى ${l.end_page}` : 'المقررة'}.`,
          unit_code: u.unit_code,
          unit_name: u.unit_name,
          lesson_code: l.lesson_code,
          lesson_name: l.lesson_name,
          lesson_id: l.id,
        });
      });
    });
    return cards;
  };

  const generateContextualQuestions = (): ProcessedQuestion[] => {
    const qList: ProcessedQuestion[] = [];
    units.forEach((u) => {
      (u.lessons || []).forEach((l) => {
        qList.push({
          id: `q-${u.unit_code}-${l.lesson_code}-1`,
          question: `أي من الدروس التالية يتبع مباشرة ${u.unit_name}؟`,
          type: 'multiple_choice',
          options: [
            l.lesson_name,
            'الأنشطة العامة والتطبيقات الوزارية',
            'المراجعة الشاملة لنهاية الفصل',
            'المدخل التمهيدي العام'
          ],
          correctAnswer: l.lesson_name,
          explanation: `درس "${l.lesson_name}" هو أحد الدروس المعتمدة ضمن ${u.unit_name} في مادة ${courseData.subject}.`,
          category: u.unit_name,
          unit_code: u.unit_code,
          unit_name: u.unit_name,
          lesson_code: l.lesson_code,
          lesson_name: l.lesson_name,
          lesson_id: l.id,
        });
        qList.push({
          id: `q-${u.unit_code}-${l.lesson_code}-2`,
          question: `صح أم خطأ: درس "${l.lesson_name}" يهدف إلى ترسيخ الفهم التطبيقي لمادة ${courseData.subject}.`,
          type: 'multiple_choice',
          options: ['صواب', 'خطأ'],
          correctAnswer: 'صواب',
          explanation: 'تم تصميم الأنشطة والتمارين التفاعلية لترسيخ الفهم التطبيقي والتفوق الدراسي.',
          category: u.unit_name,
          unit_code: u.unit_code,
          unit_name: u.unit_name,
          lesson_code: l.lesson_code,
          lesson_name: l.lesson_name,
          lesson_id: l.id,
        });
      });
    });
    return qList;
  };

  // Load flashcards with completed vs all filter
  const loadFlashcards = async (filterMode: 'completed' | 'all' = flashcardFilter) => {
    setIsLoadingFlashcards(true);
    try {
      const mode = filterMode === 'completed' ? 'openlesson' : 'all';
      const data = await fetchCourseFlashcardsAndQuestions(activeSubcourseSlug || courseData.slug || courseData.id, {
        mode,
        type: 'flashcards',
      });
      let cards = data?.flashcards || [];

      if (cards.length === 0) {
        if (filterMode === 'all') {
          cards = generateContextualFlashcards();
        }
      }

      setFlashcardsList(cards);
      setCurrentCardIdx(0);
      setIsCardFlipped(false);
    } catch (_e) {
      setFlashcardsList(generateContextualFlashcards());
    } finally {
      setIsLoadingFlashcards(false);
    }
  };

  // Load questions with completed vs all filter
  const loadQuestions = async (filterMode: 'completed' | 'all' = testFilter) => {
    setIsLoadingQuestions(true);
    try {
      const mode = filterMode === 'completed' ? 'openlesson' : 'all';
      const data = await fetchCourseFlashcardsAndQuestions(activeSubcourseSlug || courseData.slug || courseData.id, {
        mode,
        type: 'questions',
      });
      let qList = data?.questions || [];

      if (qList.length === 0) {
        if (filterMode === 'all') {
          qList = generateContextualQuestions();
        }
      }

      // Randomize questions order
      const randomized = [...qList].sort(() => Math.random() - 0.5);
      setQuestionsList(randomized);
      setCurrentQIdx(0);
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
      setTestScore(0);
      setAnsweredCount(0);
      setIsTestFinished(false);
    } catch (_e) {
      setQuestionsList(generateContextualQuestions().sort(() => Math.random() - 0.5));
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  // Fetch when active tab switches
  useEffect(() => {
    if (activeTab === 'reviews') {
      loadFlashcards(flashcardFilter);
    } else if (activeTab === 'tests') {
      loadQuestions(testFilter);
    }
  }, [activeTab]);

  // Per-lesson download handler (downloads ONLY the selected lesson, never whole units)
  const getLessonProgKey = (uCode: string, lCode: string) =>
    `${cleanUnitCode(uCode).toLowerCase()}/${cleanLessonCode(lCode).toLowerCase()}`;

  const handleDownloadLesson = useCallback(async (
    unit: UnitStructureSummary,
    lesson: LessonStructureSummary,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const uCode = cleanUnitCode(unit.unit_code);
    const lCode = cleanLessonCode(lesson.lesson_code);
    const key = getLessonProgKey(uCode, lCode);

    if (lessonDownloadProgress[key]?.status === 'downloading') return;
    setDownloadError(null);

    if (!isGuest && isTrackingActive) {
      void studentTrackingAgent.recordXApiActivity({
        verb: 'interacted',
        activityId: `${activeCourseKey}/${uCode}/${lCode}/offline_download`,
        activityType: 'offline_download',
        courseSlug: activeCourseKey,
        unitCode: uCode,
        lessonCode: lCode,
        metadata: { action: 'download_requested', lessonName: lesson.lesson_name },
      });
    }

    try {
      const result = await downloadSingleLesson(
        courseData,
        unit,
        lesson,
        (prog) => {
          setLessonDownloadProgress(prev => ({ ...prev, [key]: prog }));
        },
        { includeClassroom: true, includePages: true }
      );
      if (result.status === 'error' && result.error) {
        setDownloadError(result.error);
      } else if (result.status === 'completed') {
        setLessonOfflineRevision(r => r + 1);
        if (!isGuest && isTrackingActive) {
          void studentTrackingAgent.recordXApiActivity({
            verb: 'store',
            activityId: `${activeCourseKey}/${uCode}/${lCode}/offline_download`,
            activityType: 'offline_download',
            courseSlug: activeCourseKey,
            unitCode: uCode,
            lessonCode: lCode,
            completion: true,
            metadata: { action: 'download_completed', lessonName: lesson.lesson_name },
          });
        }
      }
    } catch (err) {
      const errMsg =
        err instanceof QuotaExceededError
          ? (err.message || 'تم الوصول للحد الأقصى للتحميل أوفلاين')
          : ((err as Error)?.message || 'تعذر تنزيل الدرس');
      setLessonDownloadProgress(prev => ({
        ...prev,
        [key]: { unitCode: uCode, lessonCode: lCode, percent: 0, status: 'error', error: errMsg },
      }));
      setDownloadError(errMsg);
    }
  }, [courseData, lessonDownloadProgress, isGuest, isTrackingActive, activeCourseKey]);

  const handleRemoveLessonDownload = useCallback(async (
    unit: UnitStructureSummary,
    lesson: LessonStructureSummary,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const courseSlug = activeSubcourseSlug || courseData.slug || courseData.id;
    const uCode = cleanUnitCode(unit.unit_code);
    const lCode = cleanLessonCode(lesson.lesson_code);
    const key = getLessonProgKey(uCode, lCode);

    await removeLessonOffline(courseSlug, uCode, lCode, lesson.start_page, lesson.end_page);
    setLessonDownloadProgress(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setLessonOfflineRevision(r => r + 1);
    if (!isGuest && isTrackingActive) {
      void studentTrackingAgent.recordXApiActivity({
        verb: 'interacted',
        activityId: `${courseSlug}/${uCode}/${lCode}/offline_download`,
        activityType: 'offline_download',
        courseSlug,
        unitCode: uCode,
        lessonCode: lCode,
        metadata: { action: 'download_removed', lessonName: lesson.lesson_name },
      });
    }
  }, [activeSubcourseSlug, courseData.slug, courseData.id, isGuest, isTrackingActive]);

  const handleOpenLesson = useCallback((
    uIdx: number,
    lIdx: number,
    unit: UnitStructureSummary,
    lesson: LessonStructureSummary,
    isGuestLessonLocked: boolean,
    isDownloaded: boolean
  ) => {
    if (isGuestLessonLocked) {
      setGuestLockModal({
        isOpen: true,
        title: 'هذا الدرس متاح للطلاب المسجلين',
        description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المقرر.',
        lessonName: lesson.lesson_name,
        unitName: unit.unit_name,
      });
      return;
    }

    if (!isGuest && isTrackingActive) {
      const uCode = cleanUnitCode(unit.unit_code || `u${uIdx + 1}`);
      const lCode = cleanLessonCode(lesson.lesson_code || `l${lIdx + 1}`);
      void studentTrackingAgent.recordXApiActivity({
        verb: 'interacted',
        activityId: `${activeCourseKey}/${uCode}/${lCode}/open`,
        activityType: 'lesson_list',
        courseSlug: activeCourseKey,
        unitCode: uCode,
        lessonCode: lCode,
        metadata: { action: 'open_lesson', lessonName: lesson.lesson_name, isOfflineAvailable: isDownloaded },
      });
    }

    onSelectLesson(uIdx, lIdx);
  }, [isGuest, isTrackingActive, activeCourseKey, onSelectLesson]);

  // Course Features definition
  const courseFeatures = [
    {
      icon: BookOpen,
      tag: 'نسخة رقمية',
      title: 'الكتاب الوزاري المطبوع',
      description: 'صفحات الكتاب المدرسي بدقة عالية مع فهرس فوري وتصفح سلس',
      cardBg: 'bg-emerald-500/10 hover:bg-emerald-500/15',
      cardBorder: 'border-emerald-500/25',
      iconBg: 'bg-emerald-500/20 text-emerald-400 shadow-sm',
      badgeBg: 'bg-emerald-500/20',
      badgeText: 'text-emerald-300',
    },
    {
      icon: Zap,
      tag: 'دروس تفاعلية',
      title: 'الأنشطة الرقمية التفاعلية',
      description: 'تمارين تفاعلية مباشرة وأنشطة تطبيقية لترسيخ المفاهيم واستيعابها',
      cardBg: 'bg-amber-500/10 hover:bg-amber-500/15',
      cardBorder: 'border-amber-500/25',
      iconBg: 'bg-amber-500/20 text-amber-400 shadow-sm',
      badgeBg: 'bg-amber-500/20',
      badgeText: 'text-amber-300',
    },
    {
      icon: Video,
      tag: 'تعلّم ذكي',
      title: 'الفصول الافتراضية الذكية',
      description: 'شروحات وحصص افتراضية ذكية بأعلى سرعة وأقل استهلاك للإنترنت',
      cardBg: 'bg-sky-500/10 hover:bg-sky-500/15',
      cardBorder: 'border-sky-500/25',
      iconBg: 'bg-sky-500/20 text-sky-400 shadow-sm',
      badgeBg: 'bg-sky-500/20',
      badgeText: 'text-sky-300',
    },
    {
      icon: Brain,
      tag: 'ذكاء اصطناعي',
      title: 'المعلم الذكي والدردشة التفاعلية',
      description: 'المعلم الذكي AI للإجابة الفورية وشرح المسائل الصعبة على مدار الساعة',
      cardBg: 'bg-purple-500/10 hover:bg-purple-500/15',
      cardBorder: 'border-purple-500/25',
      iconBg: 'bg-purple-500/20 text-purple-400 shadow-sm',
      badgeBg: 'bg-purple-500/20',
      badgeText: 'text-purple-300',
    },
    {
      icon: FlaskConical,
      tag: 'محاكاة 3D',
      title: 'التجارب والمحاكاة العلمية',
      description: 'مختبرات محاكاة تفاعلية لتجارب العلوم والفيزياء والكيمياء',
      cardBg: 'bg-rose-500/10 hover:bg-rose-500/15',
      cardBorder: 'border-rose-500/25',
      iconBg: 'bg-rose-500/20 text-rose-400 shadow-sm',
      badgeBg: 'bg-rose-500/20',
      badgeText: 'text-rose-300',
    },
    {
      icon: Trophy,
      tag: 'تقييم ذاتي',
      title: 'بنك الأسئلة والتقييم الذاتي',
      description: 'نماذج امتحانات وزارية واختبارات قياس مستوى مع تصحيح وإحصائيات فورية',
      cardBg: 'bg-yellow-500/10 hover:bg-yellow-500/15',
      cardBorder: 'border-yellow-500/25',
      iconBg: 'bg-yellow-500/20 text-yellow-400 shadow-sm',
      badgeBg: 'bg-yellow-500/20',
      badgeText: 'text-yellow-300',
    },
    {
      icon: WifiOff,
      tag: 'دون اتصال',
      title: 'مذاكرة دون اتصال بالإنترنت',
      description: 'تحميل الوحدات والمقررات كاملاً بضغطة واحدة للمذاكرة أوفلاين في أي وقت',
      cardBg: 'bg-teal-500/10 hover:bg-teal-500/15',
      cardBorder: 'border-teal-500/25',
      iconBg: 'bg-teal-500/20 text-teal-400 shadow-sm',
      badgeBg: 'bg-teal-500/20',
      badgeText: 'text-teal-300',
    },
  ];

  // Find first lesson to resume & progress-aware recommended next lesson
  const firstLessonCoords = useMemo(() => {
    if (units.length > 0 && units[0].lessons?.length > 0) {
      return { uIdx: 0, lIdx: 0, lesson: units[0].lessons[0] };
    }
    return null;
  }, [units]);

  const recommendedCandidate = useMemo(
    () => findNextRecommendedLesson(units, isLessonCompleted, getLessonMastery),
    [units, authProgress, getLessonMastery]
  );

  return (
    <div
      onScroll={isMobileNative ? handleOverviewScroll : undefined}
      className="h-full min-h-screen overflow-y-auto bg-slate-950 text-slate-100 flex flex-col"
      dir="rtl"
    >

      {/* Guest Student Notice Banner */}
      {!isMobileNative && <GuestBanner />}

      {/* Archive-year notice — only when browsing a non-active year */}
      {isArchiveView && (
        <div className="flex items-center justify-center gap-2 bg-violet-500/15 border-b border-violet-400/30 px-3 py-1.5">
          <span className="text-[10px] sm:text-xs font-bold text-violet-200">
            نسخة أرشيفية — {activeAcademicYear}
          </span>
        </div>
      )}

      {/* ═══ Header Bar (Auto-hide on downward scroll in mobile app) ═══ */}
      <header
        className={`sticky top-0 z-30 bg-slate-900/95 border-b border-white/5 transition-transform duration-200 ${
          isMobileNative ? 'px-3 py-2' : 'px-4 sm:px-6 py-3'
        } ${isMobileNative && !isHeaderVisible ? '-translate-y-full pointer-events-none' : 'translate-y-0'}`}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={onNavigateHome}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-xs font-bold shrink-0"
              title="العودة لقائمة المناهج"
            >
              <ChevronLeft className="w-4 h-4 rotate-180 text-emerald-400" />
              <span>المناهج</span>
            </button>
            <div className="h-4 w-px bg-white/10 shrink-0" />
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 items-center justify-center text-emerald-400 shrink-0">
                <SubjectIcon className="w-4 h-4" />
              </div>
              <h1 className="text-xs sm:text-base font-black text-white truncate max-w-[180px] sm:max-w-lg">
                {courseData.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isDeepTutorVisible && !isMobileNative && (
              <button
                type="button"
                onClick={openCourseDeepTutor}
                className="hidden sm:flex min-h-[38px] px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/35 font-bold text-xs items-center gap-1.5 active:scale-95 transition-colors cursor-pointer"
                title="اسأل المعلم الذكي DeepTutor عن هذا المقرر"
              >
                <Brain className="w-3.5 h-3.5 text-purple-300" />
                <span>المعلم الذكي</span>
                {deeptutorAccess.isLocked && <Lock className="w-3 h-3 text-amber-400" />}
              </button>
            )}

            {isStudyPartyVisible && !isMobileNative && (
              <button
                type="button"
                onClick={() => openCourseStudyParty(recommendedCandidate?.uIdx ?? 0, recommendedCandidate?.lIdx ?? 0, 'resources')}
                className="hidden sm:flex min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-bold text-xs items-center gap-1.5 active:scale-95 transition-colors cursor-pointer"
                title="بدء سهرة مذاكرة تفاعلية بأنشطة الدرس"
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>غرفة مذاكرة</span>
                {studyPartyAccess.isLocked && <Lock className="w-3 h-3 text-amber-400" />}
              </button>
            )}

            {firstLessonCoords && (
              <button
                onClick={() => onSelectLesson(firstLessonCoords.uIdx, firstLessonCoords.lIdx)}
                className="min-h-[38px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 active:scale-95 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>{isMobileNative ? 'متابعة' : 'متابعة التعلم'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══ Friendly Compact Course Summary Bar (No repeated course title; clean Grade/Term pills + progress) ═══ */}
      {!isMobileNative && (
      <div className="hidden sm:block bg-gradient-to-r from-slate-900/75 via-slate-900/50 to-emerald-950/20 border-b border-white/5 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {courseData.metadata?.grade && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                {formatGrade(courseData.metadata.grade)}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-800/90 text-slate-200 border border-white/10">
              {formatTerm(courseData.metadata?.part).label}
            </span>
            {isMasterCourse && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-200 border border-amber-400/30 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>منهج شامل ({displaySubcourses.length} فروع)</span>
              </span>
            )}
            <span className="text-xs text-slate-400 truncate pr-1">
              دروس تفاعلية، كتاب مدرسي، وأنشطة تقييم متكاملة
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-slate-950/60 px-3 py-1.5 rounded-2xl border border-white/5 shrink-0">
            <div className="text-center px-2">
              <div className="text-sm font-black text-white">
                {masterStats.totalBranches > 1 ? masterStats.totalUnits : units.length}
              </div>
              <div className="text-[10px] font-bold text-slate-400">وحدة</div>
            </div>
            <div className="text-center px-2 border-x border-white/10">
              <div className="text-sm font-black text-emerald-400">
                {masterStats.totalBranches > 1 ? masterStats.totalLessons : totalLessons}
              </div>
              <div className="text-[10px] font-bold text-slate-400">درس</div>
            </div>
            <div className="text-center px-2">
              <div className="text-sm font-black text-teal-400">{totalMastery}%</div>
              <div className="text-[10px] font-bold text-slate-400">الإتقان</div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* ═══ فروع ومقررات المنهج الشامل (Virtual Master Course Viewer) ═══ */}
      {displaySubcourses && displaySubcourses.length > 1 && (
        <div className="bg-slate-950/60 border-b border-white/5 px-3 sm:px-6 py-3 sm:py-4">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5 pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-400 flex items-center justify-center font-black shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs sm:text-sm font-black text-white">
                      فروع ومقررات المنهج الدراسي ({displaySubcourses.length} فروع)
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-xs">
                      منهج مركب
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    اضغط على أي فرع لاستعراض وحداته ودروسه التفاعلية فوراً
                  </p>
                </div>
              </div>

              <span className="hidden sm:block text-[10px] sm:text-[11px] font-bold text-slate-400 bg-white/5 px-2.5 py-1 rounded-xl border border-white/5 self-start sm:self-center">
                إجمالي الفروع: {masterStats.totalUnits} وحدة • {masterStats.totalLessons} درساً
              </span>
            </div>

            {/* Branches Single Line Row */}
            <div className="flex items-stretch gap-2 sm:gap-2.5 overflow-x-auto pb-1.5 pt-0.5 custom-scrollbar scroll-smooth snap-x">
              {displaySubcourses.map((sc, idx) => {
                const subSlug = sc.slug || sc.filename || sc.id || '';
                const cleanSub = subSlug.trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
                const cleanActive = (activeSubcourseSlug || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
                const isActive = cleanSub === cleanActive || sc.filename === activeSubcourseSlug || sc.slug === activeSubcourseSlug;
                const cachedStats = branchStatsMap.get(cleanSub);
                const branchRaw = cachedStats?.branchRaw;
                const bUnits = cachedStats?.unitsCount ?? ((sc as any).units_count || 0);
                const bLessons = cachedStats?.lessonsCount ?? ((sc as any).lessons_count || 0);
                const bPercent = cachedStats?.percent ?? 0;

                return (
                  <MasterBranchCard
                    key={subSlug || idx}
                    sc={sc}
                    branchRaw={branchRaw}
                    cleanSub={cleanSub}
                    isActive={isActive}
                    onSelect={() => onSwitchSubcourse(subSlug)}
                    unitsCount={bUnits}
                    lessonsCount={bLessons}
                    percent={bPercent}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══ Navigation Tabs Bar ═══ */}
      <div className="bg-slate-900/60 border-b border-white/5 px-2 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar py-2 scroll-smooth snap-x px-1">
          {[
            { id: 'units', label: 'الوحدات والدروس', shortLabel: 'الدروس', icon: BookOpen, count: units.length },
            { id: 'dashboard', label: 'لوحة الإنجاز', shortLabel: 'الإنجاز', icon: BarChart3 },
            { id: 'tests', label: 'الاختبارات والتقييم', shortLabel: 'الاختبارات', icon: FileCheck },
            ...(isFlashcardsVisible ? [{ id: 'reviews', label: 'المراجعات الذكية', shortLabel: 'المراجعات', icon: Sparkles }] : []),
            { id: 'settings', label: 'إعدادات المنهج', shortLabel: 'الإعدادات', icon: Settings },
          ].map(tab => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  const nextTab = tab.id as OverviewTab;
                  setActiveTab(nextTab);
                  if (!isGuest && isTrackingActive) {
                    void studentTrackingAgent.recordXApiActivity({
                      verb: 'interacted',
                      activityId: `${activeCourseKey}/tab/${nextTab}`,
                      activityType: 'overview_tab',
                      courseSlug: activeCourseKey,
                      metadata: { tab: nextTab },
                    });
                  }
                }}
                className={`min-h-[40px] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-colors flex items-center gap-1 sm:gap-2 shrink-0 snap-center active:scale-95 ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-black'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>
                  <span className="inline sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </span>
                {tab.count !== undefined && (
                  <span className={`text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-black ${isActive ? 'bg-emerald-500/30 text-emerald-200' : 'bg-slate-800 text-slate-400'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ Tab Content Area ═══ */}
      <main className={`flex-1 max-w-6xl mx-auto w-full ${isMobileNative ? 'px-3 py-3.5' : 'px-4 sm:px-6 py-5'}`}>
        
        {/* ─── 1. UNITS & LESSONS TAB (CLEAN MINIMAL TOC) ─── */}
        {activeTab === 'units' && (
          <div className="space-y-3">
            {downloadError && (
              <div className="flex items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-amber-300 text-xs sm:text-sm font-bold">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{downloadError}</span>
                </div>
                <button onClick={() => setDownloadError(null)} className="text-slate-400 hover:text-white transition-colors">
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            )}
            {/* Units & Lessons Accordion List */}
            <div className="space-y-2.5 sm:space-y-3">
              {units.map((unit, uIdx) => {
                const isExpanded = expandedUnitIdxs.has(uIdx);
                const uCode = unit.unit_code || `u${uIdx + 1}`;
                const theme = UNIT_THEMES[uIdx % UNIT_THEMES.length];

                const unitLessons = unit.lessons || [];
                const uStats = unitStatsList[uIdx] || {
                  completedInUnit: 0,
                  unitTotal: unitLessons.length,
                  unitPercent: 0,
                  isUnitFinished: false,
                };
                const { unitTotal, unitPercent, isUnitFinished } = uStats;

                return (
                  <div
                    key={unit.id || uIdx}
                    className="rounded-2xl border border-white/10 hover:border-white/20 transition-colors overflow-hidden bg-slate-900/80"
                  >
                    {/* Minimal Unit Header */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleUnitExpand(uIdx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleUnitExpand(uIdx);
                        }
                      }}
                      className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center font-black text-sm shrink-0 ${theme.iconBg}`}>
                          {isUnitFinished ? (
                            <CheckCircle2 className="w-5 h-5 text-slate-950" />
                          ) : (
                            <span>{uIdx + 1}</span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold ${theme.tagText}`}>
                              الوحدة {uIdx + 1}
                            </span>
                            {isGuest && uIdx > 0 && (
                              <span className="text-[10px] font-bold text-amber-400 flex items-center gap-0.5">
                                <Lock className="w-2.5 h-2.5" />
                                <span>مغلق</span>
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-base font-black text-white truncate">
                            {unit.unit_name}
                          </h4>

                          <div className="flex items-center gap-2 mt-1.5">
                            <div className="w-20 sm:w-28 h-1.5 rounded-full bg-slate-950 overflow-hidden">
                              <div
                                className={`h-full bg-gradient-to-r ${theme.bar} rounded-full transition-all duration-300`}
                                style={{ width: `${unitPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">
                              {unitTotal} دروس • {unitPercent}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 transition-transform duration-200 shrink-0 ${
                          isExpanded ? 'rotate-180 text-white bg-white/10' : ''
                        }`}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Clean Single-Line Lessons List */}
                    {isExpanded && (
                      <div className="px-2.5 pb-2.5 pt-1 sm:px-3 sm:pb-3 bg-[#070b14] border-t border-white/5 space-y-1.5">
                        {unitLessons.map((lesson, lIdx) => {
                          void lessonOfflineRevision;
                          const isDone = isLessonCompleted(lesson);
                          const isGuestLessonLocked = isGuest && !(uIdx === 0 && lIdx === 0);
                          const lCode = cleanLessonCode(lesson.lesson_code);
                          const lKey = getLessonProgKey(uCode, lCode);
                          const lessonProg = lessonDownloadProgress[lKey];
                          const isUnitDown = expandedOfflineStatusMap.get(lKey) ?? false;
                          const quotaKeys =
                            dailyCourseQuota.lessonKeys ||
                            (dailyCourseQuota.lessonKey ? [dailyCourseQuota.lessonKey] : []);
                          const isDailyQuotaLocked =
                            !isUnitDown &&
                            (dailyCourseQuota.dailyLimit === 0 ||
                              (dailyCourseQuota.downloadedToday && !quotaKeys.includes(lKey)));

                          const downloadState: LessonDownloadUiState =
                            lessonProg?.status === 'downloading'
                              ? 'downloading'
                              : isUnitDown
                              ? 'downloaded'
                              : lessonProg?.status === 'paused_or_interrupted'
                              ? 'paused_or_interrupted'
                              : lessonProg?.status === 'error'
                              ? 'error'
                              : isDailyQuotaLocked
                              ? 'quota_locked'
                              : 'idle';

                          return (
                            <LessonListRow
                              key={lesson.id || lIdx}
                              uIdx={uIdx}
                              lIdx={lIdx}
                              unit={unit}
                              lesson={lesson}
                              isDone={isDone}
                              isGuestLessonLocked={isGuestLessonLocked}
                              isDownloaded={isUnitDown}
                              downloadState={downloadState}
                              density={lessonListDensitySetting === 'detailed' ? 'detailed' : 'minimal_one_line'}
                              downloadPercent={lessonProg?.percent}
                              downloadErrorMsg={lessonProg?.error}
                              onOpen={handleOpenLesson}
                              onDownload={handleDownloadLesson}
                              onRemoveDownload={handleRemoveLessonDownload}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {units.length === 0 && (
                <div className="glass-surface p-8 rounded-3xl border border-white/10 bg-slate-900/60 text-center max-w-xl mx-auto my-8 shadow-xl">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto mb-4 shadow-inner">
                    <BookOpen className="w-7 h-7" />
                  </div>
                  <h4 className="text-base sm:text-lg font-black text-white mb-2">
                    لم يتم العثور على وحدات مسجلة لهذا المقرر حالياً
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-400 mb-6 leading-relaxed">
                    إذا كان هذا المقرر يحتوي على وحدات ولكنها لم تظهر، فقد يكون هناك تخزين مؤقت بحاجة للتحديث. اضغط على الزر أدناه لتفريغ الذاكرة المؤقتة وإعادة تحميل الهيكل من الخادم فوراً.
                  </p>
                  <button
                    onClick={async () => {
                      await clearCourseStructureCache(courseData.slug || courseData.id, activeAcademicYear);
                      window.location.reload();
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>تحديث وإعادة تحميل المنهج</span>
                  </button>
                  {courseData.sub_courses && courseData.sub_courses.length > 1 && (
                    <div className="mt-6 pt-5 border-t border-white/5">
                      <p className="text-xs font-bold text-slate-400 mb-3">أو استعرض أحد الفروع الأخرى المتوفرة:</p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {courseData.sub_courses.map(sc => (
                          <button
                            key={sc.slug || sc.id}
                            onClick={() => onSwitchSubcourse(sc.slug || sc.filename || sc.id)}
                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold border border-white/5 transition-colors cursor-pointer"
                          >
                            {(sc as any).title || sc.subject || sc.filename}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── 2. DASHBOARD TAB ─── */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <StudentTrackingSummaryCard variant="compact" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="glass-surface p-5 rounded-2xl border border-white/5 bg-slate-900/50">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3">
                  <Award className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white mb-1">مستوى إتقان المقرر</h4>
                <p className="text-xs text-slate-400 mb-4">متوسط الأداء في التمارين والأنشطة التفاعلية</p>
                <div className="text-3xl font-black text-emerald-400 mb-2">{totalMastery}%</div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full transition-all" style={{ width: `${totalMastery}%` }} />
                </div>
              </div>

              <div className="glass-surface p-5 rounded-2xl border border-white/5 bg-slate-900/50">
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center mb-3">
                  <Clock className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white mb-1">الوقت التقديري للمذاكرة</h4>
                <p className="text-xs text-slate-400 mb-4">محسوب بناء على عدد الدروس والأنشطة</p>
                <div className="text-3xl font-black text-sky-400 mb-2">{Math.round(totalLessons * 0.75)} ساعة</div>
                <p className="text-[11px] text-slate-400">بمعدل 45 دقيقة لكل درس تفاعلي</p>
              </div>

              <div className="glass-surface p-5 rounded-2xl border border-white/5 bg-slate-900/50">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center mb-3">
                  <Download className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white mb-1">التوفر دون اتصال بالإنترنت</h4>
                <p className="text-xs text-slate-400 mb-4">الوحدات التي تم تحميلها وتخزينها في الهاتف</p>
                <div className="text-3xl font-black text-teal-400 mb-2">{downloadedUnits.size} / {units.length}</div>
                <p className="text-[11px] text-slate-400">وحدة جاهزة تماماً للعمل أوفلاين</p>
              </div>
            </div>

            {/* ═══ مميزات المنهج التعليمي (Course Features Showcase) ═══ */}
            <div className="glass-surface p-5 sm:p-6 rounded-3xl border border-white/5 bg-slate-900/40 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-5 pb-3 border-b border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-400 flex items-center justify-center font-black">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">مميزات وأدوات المنهج التعليمي</h3>
                    <p className="text-xs text-slate-400 mt-0.5">منظومة تعليمية متكاملة مصممة خصيصاً لدعم تحصيلك الدراسي في هذا المقرر</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-slate-400 bg-white/5 px-2.5 py-1 rounded-full border border-white/5 self-start sm:self-center">
                  7 أدوات تعليمية تفاعلية
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {courseFeatures.map((feat, idx) => {
                  const FeatIcon = feat.icon;
                  const handleFeatureClick = () => {
                    if (feat.tag === 'ذكاء اصطناعي') {
                      openCourseDeepTutor();
                    } else if (feat.tag === 'تقييم ذاتي') {
                      setActiveTab('tests');
                    } else {
                      setActiveTab('units');
                    }
                  };
                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={handleFeatureClick}
                      className={`p-4 rounded-2xl border transition-all duration-200 hover:scale-[1.01] flex flex-col justify-between text-right cursor-pointer ${feat.cardBg} ${feat.cardBorder}`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-3 w-full">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${feat.iconBg}`}>
                          <FeatIcon className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${feat.badgeBg} ${feat.badgeText}`}>
                          {feat.tag}
                        </span>
                      </div>
                      <div className="w-full">
                        <h4 className="text-xs sm:text-sm font-black text-white mb-1.5">
                          {feat.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {feat.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ─── 3. RANDOM PRACTICE QUIZ / TESTS TAB (FOR COMPLETED LESSONS) ─── */}
        {activeTab === 'tests' && (
          <div className="space-y-4">
            {/* Tests Control Header */}
            <div className="glass-surface p-4 sm:p-5 rounded-2xl border border-white/5 bg-slate-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <h4 className="text-sm sm:text-base font-black text-white">اختبارات التقييم الذكية (عشوائي)</h4>
                </div>
                <p className="text-xs text-slate-400">
                  تجميع واختبار الأسئلة عشوائياً للدروس التي أتممتها لقياس جاهزيتك للامتحانات.
                </p>
              </div>

              {/* Mode Toggle Pills */}
              <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-white/5 shrink-0">
                <button
                  onClick={() => {
                    setTestFilter('completed');
                    loadQuestions('completed');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    testFilter === 'completed'
                      ? 'bg-emerald-500 text-slate-950 font-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الدروس المكتملة فقط ({totalCompletedLessons})
                </button>
                <button
                  onClick={() => {
                    setTestFilter('all');
                    loadQuestions('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    testFilter === 'all'
                      ? 'bg-emerald-500 text-slate-950 font-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  جميع أسئلة المقرر
                </button>
                <button
                  onClick={() => loadQuestions(testFilter)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                  title="إعادة الترتيب عشوائياً"
                >
                  <Shuffle className="w-4 h-4 text-emerald-400" />
                </button>
              </div>
            </div>

            {/* Quiz Engine Area */}
            {isLoadingQuestions ? (
              <GifLoader
                variant="card"
                size="lg"
                dark
                label="جاري سحب وتجهيز بنك الأسئلة عشوائياً..."
                className="bg-slate-900/40 border border-white/5"
              />
            ) : questionsList.length === 0 ? (
              <div className="glass-surface p-8 sm:p-12 rounded-2xl border border-white/5 text-center bg-slate-900/40">
                <HelpCircle className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                <h5 className="text-base font-black text-white mb-2">لا توجد أسئلة للدروس المكتملة بعد</h5>
                <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
                  أكمل درساً واحداً على الأقل لفتح بنك الاختبارات المخصصة لدروسك، أو تصفح بنك أسئلة المنهج بالكامل الآن.
                </p>
                <button
                  onClick={() => {
                    setTestFilter('all');
                    loadQuestions('all');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-emerald-500/20"
                >
                  بدء اختبار شامل لكامل المقرر
                </button>
              </div>
            ) : isTestFinished ? (
              /* Test Result Summary */
              <div className="glass-surface p-8 sm:p-10 rounded-2xl border border-white/5 bg-slate-900/60 text-center max-w-lg mx-auto">
                <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/10">
                  <Trophy className="w-8 h-8" />
                </div>
                <h4 className="text-xl font-black text-white mb-1">أحسنت! أنهيت جلسة الاختبار</h4>
                <p className="text-xs text-slate-400 mb-6">نتيجة التقييم الفوري للأسئلة العشوائية</p>
                
                <div className="text-4xl font-black text-emerald-400 mb-2">
                  {testScore} / {questionsList.length}
                </div>
                <div className="text-xs font-bold text-slate-300 mb-6">
                  نسبة النجاح: {Math.round((testScore / questionsList.length) * 100)}%
                </div>

                <div className="flex gap-3 justify-center">
                  <button
                    onClick={() => loadQuestions(testFilter)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-2 transition-all shadow-md"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>إعادة الاختبار بأسئلة عشوائية جديدة</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Active Question Card */
              (() => {
                const q = questionsList[currentQIdx];
                if (!q) return null;
                const rawOpts = q.options || [];
                const options = rawOpts.length > 0 ? rawOpts : ['صواب', 'خطأ'];
                const correctAns = String(q.correctAnswer ?? (q as any).answer ?? '');
                const isCorrect = selectedOption === correctAns;

                return (
                  <div className="glass-surface p-6 sm:p-8 rounded-2xl border border-white/5 bg-slate-900/60 space-y-6">
                    {/* Question Header & Meta */}
                    <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-4">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          سؤال {currentQIdx + 1} من {questionsList.length}
                        </span>
                        {q.lesson_name && (
                          <span className="text-xs font-bold text-slate-400">
                            الدرس: {q.lesson_name}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-black text-slate-300">
                        الدرجة الحالية: <span className="text-emerald-400">{testScore}</span>
                      </div>
                    </div>

                    {/* Question Prompt */}
                    <div className="text-base sm:text-lg font-black text-white leading-relaxed">
                      {q.question || (q as any).prompt}
                    </div>

                    {/* Options List */}
                    <div className="space-y-2.5">
                      {options.map((opt, oIdx) => {
                        const isChosen = selectedOption === opt;
                        const isThisCorrect = correctAns === opt;
                        let optStyle = 'bg-slate-900/60 hover:bg-slate-800/80 border-white/5 text-slate-200';

                        if (isAnswerSubmitted) {
                          if (isThisCorrect) {
                            optStyle = 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-black shadow-md shadow-emerald-500/10';
                          } else if (isChosen && !isThisCorrect) {
                            optStyle = 'bg-rose-500/20 border-rose-500 text-rose-200 font-bold';
                          }
                        }

                        return (
                          <button
                            key={oIdx}
                            disabled={isAnswerSubmitted}
                            onClick={() => {
                              setSelectedOption(opt);
                              setIsAnswerSubmitted(true);
                              setAnsweredCount(prev => prev + 1);
                              if (correctAns === opt) {
                                setTestScore(prev => prev + 1);
                              }
                            }}
                            className={`w-full p-4 rounded-xl border text-right transition-all flex items-center justify-between text-xs sm:text-sm font-bold ${optStyle}`}
                          >
                            <span>{opt}</span>
                            {isAnswerSubmitted && isThisCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                            {isAnswerSubmitted && isChosen && !isThisCorrect && (
                              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Feedback & Explanation */}
                    {isAnswerSubmitted && (
                      <div className={`p-4 rounded-xl border text-xs leading-relaxed space-y-1 ${
                        isCorrect ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                      }`}>
                        <div className="font-black flex items-center gap-1.5">
                          {isCorrect ? '✓ إجابة صحيحة وممتازة!' : '✕ إجابة غير صحيحة'}
                        </div>
                        {q.explanation && (
                          <p className="text-slate-300 mt-1">{q.explanation}</p>
                        )}
                      </div>
                    )}

                    {/* Next Question Control */}
                    {isAnswerSubmitted && (
                      <div className="flex justify-end pt-2">
                        {currentQIdx < questionsList.length - 1 ? (
                          <button
                            onClick={() => {
                              setCurrentQIdx(prev => prev + 1);
                              setSelectedOption(null);
                              setIsAnswerSubmitted(false);
                            }}
                            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-2 transition-all shadow-md active:scale-95"
                          >
                            <span>السؤال التالي</span>
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => setIsTestFinished(true)}
                            className="px-6 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-2 transition-all active:scale-95"
                          >
                            <Trophy className="w-4 h-4" />
                            <span>عرض النتيجة النهائية</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* ─── 4. INTERACTIVE FLASHCARDS TAB (FOR COMPLETED LESSONS) ─── */}
        {activeTab === 'reviews' && (
          <div className="space-y-4">
            {/* Flashcards Control Header */}
            <div className="glass-surface p-4 sm:p-5 rounded-2xl border border-white/5 bg-slate-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                  <h4 className="text-sm sm:text-base font-black text-white">بطاقات المراجعة والحفظ التفاعلية</h4>
                </div>
                <p className="text-xs text-slate-400">
                  تجميع واسترجاع البطاقات الذكية للدروس المكتملة لتثبيت المفاهيم والقواعد الوزارية.
                </p>
              </div>

              {/* Mode Toggle Pills & Shuffle */}
              <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-white/5 shrink-0">
                <button
                  onClick={() => {
                    setFlashcardFilter('completed');
                    loadFlashcards('completed');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    flashcardFilter === 'completed'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الدروس المكتملة فقط ({totalCompletedLessons})
                </button>
                <button
                  onClick={() => {
                    setFlashcardFilter('all');
                    loadFlashcards('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    flashcardFilter === 'all'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  جميع بطاقات المقرر
                </button>
                <button
                  onClick={() => {
                    setFlashcardsList(prev => [...prev].sort(() => Math.random() - 0.5));
                    setCurrentCardIdx(0);
                    setIsCardFlipped(false);
                  }}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                  title="خلط عشوائي للبطاقات"
                >
                  <Shuffle className="w-4 h-4 text-amber-400" />
                </button>
              </div>
            </div>

            {/* Flashcard Viewer */}
            {isLoadingFlashcards ? (
              <GifLoader
                variant="card"
                size="lg"
                dark
                label="جاري تحميل وترتيب بطاقات المراجعة..."
                className="bg-slate-900/40 border border-white/5"
              />
            ) : flashcardsList.length === 0 ? (
              <div className="glass-surface p-8 sm:p-12 rounded-2xl border border-white/5 text-center bg-slate-900/40">
                <Sparkles className="w-12 h-12 text-amber-400/60 mx-auto mb-3" />
                <h5 className="text-base font-black text-white mb-2">لا توجد بطاقات للدروس المكتملة حالياً</h5>
                <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
                  بمجرد إكمال أي درس، ستظهر بطاقات المفاهيم والملخصات الخاصة به هنا تلقائياً، أو يمكنك تصفح بطاقات المنهج كاملة الآن.
                </p>
                <button
                  onClick={() => {
                    setFlashcardFilter('all');
                    loadFlashcards('all');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20"
                >
                  فتح بطاقات المنهج بالكامل
                </button>
              </div>
            ) : (
              (() => {
                const card = flashcardsList[currentCardIdx];
                if (!card) return null;
                const isMastered = masteredCards.has(card.id);

                return (
                  <div className="space-y-4 max-w-2xl mx-auto">
                    {/* Progress Bar & Indicators */}
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-black">
                          بطاقة {currentCardIdx + 1} من {flashcardsList.length}
                        </span>
                        {isMastered && (
                          <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                            أتقنتها ✓
                          </span>
                        )}
                      </div>
                      <div>
                        متقن: <span className="text-emerald-400">{masteredCards.size}</span> / {flashcardsList.length}
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div 
                        className="h-full bg-amber-500 rounded-full transition-all duration-300"
                        style={{ width: `${Math.round(((currentCardIdx + 1) / flashcardsList.length) * 100)}%` }}
                      />
                    </div>

                    {/* Interactive 3D Flip Card */}
                    <div
                      onClick={() => setIsCardFlipped(!isCardFlipped)}
                      className="min-h-[260px] sm:min-h-[300px] p-6 sm:p-8 rounded-3xl border border-white/10 bg-slate-900/90 cursor-pointer hover:border-amber-500/40 transition-all flex flex-col justify-between relative group select-none"
                    >
                      {/* Card Header Origin */}
                      <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-3">
                        <div className="flex items-center gap-2">
                          {card.unit_name && (
                            <span className="text-[10px] font-bold text-slate-400 bg-white/5 px-2 py-0.5 rounded-md">
                              {card.unit_name}
                            </span>
                          )}
                          {card.lesson_name && (
                            <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-500/20 truncate max-w-[180px]">
                              {card.lesson_name}
                            </span>
                          )}
                        </div>

                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                          <RotateCcw className="w-3 h-3" />
                          <span>{isCardFlipped ? 'الإجابة' : 'المفهوم'}</span>
                        </span>
                      </div>

                      {/* Card Body (Front or Back) */}
                      <div className="py-6 text-center">
                        <AnimatePresence mode="wait">
                          {!isCardFlipped ? (
                            <motion.div
                              key="front"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              className="space-y-3"
                            >
                              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                                السؤال / المفهوم المطلوب
                              </span>
                              <h3 className="text-lg sm:text-xl font-black text-white leading-relaxed">
                                {card.front}
                              </h3>
                              <p className="text-xs text-slate-500 italic pt-2">
                                (اضغط على البطاقة لعرض الإجابة والشرح ↺)
                              </p>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="back"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              className="space-y-3"
                            >
                              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                                الإجابة النموذجية والمفهوم
                              </span>
                              <div className="text-base sm:text-lg font-bold text-slate-100 leading-relaxed max-w-lg mx-auto">
                                {card.back}
                              </div>
                              <p className="text-xs text-slate-500 italic pt-2">
                                (اضغط للعودة إلى وجه البطاقة ↺)
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Card Footer Self-Rating Action */}
                      <div className="flex items-center justify-between border-t border-white/5 pt-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMasteredCards(prev => {
                              const next = new Set(prev);
                              next.delete(card.id);
                              return next;
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-400 hover:text-white transition-colors"
                        >
                          أحتاج مراجعتها ↻
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMasteredCards(prev => new Set(prev).add(card.id));
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 ${
                            isMastered 
                              ? 'bg-emerald-500 text-slate-950 font-black' 
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isMastered ? 'تم الحفظ' : 'أتقنتها'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Navigation Buttons */}
                    <div className="flex items-center justify-between gap-3 pt-2">
                      <button
                        disabled={currentCardIdx === 0}
                        onClick={() => {
                          setCurrentCardIdx(prev => Math.max(0, prev - 1));
                          setIsCardFlipped(false);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none text-slate-300 text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        <ChevronRight className="w-4 h-4" />
                        <span>البطاقة السابقة</span>
                      </button>

                      <button
                        onClick={() => setIsCardFlipped(!isCardFlipped)}
                        className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-black transition-all flex items-center gap-1.5 shadow-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isCardFlipped ? 'عرض السؤال' : 'عرض الإجابة'}</span>
                      </button>

                      <button
                        disabled={currentCardIdx === flashcardsList.length - 1}
                        onClick={() => {
                          setCurrentCardIdx(prev => Math.min(flashcardsList.length - 1, prev + 1));
                          setIsCardFlipped(false);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none text-slate-300 text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        <span>البطاقة التالية</span>
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* ─── 5. SETTINGS TAB ─── */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto glass-surface p-6 rounded-3xl border border-white/5 bg-slate-900/50 space-y-5">
            <h4 className="text-base font-black text-white mb-1">إعدادات المنهج والتخزين</h4>
            <p className="text-xs text-slate-400">إدارة التخزين المحلي والتحميلات بدون اتصال</p>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">إفراغ بيانات المقرر المؤقتة</div>
                <div className="text-[10px] text-slate-400">حذف كاش الوحدات لتوفير مساحة في الهاتف</div>
              </div>
              <button
                onClick={() => {
                  units.forEach(u => removeUnitOffline(courseData.slug || courseData.id, u.unit_code));
                  setDownloadedUnits(new Set());
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-bold hover:bg-rose-500/20 transition-colors flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>إفراغ الكل</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5">
              <div className="text-xs font-bold text-white mb-1">حالة اتصال المنصة</div>
              <div className="text-[11px] text-slate-400">
                المقرر مجهز للعمل السريع والموثوق حتى في البيئات ذات الاتصال الضعيف أو المنقطع.
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Course Study Party Modal (Lazy-loaded, Course + Target Lesson Context) */}
      {studyPartyConfig.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setStudyPartyConfig(prev => ({ ...prev, isOpen: false }));
            }
          }}
        >
          <div className="w-full max-w-7xl max-h-[96vh] overflow-y-auto rounded-[2.5rem] shadow-2xl border border-slate-800 bg-slate-900">
            <FeatureGuard feature="study-party" mode="inline">
              <Suspense
                fallback={
                  <GifLoader size="lg" dark label="جاري فتح غرفة المذاكرة وأنشطة الدرس..." className="p-12" />
                }
              >
                <StudyParty
                  initialSubject={studyPartySubject}
                  initialTitle={studyPartyConfig.title || `مذاكرة: ${courseData.title}`}
                  initialPartyView={studyPartyConfig.initialView}
                  courseData={courseData}
                  initialUnitIdx={studyPartyConfig.unitIdx}
                  initialLessonIdx={studyPartyConfig.lessonIdx}
                  onClose={() => setStudyPartyConfig(prev => ({ ...prev, isOpen: false }))}
                  isModal={true}
                />
              </Suspense>
            </FeatureGuard>
          </div>
        </div>
      )}

      {/* Course / Lesson DeepTutor Modal (Lazy-loaded, Course + Multi-Unit + Lesson Context) */}
      {deepTutorModal.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDeepTutorModal(prev => ({ ...prev, isOpen: false }));
            }
          }}
        >
          <div className="w-full max-w-5xl h-[88vh] rounded-3xl shadow-2xl border border-purple-500/40 bg-slate-900 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Brain className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  المعلم الذكي DeepTutor • {deepTutorModal.lessonContext?.lesson_name || courseData.title}
                </span>
                {deepTutorModal.loadingLesson && (
                  <Loader2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 animate-spin shrink-0" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setDeepTutorModal(prev => ({ ...prev, isOpen: false }))}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 dark:hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                aria-label="إغلاق المعلم الذكي"
              >
                <XCircle className="w-4 h-4" />
                <span>إغلاق</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <FeatureGuard feature="deeptutor" mode="inline">
                <Suspense
                  fallback={
                    <GifLoader size="lg" dark label="جاري تشغيل المعلم الذكي DeepTutor..." className="h-full" />
                  }
                >
                  <DeepTutorPlugin
                    courseData={deepTutorModal.lessonContext}
                    selectedContexts={selectedDeepTutorContexts}
                    mode="embed"
                    isOpen={true}
                    onClose={() => setDeepTutorModal(prev => ({ ...prev, isOpen: false }))}
                  />
                </Suspense>
              </FeatureGuard>
            </div>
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
            onSelectLesson(0, 0);
          }}
        />
      )}
    </div>
  );
};
