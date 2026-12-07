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
import { FeatureGuard, useFeaturesMap } from '../features';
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
  downloadUnit, 
  isUnitDownloaded, 
  removeUnitOffline, 
  getDownloadedUnits,
  type UnitDownloadProgress,
  type DownloadOptions 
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
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-xl group-hover:scale-110 transition-transform duration-300">
              <BranchIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" />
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
  const [downloadProgress, setDownloadProgress] = useState<Record<string, UnitDownloadProgress>>({});
  const [downloadedUnits, setDownloadedUnits] = useState<Set<string>>(() => 
    getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id)
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [selectiveModalUnit, setSelectiveModalUnit] = useState<UnitStructureSummary | null>(null);
  const [optClassroom, setOptClassroom] = useState<boolean>(true);
  const [optPages, setOptPages] = useState<boolean>(true);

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
  const isStudyPartyVisible = !studyPartyAccess.isHidden;
  const isDeepTutorVisible = !deeptutorAccess.isHidden;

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
    () => buildCourseDeepTutorContexts(courseData, units, activeSubcourseSlug),
    [courseData, units, activeSubcourseSlug]
  );

  const selectedDeepTutorContexts = useMemo(() => {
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
  }, [selectedRevisionUnitIdxs, units, courseDeepTutorContexts]);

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

  // Refresh downloaded units state
  useEffect(() => {
    setDownloadedUnits(getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id));

    const handleLessonDownloaded = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode) {
        setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
      }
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
    };
    const handleAllCleared = () => {
      setDownloadedUnits(new Set());
    };

    window.addEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
    window.addEventListener('lms:offline-unit-deleted', handleUnitDeleted);
    window.addEventListener('lms:offline-all-cleared', handleAllCleared);

    return () => {
      window.removeEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
      window.removeEventListener('lms:offline-unit-deleted', handleUnitDeleted);
      window.removeEventListener('lms:offline-all-cleared', handleAllCleared);
    };
  }, [activeSubcourseSlug, courseData.slug, courseData.id]);

  // Determine if a lesson is completed
  const isLessonCompleted = (lesson: LessonStructureSummary): boolean => {
    if (authProgress?.[lesson.id] || authProgress?.[lesson.lesson_code]) return true;
    if (getLessonMastery(lesson.lesson_code || lesson.id) >= 80) return true;
    return false;
  };

  // Overall course stats
  const totalLessons = useMemo(() => {
    return units.reduce((acc, u) => acc + (u.lessons?.length || 0), 0);
  }, [units]);

  const totalCompletedLessons = useMemo(() => {
    let count = 0;
    units.forEach(u => {
      (u.lessons || []).forEach(l => {
        if (isLessonCompleted(l)) count++;
      });
    });
    return count;
  }, [units, authProgress, getLessonMastery]);

  const courseCompletionPercent = totalLessons > 0 
    ? Math.round((totalCompletedLessons / totalLessons) * 100) 
    : 0;

  const totalMastery = useMemo(() => {
    if (totalLessons === 0) return 0;
    let sum = 0;
    units.forEach(u => {
      u.lessons?.forEach(l => {
        sum += getLessonMastery(l.lesson_code || l.id);
      });
    });
    return Math.round(sum / totalLessons);
  }, [units, totalLessons, getLessonMastery]);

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

  const masterStats = useMemo(() => {
    if (displaySubcourses.length <= 1) {
      return { totalBranches: 1, totalUnits: units.length, totalLessons, totalCompleted: totalCompletedLessons, percent: courseCompletionPercent };
    }
    const totalBranches = displaySubcourses.length;
    let allUnitsCount = 0;
    let allLessonsCount = 0;
    let allCompletedCount = 0;

    (courseData.raw_subcourses || []).forEach(sc => {
      (sc.units || []).forEach(u => {
        allUnitsCount++;
        (u.lessons || []).forEach(l => {
          allLessonsCount++;
          if (isLessonCompleted(l)) allCompletedCount++;
        });
      });
    });

    return {
      totalBranches,
      totalUnits: allUnitsCount || units.length,
      totalLessons: allLessonsCount || totalLessons,
      totalCompleted: allCompletedCount,
      percent: allLessonsCount > 0 ? Math.round((allCompletedCount / allLessonsCount) * 100) : courseCompletionPercent
    };
  }, [courseData, displaySubcourses, units, totalLessons, totalCompletedLessons, courseCompletionPercent, authProgress, getLessonMastery]);

  const activeSubcourse = useMemo(() => {
    if (displaySubcourses.length <= 1) return null;
    const cleanActive = (activeSubcourseSlug || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
    return displaySubcourses.find(sc => {
      const s = (sc.slug || sc.id || sc.filename || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
      return s === cleanActive;
    }) || displaySubcourses[0];
  }, [displaySubcourses, activeSubcourseSlug]);

  const toggleUnitExpand = (idx: number) => {
    setExpandedUnitIdxs(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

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

  // Unit download handler
  const handleDownloadUnit = async (unit: UnitStructureSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    const uCode = unit.unit_code;
    
    if (downloadProgress[uCode]?.status === 'downloading') return;

    setDownloadError(null);
    try {
      await downloadUnit(courseData, unit, (prog) => {
        setDownloadProgress(prev => ({ ...prev, [uCode]: prog }));
        if (prog.status === 'completed') {
          setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
        } else if (prog.status === 'error' && prog.error) {
          setDownloadError(prog.error);
        }
      });
    } catch (err) {
      setDownloadProgress(prev => ({ ...prev, [uCode]: { unitCode: uCode, totalLessons: unit.lessons?.length || 0, completedLessons: 0, percent: 0, status: 'error', error: (err as Error).message } }));
      if (err instanceof QuotaExceededError) {
        setDownloadError(err.message || 'لا يمكنك تنزيل أكثر من وحدة واحدة في الأسبوع');
      } else {
        setDownloadError((err as Error)?.message || 'تعذر تنزيل الوحدة');
      }
    }
  };

  const startSelectiveDownload = async () => {
    if (!selectiveModalUnit) return;
    const unit = selectiveModalUnit;
    const uCode = unit.unit_code;
    setSelectiveModalUnit(null);

    if (downloadProgress[uCode]?.status === 'downloading') return;
    setDownloadError(null);

    try {
      await downloadUnit(
        courseData,
        unit,
        (prog) => {
          setDownloadProgress(prev => ({ ...prev, [uCode]: prog }));
          if (prog.status === 'completed') {
            setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
          } else if (prog.status === 'error' && prog.error) {
            setDownloadError(prog.error);
          }
        },
        {
          includeClassroom: optClassroom,
          includePages: optPages,
        }
      );
    } catch (err) {
      setDownloadProgress(prev => ({
        ...prev,
        [uCode]: {
          unitCode: uCode,
          totalLessons: unit.lessons?.length || 0,
          completedLessons: 0,
          percent: 0,
          status: 'error',
          error: (err as Error).message,
        },
      }));
      if (err instanceof QuotaExceededError) {
        setDownloadError(err.message || 'لا يمكنك تنزيل أكثر من وحدة واحدة في الأسبوع');
      } else {
        setDownloadError((err as Error)?.message || 'تعذر تنزيل الوحدة');
      }
    }
  };

  // Download all units of the current course / term
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const handleDownloadAllUnits = async () => {
    if (isDownloadingAll) return;
    setIsDownloadingAll(true);
    try {
      for (const unit of units) {
        const uCode = unit.unit_code;
        if (!downloadedUnits.has(uCode.toLowerCase())) {
          try {
            await downloadUnit(courseData, unit, (prog) => {
              setDownloadProgress(prev => ({ ...prev, [uCode]: prog }));
              if (prog.status === 'completed') {
                setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
              } else if (prog.status === 'error' && prog.error) {
                setDownloadError(prog.error);
              }
            });
          } catch (unitErr) {
            console.warn(`[handleDownloadAllUnits] Failed to download unit ${uCode}:`, unitErr);
            if (unitErr instanceof QuotaExceededError) {
              setDownloadError((unitErr as Error).message || 'لا يمكنك تنزيل أكثر من وحدة واحدة في الأسبوع');
              break; // quota reached — stop trying further units
            }
          }
        }
      }
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleRemoveUnitDownload = async (uCode: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await removeUnitOffline(activeSubcourseSlug || courseData.slug || courseData.id, uCode);
    setDownloadedUnits(prev => {
      const next = new Set(prev);
      next.delete(uCode.toLowerCase());
      return next;
    });
    setDownloadProgress(prev => {
      const next = { ...prev };
      delete next[uCode];
      return next;
    });
  };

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
        className={`sticky top-0 z-30 bg-slate-900/90 backdrop-blur-xl border-b border-white/5 transition-transform duration-200 ${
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
            <div className="min-w-0">
              {!isMobileNative && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-400">{courseData.subject || 'المنهج'}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-xs text-slate-400">نظرة عامة على المقرر</span>
                </div>
              )}
              <h1 className="text-xs sm:text-base font-black text-white truncate max-w-[165px] sm:max-w-md">
                {courseData.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isDeepTutorVisible && (
              <button
                type="button"
                onClick={openCourseDeepTutor}
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/35 font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                title="اسأل المعلم الذكي DeepTutor عن هذا المقرر"
              >
                <Brain className="w-3.5 h-3.5 text-purple-300" />
                <span className="hidden sm:inline">المعلم الذكي</span>
                {deeptutorAccess.isLocked && <Lock className="w-3 h-3 text-amber-400" />}
              </button>
            )}

            {isStudyPartyVisible && (
              <button
                type="button"
                onClick={() => openCourseStudyParty(recommendedCandidate?.uIdx ?? 0, recommendedCandidate?.lIdx ?? 0, 'resources')}
                className="min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                title="بدء سهرة مذاكرة تفاعلية بأنشطة الدرس"
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">غرفة مذاكرة</span>
                <span className="inline sm:hidden">مذاكرة</span>
                {studyPartyAccess.isLocked && <Lock className="w-3 h-3 text-amber-400" />}
              </button>
            )}

            {firstLessonCoords && (
              <button
                onClick={() => onSelectLesson(firstLessonCoords.uIdx, firstLessonCoords.lIdx)}
                className="min-h-[38px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>{isMobileNative ? 'متابعة' : 'متابعة التعلم'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══ Hero Banner (Hidden on native mobile to eliminate repeated title & vertical overload) ═══ */}
      {!isMobileNative && (
      <div className="bg-slate-900/60 border-b border-white/5 px-3 sm:px-6 py-3 sm:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <SubjectIcon className="w-6 h-6 sm:w-10 sm:h-10" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {courseData.subject || 'مقرر دراسي'}
                  </span>
                  {isMasterCourse && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>منهج شامل ({displaySubcourses.length} فروع)</span>
                    </span>
                  )}
                  {courseData.metadata?.grade && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      {formatGrade(courseData.metadata.grade)}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-white/10">
                    {formatTerm(courseData.metadata?.part).label}
                  </span>
                </div>
                <h2 className="text-lg sm:text-2xl font-black text-white mb-1.5">
                  {courseData.title}
                </h2>
                <p className="hidden sm:block text-xs sm:text-sm text-slate-400 max-w-xl">
                  {isMasterCourse
                    ? `منهج شامل يجمع ${displaySubcourses.length} فروع تعليمية متكاملة تشمل الدروس الرقمية، صفحات الكتاب الوزاري المطبوع، والأنشطة الداعمة.`
                    : 'منهج تفاعلي متكامل يشمل الدروس الرقمية، صفحات الكتاب الوزاري المطبوع، التمارين الذكية، والأنشطة الداعمة.'}
                </p>
              </div>
            </div>

            {/* Quick Metrics (مخفية على الهاتف — إحصائيات غير ضرورية) */}
            <div className="hidden sm:grid grid-cols-3 gap-1.5 sm:gap-3 w-full sm:w-auto bg-slate-900/60 p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/5 shrink-0">
              <div className="text-center px-2 sm:px-3 py-1">
                <div className="text-base sm:text-xl font-black text-white">
                  {masterStats.totalBranches > 1 ? masterStats.totalUnits : units.length}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                  {masterStats.totalBranches > 1 ? 'وحدة (كل الفروع)' : 'وحدات دراسية'}
                </div>
              </div>
              <div className="text-center px-2 sm:px-3 py-1 border-x border-white/5">
                <div className="text-base sm:text-xl font-black text-emerald-400">
                  {masterStats.totalBranches > 1 ? masterStats.totalLessons : totalLessons}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                  {masterStats.totalBranches > 1 ? 'درساً (كل الفروع)' : 'درساً تفاعلياً'}
                </div>
              </div>
              <div className="text-center px-2 sm:px-3 py-1">
                <div className="text-base sm:text-xl font-black text-teal-400">{totalMastery}%</div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">نسبة الإتقان</div>
              </div>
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
                const branchRaw = courseData.raw_subcourses?.find(r => {
                  const rSlug = (r.slug || r.id || r.filename || '').trim().toLowerCase().replace(/\.json$/i, '').replace(/_final$/i, '');
                  return rSlug === cleanSub;
                });
                const bUnits = branchRaw?.units?.length || (sc as any).units_count || 0;
                const bLessons = branchRaw?.units?.reduce((sum, u) => sum + (u.lessons?.length || 0), 0) || (sc as any).lessons_count || 0;
                
                let bCompleted = 0;
                if (branchRaw?.units) {
                  branchRaw.units.forEach(u => {
                    (u.lessons || []).forEach(l => {
                      if (isLessonCompleted(l)) bCompleted++;
                    });
                  });
                }
                const bPercent = bLessons > 0 ? Math.round((bCompleted / bLessons) * 100) : 0;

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
      <div className="bg-slate-900/40 border-b border-white/5 px-2 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar py-2 scroll-smooth snap-x px-1">
          {[
            { id: 'units', label: 'الوحدات والدروس', shortLabel: 'الدروس', icon: BookOpen, count: units.length },
            { id: 'dashboard', label: 'لوحة الإنجاز', shortLabel: 'الإنجاز', icon: BarChart3 },
            { id: 'tests', label: 'الاختبارات والتقييم', shortLabel: 'الاختبارات', icon: FileCheck },
            { id: 'reviews', label: 'المراجعات الذكية', shortLabel: 'المراجعات', icon: Sparkles },
            { id: 'settings', label: 'إعدادات المنهج', shortLabel: 'الإعدادات', icon: Settings },
          ].map(tab => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as OverviewTab)}
                className={`min-h-[40px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1 sm:gap-2 shrink-0 snap-center active:scale-95 ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-md font-black'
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
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6">
        
        {/* ─── 1. UNITS & LESSONS TAB (ENHANCED TOC) ─── */}
        {activeTab === 'units' && (
          <div className="space-y-4">
            {/* ═══ Course AI & Collaborative Study Hub (DeepTutor + StudyParty) ═══ */}
            {units.length > 0 && (
              <div className="rounded-2xl sm:rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-indigo-950/35 to-slate-900 p-4 sm:p-5 shadow-xl space-y-3.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/20 text-indigo-300 border border-indigo-400/35 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>مركز المذاكرة الذكية للمقرر</span>
                      </span>
                      {recommendedCandidate?.reason === 'weak' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/35">
                          فرصة لرفع الإتقان ({recommendedCandidate.mastery}%)
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-white truncate">
                      {recommendedCandidate
                        ? `الدرس المقترح الآن: ${recommendedCandidate.lesson.lesson_name}`
                        : `أدوات المذاكرة والتفاعل لـ ${courseData.title}`}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-400">
                      {recommendedCandidate
                        ? `${recommendedCandidate.unit.unit_name} • ابدأ المذاكرة الفردية/الجماعية بالأنشطة أو اطلب شرحاً فورياً من DeepTutor.`
                        : 'استخدم غرف المذاكرة التفاعلية مع أنشطة الدروس أو استعن بالمعلم الذكي DeepTutor للمراجعة.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {recommendedCandidate && (
                      <button
                        type="button"
                        onClick={() => onSelectLesson(recommendedCandidate.uIdx, recommendedCandidate.lIdx)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                      >
                        <Play className="w-3.5 h-3.5 fill-slate-950" />
                        <span>دخول الدرس</span>
                      </button>
                    )}

                    {isStudyPartyVisible && (
                      <button
                        type="button"
                        onClick={() =>
                          openCourseStudyParty(
                            recommendedCandidate?.uIdx ?? 0,
                            recommendedCandidate?.lIdx ?? 0,
                            'resources',
                            recommendedCandidate?.lesson.lesson_name
                          )
                        }
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/25 cursor-pointer active:scale-95"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>غرفة مذاكرة بالأنشطة</span>
                        {studyPartyAccess.isLocked && <Lock className="w-3 h-3 text-amber-300" />}
                      </button>
                    )}

                    {isDeepTutorVisible && (
                      <button
                        type="button"
                        onClick={() =>
                          recommendedCandidate
                            ? openLessonDeepTutor(
                                recommendedCandidate.uIdx,
                                recommendedCandidate.lIdx,
                                recommendedCandidate.lesson,
                                recommendedCandidate.unit
                              )
                            : openCourseDeepTutor()
                        }
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-purple-600/90 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-purple-600/25 cursor-pointer active:scale-95"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        <span>اسأل المعلم الذكي DeepTutor</span>
                        {deeptutorAccess.isLocked && <Lock className="w-3 h-3 text-amber-300" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Multi-Unit Revision Selector for DeepTutor */}
                {units.length > 1 && (
                  <div className="pt-2.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      <span className="text-[11px] font-bold text-purple-300 shrink-0 ml-1">
                        مراجعة وحدات محددة مع DeepTutor:
                      </span>
                      {units.map((u, idx) => {
                        const isPicked = selectedRevisionUnitIdxs.includes(idx);
                        return (
                          <button
                            key={u.id || idx}
                            type="button"
                            aria-pressed={isPicked}
                            onClick={() => toggleRevisionUnit(idx)}
                            className={`px-2.5 py-1 min-h-[32px] rounded-lg border text-[11px] font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                              isPicked
                                ? 'bg-purple-500/25 border-purple-400 text-purple-100'
                                : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {isPicked && <Check className="w-3 h-3 text-purple-300" />}
                            <span>الوحدة {idx + 1}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={openCourseDeepTutor}
                      className="px-3 py-1.5 min-h-[34px] rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-purple-200 text-[11px] font-bold shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      {selectedRevisionUnitIdxs.length > 0
                        ? `مراجعة (${selectedRevisionUnitIdxs.length}) وحدات الآن`
                        : 'مراجعة كل المقرر'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {downloadError && (
              <div className="flex items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{downloadError}</span>
                </div>
                <button onClick={() => setDownloadError(null)} className="text-slate-400 hover:text-white transition-colors">
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            )}
            {/* Units & Lessons Accordion List */}
            <div className="space-y-3.5">
              {units.map((unit, uIdx) => {
                const isExpanded = expandedUnitIdxs.has(uIdx);
                const uCode = unit.unit_code || `u${uIdx + 1}`;
                const isDownloaded = downloadedUnits.has(uCode.toLowerCase());
                const prog = downloadProgress[uCode];
                const isDownloading = prog?.status === 'downloading';
                const isDownloadError = prog?.status === 'error';
                const theme = UNIT_THEMES[uIdx % UNIT_THEMES.length];

                const unitLessons = unit.lessons || [];
                const completedInUnit = unitLessons.filter(l => isLessonCompleted(l)).length;
                const unitTotal = unitLessons.length;
                const unitPercent = unitTotal > 0 ? Math.round((completedInUnit / unitTotal) * 100) : 0;
                const isUnitFinished = unitTotal > 0 && completedInUnit === unitTotal;

                return (
                  <div
                    key={unit.id || uIdx}
                    className={`rounded-2xl sm:rounded-3xl border-2 transition-all duration-200 overflow-hidden bg-slate-900/90 ${theme.border} shadow-lg hover:shadow-xl`}
                  >
                    {/* Unit Header Card */}
                    <div
                      onClick={() => toggleUnitExpand(uIdx)}
                      className={`p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer transition-all ${theme.headerBg} ${theme.headerHover}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-black text-base shrink-0 shadow-lg ${theme.iconBg}`}>
                          {isUnitFinished ? (
                            <CheckCircle2 className="w-6 h-6 text-slate-950" />
                          ) : (
                            <span>{uIdx + 1}</span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className={`text-[11px] font-black uppercase tracking-wider ${theme.tagText}`}>
                              الوحدة {uIdx + 1}
                            </span>
                            {isGuest && uIdx > 0 && (
                              <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-500/30 flex items-center gap-1 shadow-xs">
                                <Lock className="w-3 h-3 text-amber-400" />
                                <span>مغلق للزوار</span>
                              </span>
                            )}
                            {isGuest && uIdx === 0 && (
                              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1 shadow-xs">
                                <Sparkles className="w-3 h-3 text-emerald-400" />
                                <span>تجربة مجانية</span>
                              </span>
                            )}
                            {isUnitFinished ? (
                              <span className="text-[10px] font-black text-emerald-200 bg-emerald-500/30 px-2.5 py-0.5 rounded-full border border-emerald-400/40 flex items-center gap-1 shadow-xs">
                                <Check className="w-3 h-3" />
                                <span>مكتملة بالكامل</span>
                              </span>
                            ) : completedInUnit > 0 ? (
                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shadow-xs ${theme.badge}`}>
                                {completedInUnit} من {unitTotal} مكتملة
                              </span>
                            ) : null}
                            {isDownloaded && !isMobileNative && (
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span className="hidden sm:inline">متاح أوفلاين</span>
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-base font-black text-white truncate drop-shadow-xs">
                            {unit.unit_name}
                          </h4>

                          {/* Unit Mini Progress Bar */}
                          <div className="flex items-center gap-2.5 mt-2">
                            <div className="w-24 sm:w-32 h-2 sm:h-2.5 rounded-full bg-slate-950/80 overflow-hidden border border-white/10 shadow-inner">
                              <div 
                                className={`h-full bg-gradient-to-r ${theme.bar} rounded-full transition-all duration-500 shadow-sm`}
                                style={{ width: `${unitPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] sm:text-[11px] font-bold text-slate-300">
                              {unitPercent}% ({unitTotal} دروس)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Unit Actions: Offline Download & Expand Chevron */}
                      <div className="flex items-center gap-2 shrink-0">
                        {isDownloading ? (
                          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-pulse shadow-sm">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{isMobileNative ? `${prog.percent}%` : `جاري التخزين ${prog.percent}%`}</span>
                          </div>
                        ) : isDownloaded ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              className="px-2 sm:px-2.5 py-1 rounded-xl bg-teal-500/20 border border-teal-500/40 text-teal-300 text-xs font-bold flex items-center gap-1.5 shadow-sm"
                              title="متاح أوفلاين"
                            >
                              <Zap className="w-3.5 h-3.5 text-teal-400" />
                              {!isMobileNative && <span className="hidden sm:inline">محمل أوفلاين</span>}
                            </span>
                            <button
                              onClick={(e) => handleRemoveUnitDownload(uCode, e)}
                              className="p-1.5 sm:px-2 sm:py-1 rounded-xl text-xs font-bold text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-center gap-1 border border-white/10 active:scale-95"
                              title="حذف البيانات المحملة لهذه الوحدة لتوفير المساحة"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            </button>
                          </div>
                        ) : isDownloadError ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectiveModalUnit(unit);
                            }}
                            className="p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-sm"
                            title={prog?.error || 'تعذر إكمال تحميل بعض ملفات الوحدة — اضغط لإعادة المحاولة'}
                          >
                            <RefreshCw className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-rose-400 shrink-0" />
                            {!isMobileNative && <span className="hidden sm:inline text-[11px] sm:text-xs">إعادة المحاولة</span>}
                          </button>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectiveModalUnit(unit);
                            }}
                            className="p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-emerald-500/20 text-slate-200 hover:text-emerald-300 transition-all border border-white/15 hover:border-emerald-500/40 flex items-center justify-center gap-1.5 active:scale-95 shadow-sm"
                            title="خيارات تحميل دروس وصور هذه الوحدة للعمل بدون اتصال"
                          >
                            <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
                            {!isMobileNative && <span className="hidden sm:inline text-[11px] sm:text-xs">تحميل أوفلاين</span>}
                          </button>
                        )}

                        <div
                          className={`w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-black/30 border border-white/10 flex items-center justify-center text-slate-300 transition-all duration-200 ${
                            isExpanded ? 'rotate-180 text-white bg-white/20 shadow-md' : 'hover:bg-white/15'
                          }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                    </div>

                    {/* Sub-Lessons List Container with Distinct Style & Color */}
                    {isExpanded && (
                      <div className={`${isMobileNative ? 'p-2.5 space-y-2' : 'p-3 sm:p-4.5 space-y-3'} bg-[#070b14] border-t-2 border-slate-800/90`}>
                        {/* Sub-list Header Info Strip */}
                        {!isMobileNative && (
                          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-bold shadow-xs">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-lg shadow-indigo-500/60 animate-pulse" />
                              <span className="text-slate-200 font-black">دروس ومحتوى الوحدة ({unitTotal} دروس)</span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-400">
                              <span>{completedInUnit} من {unitTotal} مكتملة</span>
                              {unitPercent > 0 && (
                                <span className="font-mono text-indigo-400 font-bold">({unitPercent}%)</span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Lessons List */}
                        <div className="space-y-2.5">
                          {unitLessons.map((lesson, lIdx) => {
                            const isDone = isLessonCompleted(lesson);
                            const mastery = getLessonMastery(lesson.lesson_code || lesson.id);
                            const isGuestLessonLocked = isGuest && !(uIdx === 0 && lIdx === 0);
                            const isUnitDown = downloadedUnits.has(uCode.toLowerCase());
                            const isUnitDownloading = downloadProgress[uCode]?.status === 'downloading';
                            const isThisLessonDownloading = isUnitDownloading && downloadProgress[uCode]?.completedLessons === lIdx;

                            return (
                              <div
                                key={lesson.id || lIdx}
                                onClick={() => {
                                  if (isGuestLessonLocked) {
                                    setGuestLockModal({
                                      isOpen: true,
                                      title: 'هذا الدرس متاح للطلاب المسجلين',
                                      description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المقرر.',
                                      lessonName: lesson.lesson_name,
                                      unitName: unit.unit_name
                                    });
                                      return;
                                  }
                                  onSelectLesson(uIdx, lIdx);
                                }}
                                className={`p-3.5 sm:p-4 rounded-xl border-y border-l border-r-4 transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer group shadow-sm hover:shadow-md ${
                                  isGuestLessonLocked
                                    ? 'border-r-amber-500 border-amber-500/25 bg-slate-900/60 hover:bg-slate-900/90 hover:border-amber-500/50'
                                    : isDone 
                                    ? 'border-r-emerald-500 border-emerald-500/30 bg-emerald-950/20 hover:bg-emerald-950/40' 
                                    : isUnitDown
                                    ? 'border-r-teal-500 border-teal-500/30 bg-teal-950/15 hover:bg-teal-950/30'
                                    : 'border-r-indigo-500 border-slate-800/90 bg-slate-900/90 hover:bg-slate-850 hover:border-slate-700'
                                }`}
                              >
                                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                                  {/* Lesson Status / Number Badge */}
                                  <div className={`w-9 sm:w-10 h-9 sm:h-10 rounded-xl flex items-center justify-center text-xs sm:text-sm font-black shrink-0 transition-all shadow-inner ${
                                    isGuestLessonLocked
                                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                      : isThisLessonDownloading
                                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 animate-pulse'
                                      : isDone
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-emerald-500/20'
                                      : isUnitDown
                                      ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                                      : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 group-hover:bg-indigo-500/30 shadow-inner'
                                  }`}>
                                    {isGuestLessonLocked ? (
                                      <Lock className="w-4 h-4 text-amber-400" />
                                    ) : isThisLessonDownloading ? (
                                      <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
                                    ) : isDone ? (
                                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                    ) : isUnitDown ? (
                                      <div className="flex flex-col items-center justify-center leading-none">
                                        <span className="text-[10px] text-teal-400">⚡</span>
                                        <span className="text-[10px]">{lIdx + 1}</span>
                                      </div>
                                    ) : (
                                      <span>{lIdx + 1}</span>
                                    )}
                                  </div>

                                  {isMobileNative ? (
                                    <div className="min-w-0 flex-1">
                                      <h5 className="text-[13px] font-black text-slate-100 truncate leading-snug">
                                        {lesson.lesson_name}
                                      </h5>
                                      {(lesson.start_page || isUnitDown || mastery > 0 || isThisLessonDownloading) && (
                                        <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                                          {lesson.start_page && lesson.end_page && (
                                            <span className="inline-flex items-center gap-1 text-cyan-300/90 font-bold">
                                              <BookOpen className="w-3 h-3 text-cyan-400" />
                                              <span>{lesson.start_page}-{lesson.end_page}</span>
                                            </span>
                                          )}
                                          {isUnitDown && (
                                            <span
                                              className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-teal-500/15 text-teal-400 border border-teal-500/30"
                                              title="متاح أوفلاين (قاعة وصفحات الكتاب)"
                                            >
                                              <Zap className="w-3 h-3" />
                                            </span>
                                          )}
                                          {isThisLessonDownloading && (
                                            <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin" />
                                          )}
                                          {mastery > 0 && (
                                            <span className="inline-flex items-center gap-0.5 text-emerald-300 font-bold">
                                              <Award className="w-3 h-3 text-emerald-400" />
                                              <span>{mastery}%</span>
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                      <h5 className="text-xs sm:text-sm font-black text-slate-100 group-hover:text-white truncate">
                                        {lesson.lesson_name}
                                      </h5>
                                      {isGuestLessonLocked ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                          <Lock className="w-2.5 h-2.5" />
                                          <span>متاح بعد التسجيل</span>
                                        </span>
                                      ) : isDone ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                          <Check className="w-2.5 h-2.5" />
                                          <span>مكتمل</span>
                                        </span>
                                      ) : isGuest && uIdx === 0 && lIdx === 0 ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                          <Sparkles className="w-2.5 h-2.5" />
                                          <span>معاينة مجانية</span>
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                          <span>الدرس {lIdx + 1}</span>
                                        </span>
                                      )}

                                      {isUnitDown && (
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-xs">
                                          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                                          <span>⚡ جاهز أوفلاين</span>
                                          <span className="text-teal-400/60">•</span>
                                          <span title="الحصة الافتراضية والصوتيات محفوظة محلياً">🎓</span>
                                          <span title="صفحات الكتاب المدرسي محفوظة محلياً">📖</span>
                                        </span>
                                      )}

                                      {isThisLessonDownloading && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40 animate-pulse">
                                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                          <span>جاري الحفظ أوفلاين...</span>
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 sm:gap-2.5 text-[10px] text-slate-400 flex-wrap">
                                      {lesson.start_page && lesson.end_page ? (
                                        <span className="flex items-center gap-1 text-cyan-300 bg-cyan-950/40 px-2.5 py-0.5 rounded-md border border-cyan-500/30 font-bold">
                                          <BookOpen className="w-3 h-3 text-cyan-400" />
                                          <span>ص {lesson.start_page} - {lesson.end_page}</span>
                                        </span>
                                      ) : (
                                        <span className="flex items-center gap-1 text-amber-300 bg-amber-950/40 px-2.5 py-0.5 rounded-md border border-amber-500/30 font-bold">
                                          <Sparkles className="w-3 h-3 text-amber-400" />
                                          <span>درس رقمي تفاعلي</span>
                                        </span>
                                      )}

                                      {isUnitDown && (
                                        <span className="flex items-center gap-1 text-teal-300 bg-teal-950/40 px-2 py-0.5 rounded-md border border-teal-500/30 font-bold">
                                          <Zap className="w-2.5 h-2.5 text-teal-400" />
                                          <span>استذكار بدون استهلاك نت</span>
                                        </span>
                                      )}

                                      <span className="text-slate-600 hidden sm:inline">•</span>
                                      <span className="text-slate-400 hidden sm:inline">أنشطة وتدريبات</span>
                                      {mastery > 0 && (
                                        <span className="flex items-center gap-1 text-emerald-300 bg-emerald-950/50 px-2.5 py-0.5 rounded-md border border-emerald-500/30 font-bold">
                                          <Award className="w-3 h-3 text-emerald-400" />
                                          <span>{mastery}% إتقان</span>
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  )}
                                </div>

                                {/* Action Button & Per-Lesson Study Shortcuts */}
                                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                  {isDeepTutorVisible && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (isGuestLessonLocked) {
                                          setGuestLockModal({
                                            isOpen: true,
                                            title: 'المعلم الذكي DeepTutor متاح للطلاب المسجلين',
                                            description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لاستخدام المعلم الذكي في جميع الدروس.',
                                            lessonName: lesson.lesson_name,
                                            unitName: unit.unit_name
                                          });
                                          return;
                                        }
                                        openLessonDeepTutor(uIdx, lIdx, lesson, unit);
                                      }}
                                      className="w-9 h-9 sm:w-auto sm:px-2.5 sm:py-1.5 min-h-[36px] rounded-xl bg-purple-500/15 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 flex items-center justify-center gap-1 text-[11px] font-bold transition-all active:scale-95 cursor-pointer"
                                      title={`اسأل المعلم الذكي DeepTutor عن: ${lesson.lesson_name}`}
                                      aria-label={`اسأل المعلم الذكي عن ${lesson.lesson_name}`}
                                    >
                                      <Brain className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                                      <span className="hidden md:inline">AI</span>
                                      {deeptutorAccess.isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                                    </button>
                                  )}

                                  {isStudyPartyVisible && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (isGuestLessonLocked) {
                                          setGuestLockModal({
                                            isOpen: true,
                                            title: 'غرف المذاكرة بالأنشطة متاحة للطلاب المسجلين',
                                            description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمذاكرة جميع الدروس.',
                                            lessonName: lesson.lesson_name,
                                            unitName: unit.unit_name
                                          });
                                          return;
                                        }
                                        openCourseStudyParty(uIdx, lIdx, 'resources', lesson.lesson_name);
                                      }}
                                      className="w-9 h-9 sm:w-auto sm:px-2.5 sm:py-1.5 min-h-[36px] rounded-xl bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 flex items-center justify-center gap-1 text-[11px] font-bold transition-all active:scale-95 cursor-pointer"
                                      title={`فتح غرفة مذاكرة وأنشطة لـ: ${lesson.lesson_name}`}
                                      aria-label={`مذاكرة ${lesson.lesson_name} في غرفة تفاعلية`}
                                    >
                                      <Users className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                                      <span className="hidden md:inline">غرفة</span>
                                      {studyPartyAccess.isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                                    </button>
                                  )}

                                  {isMobileNative ? (
                                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm ${
                                      isGuestLessonLocked
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        : isDone
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : isUnitDown
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-indigo-600 text-white'
                                    }`}>
                                      {isGuestLessonLocked ? (
                                        <Lock className="w-4 h-4" />
                                      ) : isUnitDown ? (
                                        <Play className="w-4 h-4 fill-white" />
                                      ) : (
                                        <ChevronLeft className="w-4 h-4" />
                                      )}
                                    </span>
                                  ) : (
                                  <span className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm active:scale-95 ${
                                    isGuestLessonLocked
                                      ? 'bg-amber-500/20 text-amber-300 group-hover:bg-amber-500 group-hover:text-slate-950 border border-amber-500/30'
                                      : isDone
                                      ? 'bg-slate-800 text-emerald-300 group-hover:bg-emerald-500 group-hover:text-slate-950 border border-emerald-500/30'
                                      : isUnitDown
                                      ? 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-500/20'
                                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                                  }`}>
                                    {isGuestLessonLocked ? (
                                      <>
                                        <Lock className="w-3.5 h-3.5" />
                                        <span>مغلق</span>
                                      </>
                                    ) : isUnitDown ? (
                                      <>
                                        <span>{isDone ? 'مراجعة أوفلاين' : 'استذكار أوفلاين'}</span>
                                        <span className="text-xs">⚡</span>
                                      </>
                                    ) : (
                                      <>
                                        <span>{isDone ? 'مراجعة' : 'دخول الدرس'}</span>
                                        <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
                                      </>
                                    )}
                                  </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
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

      {/* Selective Download Modal for CourseViewer & Classroom */}
      {selectiveModalUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700/60 shadow-2xl overflow-hidden p-6 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">تخصيص التحميل بدون إنترنت</h3>
                  <p className="text-xs text-slate-400">اختر المحتويات المراد حفظها في ذاكرة الجهاز</p>
                </div>
              </div>
              <button
                onClick={() => setSelectiveModalUnit(null)}
                className="w-8 h-8 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950/50 border border-slate-800">
                <div className="text-xs font-bold text-cyan-400">{selectiveModalUnit.unit_name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  تحتوي على {selectiveModalUnit.lessons?.length || 0} درساً تعليمياً
                </div>
              </div>

              {/* Option 1: Classroom Audio & Visuals */}
              <label className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                optClassroom 
                  ? 'bg-cyan-950/20 border-cyan-500/40 text-white' 
                  : 'bg-slate-950/30 border-slate-800/80 text-slate-400 hover:border-slate-700'
              }`}>
                <input
                  type="checkbox"
                  checked={optClassroom}
                  onChange={(e) => setOptClassroom(e.target.checked)}
                  className="mt-1 rounded accent-cyan-500 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-white">
                    <span>🎓 قاعة المحاكاة التفاعلية والصوتيات</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    سيناريو المعلم الرقمي التفاعلي، ملفات الصوت عالية النقاء، والأنشطة المبرمجة للمذاكرة بدون اتصال.
                  </p>
                </div>
              </label>

              {/* Option 2: Printed Pages */}
              <label className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                optPages 
                  ? 'bg-amber-950/20 border-amber-500/40 text-white' 
                  : 'bg-slate-950/30 border-slate-800/80 text-slate-400 hover:border-slate-700'
              }`}>
                <input
                  type="checkbox"
                  checked={optPages}
                  onChange={(e) => setOptPages(e.target.checked)}
                  className="mt-1 rounded accent-amber-500 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-white">
                    <span>📖 صفحات الكتاب المدرسي المصورة</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    نسخ واضحة ومضغوطة من صفحات كتاب الوزارة المقابلة لدروس الوحدة للمطالعة البصرية المستمرة.
                  </p>
                </div>
              </label>

              <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 flex items-center gap-2 text-[10px] text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  يتم حفظ المحتوى في ذاكرة الجهاز ليعمل العارض بسلاسة تامة بدون اتصال بالإنترنت.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setSelectiveModalUnit(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!optClassroom && !optPages}
                onClick={startSelectiveDownload}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-bold shadow-lg shadow-cyan-500/20 transition-all flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>بدء التحميل الآن</span>
              </button>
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
