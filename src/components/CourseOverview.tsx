import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, ChevronLeft, Download, CheckCircle2, Award, 
  BarChart3, Settings, FileCheck, Layers, Sparkles, 
  Clock, Play, Trash2, Loader2, Check, RefreshCw,
  Zap, Video, Brain, FlaskConical, Trophy, WifiOff,
  RotateCcw, Shuffle, HelpCircle, XCircle, ChevronRight,
  FolderOpen, Bookmark, CheckCircle, Circle, PlayCircle,
  FileText, Flame, Filter, ChevronDown, Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StudyParty } from './StudyParty';
import { useFeature } from '../features';
import { 
  fetchCourseFlashcardsAndQuestions,
  type CourseStructureData, 
  type UnitStructureSummary, 
  type LessonStructureSummary,
  type ProcessedFlashcard,
  type ProcessedQuestion
} from '../services/courseApi';
import { getSubjectMeta, formatGrade, formatTerm } from '../lib/subjectIcons';
import { 
  downloadUnit, 
  isUnitDownloaded, 
  removeUnitOffline, 
  getDownloadedUnits,
  type UnitDownloadProgress 
} from '../services/unitOfflineManager';

const UNIT_THEMES = [
  {
    border: 'border-emerald-500/30 hover:border-emerald-400/50',
    headerBg: 'bg-emerald-500/5 hover:bg-emerald-500/10',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'from-emerald-500 to-teal-400',
    text: 'text-emerald-400',
    iconBg: 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400',
  },
  {
    border: 'border-sky-500/30 hover:border-sky-400/50',
    headerBg: 'bg-sky-500/5 hover:bg-sky-500/10',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    bar: 'from-sky-500 to-cyan-400',
    text: 'text-sky-400',
    iconBg: 'bg-sky-500/15 border-sky-500/25 text-sky-400',
  },
  {
    border: 'border-violet-500/30 hover:border-violet-400/50',
    headerBg: 'bg-violet-500/5 hover:bg-violet-500/10',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    bar: 'from-violet-500 to-purple-400',
    text: 'text-violet-400',
    iconBg: 'bg-violet-500/15 border-violet-500/25 text-violet-400',
  },
  {
    border: 'border-amber-500/30 hover:border-amber-400/50',
    headerBg: 'bg-amber-500/5 hover:bg-amber-500/10',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'from-amber-500 to-yellow-400',
    text: 'text-amber-400',
    iconBg: 'bg-amber-500/15 border-amber-500/25 text-amber-400',
  },
  {
    border: 'border-teal-500/30 hover:border-teal-400/50',
    headerBg: 'bg-teal-500/5 hover:bg-teal-500/10',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    bar: 'from-teal-500 to-emerald-400',
    text: 'text-teal-400',
    iconBg: 'bg-teal-500/15 border-teal-500/25 text-teal-400',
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
  const { progress: authProgress } = useAuth();
  const [activeTab, setActiveTab] = useState<OverviewTab>('units');
  const [expandedUnitIdxs, setExpandedUnitIdxs] = useState<Set<number>>(() => new Set([0]));
  const [downloadProgress, setDownloadProgress] = useState<Record<string, UnitDownloadProgress>>({});
  const [downloadedUnits, setDownloadedUnits] = useState<Set<string>>(() => 
    getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id)
  );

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
  const [isStudyPartyOpen, setIsStudyPartyOpen] = useState(false);
  const { isEnabled: isStudyPartyEnabled } = useFeature('study-party');

  const subjectMeta = getSubjectMeta(courseData.subject, courseData.title);
  const SubjectIcon = subjectMeta.icon;

  const studyPartySubject = useMemo((): 'chemistry' | 'physics' | 'math' => {
    const slug = (activeSubcourseSlug || courseData.slug || courseData.id || '').toLowerCase();
    if (slug.includes('chm') || slug.includes('chem')) return 'chemistry';
    if (slug.includes('phy')) return 'physics';
    if (slug.includes('math')) return 'math';
    return 'physics';
  }, [activeSubcourseSlug, courseData.slug, courseData.id]);

  // Refresh downloaded units state
  useEffect(() => {
    setDownloadedUnits(getDownloadedUnits(activeSubcourseSlug || courseData.slug || courseData.id));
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

    await downloadUnit(courseData, unit, (prog) => {
      setDownloadProgress(prev => ({ ...prev, [uCode]: prog }));
      if (prog.status === 'completed') {
        setDownloadedUnits(prev => new Set(prev).add(uCode.toLowerCase()));
      }
    });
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
              }
            });
          } catch (unitErr) {
            console.warn(`[handleDownloadAllUnits] Failed to download unit ${uCode}:`, unitErr);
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
      tag: 'HTML تفاعلي',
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
      tag: 'Cloudflare',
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
      description: 'مساعد DeepTutor الذكي للإجابة الفورية وشرح المسائل الصعبة على مدار الساعة',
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

  // Find first lesson to resume
  const firstLessonCoords = useMemo(() => {
    if (units.length > 0 && units[0].lessons?.length > 0) {
      return { uIdx: 0, lIdx: 0, lesson: units[0].lessons[0] };
    }
    return null;
  }, [units]);

  return (
    <div className="h-full min-h-screen overflow-y-auto bg-slate-950 text-slate-100 flex flex-col" dir="rtl">
      
      {/* ═══ Header Bar ═══ */}
      <header className="sticky top-0 z-30 bg-slate-900/80 backdrop-blur-xl border-b border-white/5 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateHome}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-bold"
              title="العودة لقائمة المناهج"
            >
              <ChevronLeft className="w-4 h-4 rotate-180 text-emerald-400" />
              <span>المناهج</span>
            </button>
            <div className="h-4 w-px bg-white/10" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-emerald-400">{courseData.subject || 'المنهج'}</span>
                <span className="text-slate-600">•</span>
                <span className="text-xs text-slate-400">نظرة عامة على المقرر</span>
              </div>
              <h1 className="text-sm sm:text-base font-black text-white truncate max-w-xs sm:max-w-md">
                {courseData.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isStudyPartyEnabled && (
              <button
                onClick={() => setIsStudyPartyOpen(true)}
                className="px-3 sm:px-3.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                title="بدء سهرة مذاكرة تفاعلية بالصوت أو الفيديو لهذا المقرر"
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">سهرة مذاكرة</span>
                <span className="inline sm:hidden">سهرة</span>
              </button>
            )}

            {firstLessonCoords && (
              <button
                onClick={() => onSelectLesson(firstLessonCoords.uIdx, firstLessonCoords.lIdx)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>متابعة التعلم</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══ Hero Banner ═══ */}
      <div className="bg-gradient-to-b from-slate-900/60 to-transparent border-b border-white/5 px-3 sm:px-6 py-3 sm:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xl shrink-0">
                <SubjectIcon className="w-6 h-6 sm:w-10 sm:h-10" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {courseData.subject || 'مقرر دراسي'}
                  </span>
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
                  منهج تفاعلي متكامل يشمل الدروس الرقمية، صفحات الكتاب الوزاري المطبوع، التمارين الذكية، والأنشطة الداعمة.
                </p>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3 w-full sm:w-auto bg-slate-900/60 p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/5 shrink-0">
              <div className="text-center px-2 sm:px-3 py-1">
                <div className="text-base sm:text-xl font-black text-white">{units.length}</div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">وحدات دراسية</div>
              </div>
              <div className="text-center px-2 sm:px-3 py-1 border-x border-white/5">
                <div className="text-base sm:text-xl font-black text-emerald-400">{totalLessons}</div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">درساً تفاعلياً</div>
              </div>
              <div className="text-center px-2 sm:px-3 py-1">
                <div className="text-base sm:text-xl font-black text-teal-400">{totalMastery}%</div>
                <div className="text-[9px] sm:text-[10px] font-bold text-slate-400">نسبة الإتقان</div>
              </div>
            </div>
          </div>

          {/* ═══ فروع وأقسام المقرر الدراسي (Subcourses / Branches) ═══ */}
          {courseData.sub_courses && courseData.sub_courses.length > 1 && (
            <div className="mt-5 pt-4 border-t border-white/5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span>فروع وأقسام المقرر الدراسي:</span>
                </p>
                <span className="text-[10px] text-slate-400 font-bold bg-white/5 px-2.5 py-0.5 rounded-full border border-white/5">
                  {courseData.sub_courses.length} فروع متكاملة
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                {courseData.sub_courses.map((sc, idx) => {
                  const subSlug = sc.slug || sc.filename || sc.id || '';
                  const isActive = subSlug === activeSubcourseSlug || sc.filename === activeSubcourseSlug || sc.slug === activeSubcourseSlug;
                  const branchTitle = sc.subject || sc.filename;
                  const branchRaw = courseData.raw_subcourses?.find(r => (r.slug || r.id || r.filename) === subSlug);
                  const bUnits = branchRaw?.units?.length || 0;
                  const bLessons = branchRaw?.units?.reduce((sum, u) => sum + (u.lessons?.length || 0), 0) || 0;

                  return (
                    <button
                      key={subSlug || idx}
                      onClick={() => onSwitchSubcourse(subSlug)}
                      className={`p-3 rounded-2xl text-right transition-all flex items-center justify-between gap-3 border ${
                        isActive
                          ? 'bg-emerald-500/15 border-emerald-400/60 shadow-lg shadow-emerald-500/10'
                          : 'bg-slate-900/60 border-white/5 text-slate-400 hover:text-white hover:bg-slate-800/80 hover:border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                            : 'bg-slate-800 border-white/5 text-slate-500'
                        }`}>
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className={`text-xs font-black truncate ${isActive ? 'text-white' : 'text-slate-300'}`}>
                            {branchTitle}
                          </h4>
                          {(bUnits > 0 || bLessons > 0) && (
                            <p className="text-[10px] text-slate-400 font-bold flex items-center gap-1 mt-0.5">
                              {bUnits > 0 && <span>{bUnits} وحدات</span>}
                              {bUnits > 0 && bLessons > 0 && <span>•</span>}
                              {bLessons > 0 && <span>{bLessons} درساً</span>}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black border border-emerald-400/30">
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>الفرع الحالي</span>
                          </span>
                        ) : (
                          <ChevronLeft className="w-4 h-4 text-slate-600 rotate-180" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══ مميزات المنهج التعليمي (Course Features Showcase) ═══ */}
          <div className="hidden sm:block mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-white/5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs sm:text-sm font-black text-white">مميزات المنهج التعليمي</h3>
              </div>
              <span className="text-[10px] font-bold text-slate-400 bg-white/5 px-2.5 py-0.5 rounded-full border border-white/5">
                7 أدوات تعليمية تفاعلية
              </span>
            </div>

            <div className="flex gap-2.5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 hide-scrollbar sm:grid sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 sm:gap-2.5 sm:overflow-visible sm:pb-0">
              {courseFeatures.map((feat, idx) => {
                const FeatIcon = feat.icon;
                return (
                  <div
                    key={idx}
                    className={`min-w-[180px] sm:min-w-0 snap-center shrink-0 sm:shrink p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border transition-all duration-200 hover:scale-[1.02] flex flex-col justify-between ${feat.cardBg} ${feat.cardBorder}`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${feat.iconBg}`}>
                        <FeatIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                      <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md ${feat.badgeBg} ${feat.badgeText}`}>
                        {feat.tag}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-[11px] sm:text-xs font-black text-white line-clamp-1 mb-1">
                        {feat.title}
                      </h4>
                      <p className="text-[9px] sm:text-[10px] text-slate-400 line-clamp-2 leading-snug">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
        </div>
      </div>
    </div>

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
            {/* Overall Course Progress Banner */}
            <div className="glass-surface p-4 sm:p-5 rounded-2xl border border-white/5 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-slate-900/90 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black shadow-inner shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-white">فهرس المحتوى والتقدم الدراسي</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-xs">
                        {courseCompletionPercent}% إنجاز
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      تم إكمال {totalCompletedLessons} من إجمالي {totalLessons} درساً تفاعلياً في المقرر
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  <button
                    onClick={handleDownloadAllUnits}
                    disabled={isDownloadingAll || (units.length > 0 && units.every(u => downloadedUnits.has((u.unit_code || '').toLowerCase())))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 ${
                      units.length > 0 && units.every(u => downloadedUnits.has((u.unit_code || '').toLowerCase()))
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 cursor-pointer'
                    }`}
                    title="تحميل جميع وحدات ودروس هذا المنهج دفعة واحدة للعمل أوفلاين"
                  >
                    {isDownloadingAll ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري تحميل المنهج...</span>
                      </>
                    ) : units.length > 0 && units.every(u => downloadedUnits.has((u.unit_code || '').toLowerCase())) ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>المنهج محمل بالكامل أوفلاين</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل كامل المقرر أوفلاين ({units.length} وحدات)</span>
                      </>
                    )}
                  </button>

                  <div className="text-xs font-bold text-slate-300 bg-white/5 px-3 py-1.5 rounded-xl border border-white/5 flex items-center gap-1.5 shadow-xs">
                    {downloadedUnits.size > 0 ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>{downloadedUnits.size} من {units.length} وحدات</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-slate-400">
                        <WifiOff className="w-3.5 h-3.5 text-slate-500" />
                        <span>أوفلاين</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Course Progress Bar */}
              <div className="w-full h-2 rounded-full bg-slate-800/90 overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${courseCompletionPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 rounded-full"
                />
              </div>
            </div>


            {/* Units & Lessons Accordion List */}
            <div className="space-y-3.5">
              {units.map((unit, uIdx) => {
                const isExpanded = expandedUnitIdxs.has(uIdx);
                const uCode = unit.unit_code || `u${uIdx + 1}`;
                const isDownloaded = downloadedUnits.has(uCode.toLowerCase());
                const prog = downloadProgress[uCode];
                const isDownloading = prog?.status === 'downloading';
                const theme = UNIT_THEMES[uIdx % UNIT_THEMES.length];

                const unitLessons = unit.lessons || [];
                const completedInUnit = unitLessons.filter(l => isLessonCompleted(l)).length;
                const unitTotal = unitLessons.length;
                const unitPercent = unitTotal > 0 ? Math.round((completedInUnit / unitTotal) * 100) : 0;
                const isUnitFinished = unitTotal > 0 && completedInUnit === unitTotal;

                return (
                  <div
                    key={unit.id || uIdx}
                    className={`rounded-2xl border transition-all duration-200 overflow-hidden bg-slate-900/40 ${theme.border} shadow-sm hover:shadow-md`}
                  >
                    {/* Unit Header Card */}
                    <div
                      onClick={() => toggleUnitExpand(uIdx)}
                      className={`p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${theme.headerBg}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center font-black text-sm shrink-0 shadow-inner ${theme.iconBg}`}>
                          {isUnitFinished ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <span>{uIdx + 1}</span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              الوحدة {uIdx + 1}
                            </span>
                            {isUnitFinished ? (
                              <span className="text-[10px] font-black text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span>مكتملة بالكامل</span>
                              </span>
                            ) : completedInUnit > 0 ? (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${theme.badge}`}>
                                {completedInUnit} من {unitTotal} مكتملة
                              </span>
                            ) : null}
                            {isDownloaded && (
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span className="hidden sm:inline">متاح أوفلاين</span>
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-base font-black text-white truncate">
                            {unit.unit_name}
                          </h4>

                          {/* Unit Mini Progress Bar */}
                          <div className="flex items-center gap-2 mt-1.5">
                            <div className="w-20 sm:w-28 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div 
                                className={`h-full bg-gradient-to-r ${theme.bar} rounded-full transition-all duration-500`}
                                style={{ width: `${unitPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">
                              {unitPercent}% ({unitTotal} دروس)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Unit Actions: Offline Download & Expand Chevron */}
                      <div className="flex items-center gap-2 shrink-0">
                        {isDownloading ? (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{prog.percent}%</span>
                          </div>
                        ) : isDownloaded ? (
                          <button
                            onClick={(e) => handleRemoveUnitDownload(uCode, e)}
                            className="px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center gap-1 border border-white/5 active:scale-95"
                            title="حذف البيانات المحملة لهذه الوحدة"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                            <span className="inline sm:hidden text-[10px]">حذف</span>
                            <span className="hidden sm:inline">حذف الأوفلاين</span>
                          </button>
                        ) : (
                          <button
                            onClick={(e) => handleDownloadUnit(unit, e)}
                            className="px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 transition-all border border-white/10 hover:border-emerald-500/30 flex items-center gap-1 sm:gap-1.5 active:scale-95"
                            title="تحميل دروس وصور هذه الوحدة للعمل بدون اتصال"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="inline sm:hidden text-[10px]">تحميل</span>
                            <span className="hidden sm:inline">تحميل أوفلاين</span>
                          </button>
                        )}

                        <div
                          className={`w-8 h-8 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-slate-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-white bg-white/10' : ''
                          }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                    </div>

                    {/* Scrollable Lesson Items Container */}
                    {isExpanded && (
                      <div className="border-t border-white/5 p-2 sm:p-3 bg-slate-950/60 space-y-2">
                        {unitLessons.map((lesson, lIdx) => {
                          const isDone = isLessonCompleted(lesson);
                          const mastery = getLessonMastery(lesson.lesson_code || lesson.id);

                          return (
                            <div
                              key={lesson.id || lIdx}
                              onClick={() => onSelectLesson(uIdx, lIdx)}
                              className={`p-3 sm:p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer group ${
                                isDone 
                                  ? 'bg-slate-900/80 hover:bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/40' 
                                  : 'bg-slate-900/40 hover:bg-slate-800/80 border-white/5 hover:border-white/15'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* Lesson Status Indicator Icon */}
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition-colors ${
                                  isDone
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-white/5 group-hover:bg-white/10 text-slate-400 group-hover:text-white border border-white/5'
                                }`}>
                                  {isDone ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <span>{lIdx + 1}</span>
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <h5 className="text-xs sm:text-sm font-black text-slate-200 group-hover:text-white truncate">
                                      {lesson.lesson_name}
                                    </h5>
                                    {isDone && (
                                      <span className="hidden sm:inline-flex px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                                        مكتمل ✓
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                    {lesson.start_page && lesson.end_page ? (
                                      <span className="flex items-center gap-1 text-slate-400">
                                        <BookOpen className="w-3 h-3 text-cyan-400" />
                                        <span>ص {lesson.start_page} - {lesson.end_page}</span>
                                      </span>
                                    ) : (
                                      <span>درس رقمي تفاعلي</span>
                                    )}
                                    <span className="text-slate-600">•</span>
                                    <span className="text-slate-500">أنشطة وتمارين</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {mastery > 0 && (
                                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                    {mastery}% إتقان
                                  </span>
                                )}
                                <span className="px-3 sm:px-3 py-2 sm:py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-slate-950 text-xs font-black transition-all flex items-center gap-1 shadow-xs">
                                  <span>{isDone ? 'مراجعة' : 'دخول'}</span>
                                  <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── 2. DASHBOARD TAB ─── */}
        {activeTab === 'dashboard' && (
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
              <div className="glass-surface p-12 rounded-2xl border border-white/5 text-center bg-slate-900/40">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-300">جاري سحب وتجهيز بنك الأسئلة عشوائياً...</p>
              </div>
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
                            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black text-xs flex items-center gap-2 transition-all shadow-md active:scale-95"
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
              <div className="glass-surface p-12 rounded-2xl border border-white/5 text-center bg-slate-900/40">
                <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-300">جاري تحميل وترتيب بطاقات المراجعة...</p>
              </div>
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
                        className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full transition-all duration-300"
                        style={{ width: `${Math.round(((currentCardIdx + 1) / flashcardsList.length) * 100)}%` }}
                      />
                    </div>

                    {/* Interactive 3D Flip Card */}
                    <div
                      onClick={() => setIsCardFlipped(!isCardFlipped)}
                      className="min-h-[260px] sm:min-h-[300px] p-6 sm:p-8 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-slate-950/90 shadow-2xl cursor-pointer hover:border-amber-500/40 transition-all flex flex-col justify-between relative group select-none"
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
                المقرر متصل بشبكة التوزيع السحابية Cloudflare R2 ومجهز للعمل في البيئات ذات الاتصال الضعيف.
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Course Study Party Modal */}
      {isStudyPartyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-7xl max-h-[96vh] overflow-y-auto rounded-[2.5rem] shadow-2xl border border-slate-800 bg-slate-900">
            <StudyParty
              initialSubject={studyPartySubject}
              initialTitle={`مذاكرة: ${courseData.title}`}
              onClose={() => setIsStudyPartyOpen(false)}
              isModal={true}
            />
          </div>
        </div>
      )}
    </div>
  );
};
