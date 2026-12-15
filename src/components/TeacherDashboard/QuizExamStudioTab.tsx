import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Sparkles,
  Copy,
  Check,
  X,
  Eye,
  FileCheck,
  CheckCircle,
  XCircle,
  Lightbulb,
  MessageSquare,
  Printer,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  GraduationCap,
  FolderTree,
  History,
  BarChart3,
  Search,
  Settings,
  MoreVertical,
  RefreshCw,
  CheckSquare,
  ListChecks,
  Building2,
  Filter,
  Layers,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { TeacherQuiz, TeacherQuizQuestion, TeacherProfile, teacherService } from '../../services/teacherService';
import { CourseData } from '../CourseCard';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import {
  fetchCourseStructure,
  fetchLessonData,
  CourseStructureData,
  UnitStructureSummary,
  LessonStructureSummary,
} from '../../services/courseApi';
import { questionBankService } from '../../services/questionBankService';
import { PrintableQuizPaper } from './PrintableQuizPaper';
import { QuizAnalyticsPanel } from './QuizAnalyticsPanel';
import { CourseRangeSelector, CourseRangeSelection, SelectedLessonDetail } from './CourseRangeSelector';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';
import { CurriculumCoursePicker } from './CurriculumCoursePicker';
import { TeacherItemActionSheet } from './TeacherItemActionSheet';
import { supabase } from '../../lib/supabase';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';
import { isMobileApp } from '../../lib/mobileBridge';
import { copyTextToClipboard } from '../../lib/clipboard';
import { printMoeDocument } from '../../lib/printHelper';
import { cleanLessonCode } from '../../lib/utils';
import { useModalBackHandler } from '../../lib/modalBackStack';

interface QuizExamStudioTabProps {
  teacherId: string;
  quizzes: TeacherQuiz[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
  profile?: TeacherProfile | null;
  initialCourseSlug?: string;
  onCloseCreate?: () => void;
}

type ExamTypeKey = 'monthly' | 'midterm' | 'term_final' | 'year_final' | 'diagnostic';

const EXAM_TYPE_OPTIONS: Array<{ id: ExamTypeKey; label: string }> = [
  { id: 'monthly', label: 'اختبار شهري' },
  { id: 'midterm', label: 'اختبار نصفي' },
  { id: 'term_final', label: 'نهائي فصل دراسي' },
  { id: 'year_final', label: 'نهائي عام دراسي' },
  { id: 'diagnostic', label: 'اختبار قصير / تشخيصي' },
];

export function getExamTypeLabel(examType?: string): string {
  const found = EXAM_TYPE_OPTIONS.find((item) => item.id === examType);
  return found ? found.label : 'اختبار شهري';
}

type BankSource = 'official' | 'book' | 'teacher';

interface BankQuestionCandidate extends TeacherQuizQuestion {
  _bankKey: string;
  _source: BankSource;
}

export const QuizExamStudioTab: React.FC<QuizExamStudioTabProps> = ({
  teacherId,
  quizzes,
  onRefresh,
  isCreateOpenInitial = false,
  profile,
  initialCourseSlug,
  onCloseCreate,
}) => {
  const [searchParams] = useSearchParams();
  const courseSlugParam = searchParams.get('courseSlug') || '';
  const lessonCodeParam = searchParams.get('lessonCode') || '';

  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);

  useEffect(() => {
    if (isCreateOpenInitial) {
      setIsCreating(true);
    }
  }, [isCreateOpenInitial]);

  type WizardStep = 1 | 2 | 3;
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [showRangeSelectorView, setShowRangeSelectorView] = useState(false);

  const [copiedQuizId, setCopiedQuizId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Mobile Details & Actions Sheet state
  const [activeQuizSheet, setActiveQuizSheet] = useState<TeacherQuiz | null>(null);

  // Curriculum Data
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(initialCourseSlug || courseSlugParam);

  useEffect(() => {
    if (initialCourseSlug) {
      setSelectedCourseSlug(initialCourseSlug);
    }
  }, [initialCourseSlug]);

  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(false);
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>('');
  const [selectedLessonCode, setSelectedLessonCode] = useState<string>(lessonCodeParam);

  // Course Range Selection State
  const [selectedUnitCodes, setSelectedUnitCodes] = useState<string[]>([]);
  const [selectedLessonCodes, setSelectedLessonCodes] = useState<string[]>(lessonCodeParam ? [lessonCodeParam] : []);
  const [scopeSummary, setScopeSummary] = useState<string>('');
  const [selectedLessonsDetails, setSelectedLessonsDetails] = useState<SelectedLessonDetail[]>([]);

  // Exam Metadata & Form State
  const defaultProfileSchool = (profile?.school_name || '').trim();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState<string>(profile?.specialization || 'الفيزياء');
  const [grade, setGrade] = useState('10');
  const [examType, setExamType] = useState<ExamTypeKey>('monthly');
  const [schoolName, setSchoolName] = useState<string>(defaultProfileSchool);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimit, setTimeLimit] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [isMinisterial, setIsMinisterial] = useState(true);
  const [showAdvancedQuiz, setShowAdvancedQuiz] = useState(false);

  useEffect(() => {
    if (profile?.specialization && !selectedCourseSlug) {
      setSubject(profile.specialization);
    }
  }, [profile?.specialization, selectedCourseSlug]);

  useEffect(() => {
    if (!schoolName && profile?.school_name) {
      setSchoolName(profile.school_name);
    }
  }, [profile?.school_name]);

  // Only include school_name in saved metadata when explicitly customized away from teacher profile default
  const customSchoolName =
    schoolName.trim() && schoolName.trim() !== defaultProfileSchool ? schoolName.trim() : undefined;
  const resolvedSchoolName = schoolName.trim() || defaultProfileSchool || undefined;

  // Step 2: Per-Lesson Tabbed Bank + Nested Filters + Selected Questions Accordion
  const [bankQuestions, setBankQuestions] = useState<BankQuestionCandidate[]>([]);
  const [loadingBank, setLoadingBank] = useState(false);
  const [activeBankLessonTab, setActiveBankLessonTab] = useState<string>('all');
  const [bankTypeFilter, setBankTypeFilter] = useState<'all' | 'multiple_choice' | 'true_false'>('all');
  const [bankDiffFilter, setBankDiffFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [bankSourceFilter, setBankSourceFilter] = useState<'all' | BankSource>('all');
  const [bankSearchQuery, setBankSearchQuery] = useState('');
  const [showFilterBar, setShowFilterBar] = useState(true);
  const [activeFilterModal, setActiveFilterModal] = useState<'lesson' | 'type' | 'difficulty' | 'source' | null>(null);
  const [selectedBankKeys, setSelectedBankKeys] = useState<string[]>([]);
  const [expandedQuestionIdx, setExpandedQuestionIdx] = useState<number | null>(0);
  const [showQuestionDetailsIdx, setShowQuestionDetailsIdx] = useState<Record<number, boolean>>({});

  // Test Preview State (In-Memory Simulation)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewQuiz, setPreviewQuiz] = useState<TeacherQuiz | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<TeacherQuizQuestion[]>([]);
  const [previewMode, setPreviewMode] = useState<'practice' | 'exam'>('practice');
  const [previewCurrentIdx, setPreviewCurrentIdx] = useState(0);
  const [previewAnswers, setPreviewAnswers] = useState<Record<number, string>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [selectedQuizForPrint, setSelectedQuizForPrint] = useState<{
    quiz: TeacherQuiz;
    questions: TeacherQuizQuestion[];
  } | null>(null);
  const [analyticsQuiz, setAnalyticsQuiz] = useState<TeacherQuiz | null>(null);

  // Status Banner
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const showBanner = (type: 'success' | 'error' | 'info', message: string, durationMs = 4500) => {
    setStatusBanner({ type, message });
    if (durationMs > 0) {
      setTimeout(() => {
        setStatusBanner((prev) => (prev?.message === message ? null : prev));
      }, durationMs);
    }
  };

  // Draft Auto-Save & Recovery
  const [hasDraftToRestore, setHasDraftToRestore] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);

  // Preview countdown timer
  const [previewExamTimeLeft, setPreviewExamTimeLeft] = useState<number>(20 * 60);

  // Saved Quizzes List Filters
  const [quizListSearch, setQuizListSearch] = useState('');
  const [quizCourseFilter, setQuizCourseFilter] = useState('all');
  const [quizTypeFilter, setQuizTypeFilter] = useState<'all' | 'ministerial' | 'unit_lesson'>('all');

  const formatExamTimer = (totalSeconds: number) => {
    const mins = Math.floor(Math.max(0, totalSeconds) / 60);
    const secs = Math.max(0, totalSeconds) % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const [questions, setQuestions] = useState<TeacherQuizQuestion[]>([
    {
      question_text: 'أي من الكميات الفيزيائية التالية تعتبر كمية متجهة؟',
      question_type: 'multiple_choice',
      difficulty: 'medium',
      options: ['المسافة', 'السرعة المتجهة', 'الكتلة', 'الزمن'],
      correct_answer: 'السرعة المتجهة',
      explanation: 'السرعة المتجهة تتحدد بالمقدار والاتجاه معاً، بينما المسافة والكتلة والزمن كميات قياسية.',
      feedback: 'تذكر دائماً أن الكميات المتجهة تلزم لتحديدها قيمة اتجاهية محددة.',
      points: 2,
      is_template: true,
    },
    {
      question_text: 'وحدة قياس القوة في النظام الدولي للوحدات هي النيوتن.',
      question_type: 'true_false',
      difficulty: 'easy',
      options: ['صح', 'خطأ'],
      correct_answer: 'صح',
      explanation: 'النيوتن يعادل كجم.م/ث² وهو الوحدة الرسمية لقياس القوة في النظام الدولي SI.',
      feedback: 'إجابة ممتازة! النيوتن هو القوة التي تكسب كجم واحداً تسارعاً قدره 1 م/ث².',
      points: 1,
      is_template: true,
    },
  ]);

  // Helper: best default course matching teacher specialization
  const resolveDefaultCourseSlug = (availableCourses: CourseData[]) => {
    const explicit = initialCourseSlug || courseSlugParam;
    if (explicit) return explicit;
    if (profile?.specialization && availableCourses.length > 0) {
      const stage =
        profile.stage_tier ||
        (profile.grades_taught?.length ? detectStageFromGrades(profile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        availableCourses,
        profile.specialization,
        stage
      );
      if (assigned.length > 0 && (assigned[0].subject_code || assigned[0].filename)) {
        return assigned[0].subject_code || assigned[0].filename || '';
      }
    }
    return availableCourses[0]?.subject_code || availableCourses[0]?.filename || '';
  };

  // Load courses cache
  useEffect(() => {
    async function initCourses() {
      try {
        const cached = getCsvCacheSync();
        if (cached && cached.length > 0) {
          setCourses(cached);
          if (!selectedCourseSlug) {
            const def = resolveDefaultCourseSlug(cached);
            if (def) setSelectedCourseSlug(def);
          }
          return;
        }
        const data = await loadCsvCache();
        if (data && data.length > 0) {
          setCourses(data);
          if (!selectedCourseSlug) {
            const def = resolveDefaultCourseSlug(data);
            if (def) setSelectedCourseSlug(def);
          }
        }
      } catch (e) {
        console.warn('Courses cache load error in Quiz Studio:', e);
      }
    }
    initCourses();
  }, [profile]);

  useEffect(() => {
    const explicitSlug = initialCourseSlug || courseSlugParam;
    if (!explicitSlug && profile?.specialization && courses.length > 0) {
      const stage =
        profile.stage_tier ||
        (profile.grades_taught?.length ? detectStageFromGrades(profile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(courses, profile.specialization, stage);
      if (assigned.length > 0) {
        const isCurrentInAssigned = assigned.some(
          (c) => (c.subject_code || c.filename || '').toLowerCase() === selectedCourseSlug.toLowerCase()
        );
        if (!selectedCourseSlug || !isCurrentInAssigned) {
          const firstAssigned = assigned[0].subject_code || assigned[0].filename;
          if (firstAssigned) setSelectedCourseSlug(firstAssigned);
        }
      }
    }
  }, [profile, courses, initialCourseSlug, courseSlugParam]);

  // Draft recovery check on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lms_teacher_quiz_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.title || (parsed.questions && parsed.questions.length > 0))) {
          setHasDraftToRestore(true);
          if (parsed.timestamp) setDraftSavedAt(parsed.timestamp);
        }
      }
    } catch {}
  }, []);

  // Draft auto-save while editing in wizard
  useEffect(() => {
    if (!isCreating) return;
    if (title.trim() || questions.length > 0) {
      try {
        const draftData = {
          title,
          description,
          subject,
          grade,
          examType,
          schoolName,
          difficulty,
          passingScore,
          timeLimit,
          isMinisterial,
          isPublic,
          selectedCourseSlug,
          selectedUnitCodes,
          selectedLessonCodes,
          scopeSummary,
          selectedLessonsDetails,
          questions,
          timestamp: Date.now(),
        };
        localStorage.setItem('lms_teacher_quiz_draft', JSON.stringify(draftData));
        setDraftSavedAt(Date.now());
      } catch {}
    }
  }, [
    isCreating,
    title,
    description,
    subject,
    grade,
    examType,
    schoolName,
    difficulty,
    passingScore,
    timeLimit,
    isMinisterial,
    isPublic,
    selectedCourseSlug,
    selectedUnitCodes,
    selectedLessonCodes,
    scopeSummary,
    selectedLessonsDetails,
    questions,
  ]);

  // Countdown timer for exam simulation
  useEffect(() => {
    let timer: any = null;
    const isExamActive =
      ((isCreating && wizardStep === 3) || isPreviewOpen) &&
      previewMode === 'exam' &&
      !previewSubmitted &&
      previewQuiz;

    if (isExamActive) {
      timer = setInterval(() => {
        setPreviewExamTimeLeft((prev) => {
          if (prev <= 1) {
            setPreviewSubmitted(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isCreating, wizardStep, isPreviewOpen, previewMode, previewSubmitted, previewQuiz]);

  const handleSafelyCloseCreate = () => {
    if (showRangeSelectorView) {
      setShowRangeSelectorView(false);
      return;
    }
    if (questions.some((q) => !q.is_template) || title.trim() !== '') {
      const confirmLeave = window.confirm(
        'لديك مسودة اختبار قيد الإعداد. هل أنت متأكد من الخروج؟ (مسودتك محفوظة تلقائياً للرجوع إليها لاحقاً)'
      );
      if (!confirmLeave) return;
    }
    setIsCreating(false);
    setWizardStep(1);
    onCloseCreate?.();
  };

  useModalBackHandler(isCreating, handleSafelyCloseCreate, 'quiz-studio-create');
  useModalBackHandler(Boolean(isPreviewOpen && previewQuiz), () => setIsPreviewOpen(false), 'quiz-studio-preview');
  useModalBackHandler(Boolean(activeFilterModal), () => setActiveFilterModal(null), 'quiz-studio-filter');
  useModalBackHandler(Boolean(analyticsQuiz), () => setAnalyticsQuiz(null), 'quiz-studio-analytics');

  useEffect(() => {
    if (!isCreating && !isPreviewOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPreviewOpen) {
          setIsPreviewOpen(false);
        } else if (isCreating) {
          handleSafelyCloseCreate();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreating, isPreviewOpen, showRangeSelectorView, questions, title]);

  const handleRestoreDraft = () => {
    try {
      const saved = localStorage.getItem('lms_teacher_quiz_draft');
      if (saved) {
        const d = JSON.parse(saved);
        if (d.title !== undefined) setTitle(d.title);
        if (d.description !== undefined) setDescription(d.description);
        if (d.subject) setSubject(d.subject);
        if (d.grade) setGrade(d.grade);
        if (d.examType) setExamType(d.examType);
        if (d.schoolName !== undefined) setSchoolName(d.schoolName);
        if (d.difficulty) setDifficulty(d.difficulty);
        if (d.passingScore !== undefined) setPassingScore(d.passingScore);
        if (d.timeLimit !== undefined) setTimeLimit(d.timeLimit);
        if (d.isMinisterial !== undefined) setIsMinisterial(d.isMinisterial);
        if (d.isPublic !== undefined) setIsPublic(d.isPublic);
        if (d.selectedCourseSlug) setSelectedCourseSlug(d.selectedCourseSlug);
        if (d.selectedUnitCodes) setSelectedUnitCodes(d.selectedUnitCodes);
        if (d.selectedLessonCodes) setSelectedLessonCodes(d.selectedLessonCodes);
        if (d.scopeSummary) setScopeSummary(d.scopeSummary);
        if (d.selectedLessonsDetails) setSelectedLessonsDetails(d.selectedLessonsDetails);
        if (d.questions && Array.isArray(d.questions) && d.questions.length > 0) {
          setQuestions(d.questions);
        }
        setHasDraftToRestore(false);
        setIsCreating(true);
        setWizardStep(1);
        showBanner('success', 'تمت استعادة مسودة الاختبار بنجاح!');
      }
    } catch {
      showBanner('error', 'تعذر استعادة المسودة.');
    }
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem('lms_teacher_quiz_draft');
      setHasDraftToRestore(false);
      showBanner('info', 'تم إلغاء وحذف المسودة المحفوظة.');
    } catch {}
  };

  // Offline Pending Quiz Queue Sync
  useEffect(() => {
    const flushPendingQuizzes = async () => {
      try {
        const rawQueue = localStorage.getItem('lms_pending_quiz_queue');
        if (!rawQueue) return;
        const queue: any[] = JSON.parse(rawQueue);
        if (!Array.isArray(queue) || queue.length === 0) return;

        const remainingQueue: any[] = [];
        for (const item of queue) {
          try {
            await teacherService.createQuiz(item.teacherId, item.payload);
          } catch {
            remainingQueue.push(item);
          }
        }

        if (remainingQueue.length === 0) {
          localStorage.removeItem('lms_pending_quiz_queue');
          showBanner('success', 'تمت مزامنة الاختبارات المحفوظة دون اتصال بنجاح 🌐');
          onRefresh();
        } else {
          localStorage.setItem('lms_pending_quiz_queue', JSON.stringify(remainingQueue));
        }
      } catch (err) {
        console.warn('Pending quiz flush error:', err);
      }
    };

    window.addEventListener('online', flushPendingQuizzes);
    return () => window.removeEventListener('online', flushPendingQuizzes);
  }, [teacherId, onRefresh]);

  useEffect(() => {
    if (courseSlugParam) setSelectedCourseSlug(courseSlugParam);
    if (lessonCodeParam) setSelectedLessonCode(lessonCodeParam);
  }, [courseSlugParam, lessonCodeParam]);

  // Load Course Structure when selectedCourseSlug changes
  useEffect(() => {
    if (!selectedCourseSlug) return;
    let isMounted = true;
    async function loadStructure() {
      setLoadingStructure(true);
      try {
        const structure = await fetchCourseStructure(selectedCourseSlug);
        if (isMounted) {
          setCourseStructure(structure);
          const matchedCourse = courses.find(
            (c) =>
              c.subject_code?.toLowerCase() === selectedCourseSlug.toLowerCase() ||
              c.filename?.toLowerCase() === selectedCourseSlug.toLowerCase()
          );
          if (matchedCourse) {
            if (matchedCourse.subject) setSubject(matchedCourse.subject);
            if (matchedCourse.grade) setGrade(String(matchedCourse.grade));
          } else if (structure.subject) {
            setSubject(structure.subject);
          }

          if (lessonCodeParam && structure.units) {
            for (const u of structure.units) {
              const hasLesson = u.lessons?.some((l) => l.lesson_code === lessonCodeParam || l.id === lessonCodeParam);
              if (hasLesson) {
                setSelectedUnitCode(u.unit_code);
                setSelectedLessonCode(lessonCodeParam);
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('Could not load course structure in Quiz Studio:', err);
      } finally {
        if (isMounted) setLoadingStructure(false);
      }
    }
    loadStructure();
    return () => {
      isMounted = false;
    };
  }, [selectedCourseSlug, courses]);

  const availableUnits: UnitStructureSummary[] = useMemo(() => courseStructure?.units || [], [courseStructure]);

  const availableLessons: LessonStructureSummary[] = useMemo(() => {
    if (!selectedUnitCode) return availableUnits.flatMap((u) => u.lessons || []);
    const targetUnit = availableUnits.find((u) => u.unit_code === selectedUnitCode);
    return targetUnit?.lessons || [];
  }, [availableUnits, selectedUnitCode]);

  const selectedCourse = useMemo(() => {
    return courses.find(
      (c) =>
        c.subject_code?.toLowerCase() === selectedCourseSlug.toLowerCase() ||
        c.filename?.toLowerCase() === selectedCourseSlug.toLowerCase()
    );
  }, [courses, selectedCourseSlug]);

  const selectedUnit = useMemo(
    () => availableUnits.find((u) => u.unit_code === selectedUnitCode),
    [availableUnits, selectedUnitCode]
  );

  const selectedLesson = useMemo(
    () => availableLessons.find((l) => l.lesson_code === selectedLessonCode || l.id === selectedLessonCode),
    [availableLessons, selectedLessonCode]
  );

  const allCourseLessons: LessonStructureSummary[] = useMemo(
    () => availableUnits.flatMap((u) => u.lessons || []),
    [availableUnits]
  );

  const unitDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: '', label: '(اختياري) جميع وحدات المقرر / اختبار شامل', badge: 'شامل', badgeColor: 'slate' as const },
      ...availableUnits.map((u, idx) => ({
        value: u.unit_code,
        label: u.unit_name,
        badge: `${u.lessons?.length || 0} دروس`,
        badgeColor: 'blue' as const,
        description: `الوحدة ${idx + 1}`,
      })),
    ],
    [availableUnits]
  );

  const lessonDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: '', label: '(اختياري) اختبار شامل للوحدة', badge: 'شامل', badgeColor: 'slate' as const },
      ...availableLessons.map((l) => {
        const parentU = availableUnits.find((u) => (u.lessons || []).some((les) => les.lesson_code === l.lesson_code));
        return {
          value: l.lesson_code,
          label: l.lesson_name,
          badge: l.start_page ? `ص ${l.start_page}` : undefined,
          badgeColor: 'emerald' as const,
          description: parentU?.unit_name || undefined,
        };
      }),
    ],
    [availableLessons, availableUnits]
  );

  const allLessonsDropdownOptions: DropdownOption[] = useMemo(
    () =>
      availableUnits.flatMap((u) =>
        (u.lessons || []).map((l) => ({
          value: l.lesson_code,
          label: l.lesson_name,
          badge: u.unit_name || undefined,
          badgeColor: 'purple' as const,
          description: l.start_page ? `الصفحة: ${l.start_page}` : undefined,
          group: u.unit_name,
        }))
      ),
    [availableUnits]
  );

  const gradeDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: '12', label: 'الصف الثاني عشر (الثالث ثانوي)', badge: 'ثانوي', badgeColor: 'rose' as const },
      { value: '11', label: 'الصف الحادي عشر (الثاني ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
      { value: '10', label: 'الصف العاشر (الأول ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
      { value: '9', label: 'الصف التاسع الأساسي', badge: 'أساسي', badgeColor: 'amber' as const },
      { value: '8', label: 'الصف الثامن', badge: 'أساسي', badgeColor: 'emerald' as const },
      { value: '7', label: 'الصف السابع', badge: 'أساسي', badgeColor: 'blue' as const },
      { value: '6', label: 'الصف السادس', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '5', label: 'الصف الخامس', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '4', label: 'الصف الرابع', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '3', label: 'الصف الثالث', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '2', label: 'الصف الثاني', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '1', label: 'الصف الأول', badge: 'ابتدائي', badgeColor: 'blue' as const },
    ],
    []
  );

  // Saved Quizzes List Filters
  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      if (quizListSearch.trim()) {
        const query = quizListSearch.trim().toLowerCase();
        const matchesTitle = q.title?.toLowerCase().includes(query);
        const matchesDesc = q.description?.toLowerCase().includes(query);
        const matchesSubject = q.subject?.toLowerCase().includes(query);
        const matchesUnit = q.unit_name?.toLowerCase().includes(query) || q.unit_code?.toLowerCase().includes(query);
        const matchesLesson = q.lesson_name?.toLowerCase().includes(query) || q.lesson_code?.toLowerCase().includes(query);
        const matchesScope = q.scope_summary?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesSubject && !matchesUnit && !matchesLesson && !matchesScope) {
          return false;
        }
      }
      if (quizCourseFilter !== 'all') {
        const matchesCourse =
          q.course_slug === quizCourseFilter || q.course_name?.toLowerCase().includes(quizCourseFilter.toLowerCase());
        if (!matchesCourse) return false;
      }
      if (quizTypeFilter === 'ministerial') {
        if (!q.is_ministerial_style) return false;
      } else if (quizTypeFilter === 'unit_lesson') {
        if (!q.lesson_code && !q.unit_code && !q.scope_summary) return false;
      }
      return true;
    });
  }, [quizzes, quizListSearch, quizCourseFilter, quizTypeFilter]);

  const distinctQuizCourses = useMemo(() => {
    const map = new Map<string, string>();
    quizzes.forEach((q) => {
      if (q.course_slug) map.set(q.course_slug, q.course_name || q.course_slug);
    });
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [quizzes]);

  // Normalized list of chosen lessons for Step 2 per-lesson tabs
  const selectedLessonTabs = useMemo(() => {
    if (selectedLessonsDetails.length > 0) return selectedLessonsDetails;
    if (selectedLessonCodes.length > 0) {
      return selectedLessonCodes.map((lCode) => {
        const cleaned = cleanLessonCode(lCode);
        const matchedU = availableUnits.find((u) =>
          (u.lessons || []).some((l) => l.lesson_code === lCode || cleanLessonCode(l.lesson_code) === cleaned)
        );
        const matchedL =
          (matchedU?.lessons || []).find((l) => l.lesson_code === lCode) ||
          (matchedU?.lessons || []).find((l) => cleanLessonCode(l.lesson_code) === cleaned);
        return {
          lesson_code: lCode,
          lesson_name: matchedL?.lesson_name || lCode,
          unit_code: matchedU?.unit_code || '',
          unit_name: matchedU?.unit_name || '',
        };
      });
    }
    return [];
  }, [selectedLessonsDetails, selectedLessonCodes, availableUnits]);

  const findMatchingLessonTab = useCallback(
    (tabs: SelectedLessonDetail[], rawCode?: string | null) => {
      if (!rawCode) return undefined;
      const exact = tabs.find((t) => t.lesson_code === rawCode);
      if (exact) return exact;
      const cleaned = cleanLessonCode(rawCode);
      return tabs.find((t) => cleanLessonCode(t.lesson_code) === cleaned);
    },
    []
  );

  // Load questions per selected lesson into Smart Bank (Course JSON + questionBankService + Teacher quizzes)
  const loadSmartBankQuestions = useCallback(async () => {
    setLoadingBank(true);
    try {
      const candidates: BankQuestionCandidate[] = [];
      const seenTexts = new Set<string>();

      const pushCandidate = (
        rawQ: any,
        source: BankSource,
        lessonCode?: string,
        lessonName?: string,
        unitCode?: string,
        unitName?: string
      ) => {
        const qText = String(rawQ.question_text || rawQ.question || rawQ.text || '').trim();
        if (!qText || seenTexts.has(qText.toLowerCase())) return;
        seenTexts.add(qText.toLowerCase());

        let qOpts: string[] = [];
        if (Array.isArray(rawQ.options)) qOpts = [...rawQ.options];
        else if (typeof rawQ.options === 'string') {
          try {
            qOpts = JSON.parse(rawQ.options);
          } catch {
            qOpts = [];
          }
        }

        const rawType = rawQ.question_type || rawQ.type;
        const normalizedRawType = rawType === 'mcq' ? 'multiple_choice' : rawType;
        const isTF =
          normalizedRawType === 'true_false' ||
          (qOpts.length === 2 && (qOpts.includes('صح') || qOpts.includes('صحيح') || qOpts.includes('خطأ')));

        let finalOpts: string[];
        if (isTF) {
          finalOpts = ['صح', 'خطأ'];
        } else {
          finalOpts = [...qOpts];
          while (finalOpts.length < 4) finalOpts.push('');
        }

        const rawCorrect =
          rawQ.correct_answer !== undefined
            ? typeof rawQ.correct_answer === 'number' && finalOpts[rawQ.correct_answer]
              ? finalOpts[rawQ.correct_answer]
              : String(rawQ.correct_answer)
            : rawQ.answer
            ? String(rawQ.answer)
            : '';

        const diff: 'easy' | 'medium' | 'hard' =
          rawQ.difficulty === 'easy' || rawQ.difficulty === 'hard' ? rawQ.difficulty : 'medium';

        candidates.push({
          _bankKey: `${source}:${lessonCode || 'general'}:${candidates.length}`,
          _source: source,
          question_text: qText,
          question_type: isTF ? 'true_false' : 'multiple_choice',
          options: finalOpts,
          correct_answer: rawCorrect,
          explanation: rawQ.explanation || '',
          feedback: rawQ.feedback || (lessonName ? `من درس: ${lessonName}` : ''),
          difficulty: diff,
          points: rawQ.points || (diff === 'hard' ? 3 : isTF ? 1 : 2),
          is_template: false,
          unit_code: unitCode || rawQ.unit_code,
          unit_name: unitName || rawQ.unit_name,
          lesson_code: lessonCode || rawQ.lesson_code,
          lesson_name: lessonName || rawQ.lesson_name,
        });
      };

      const targetLessons = selectedLessonTabs.length > 0 ? selectedLessonTabs : [];

      // 1. Curriculum Lesson Data (Book / Course)
      if (targetLessons.length > 0) {
        const lessonResults = await Promise.allSettled(
          targetLessons.map((les) =>
            fetchLessonData(les.lesson_code, {
              course_slug: selectedCourseSlug,
              subject_code: selectedCourseSlug,
            })
          )
        );
        lessonResults.forEach((res, idx) => {
          if (res.status !== 'fulfilled') return;
          const les = targetLessons[idx];
          const ld = res.value;
          const qs = [...(ld.questions || []), ...((ld.test as any)?.questions || [])];
          for (const rawQ of qs) {
            pushCandidate(
              rawQ,
              rawQ.variant === 'official' ? 'official' : 'book',
              les.lesson_code,
              les.lesson_name || ld.lesson_name || les.lesson_code,
              les.unit_code,
              les.unit_name
            );
          }
        });
      }

      // 2. Question Bank Service (Official / Teacher / AI bank)
      try {
        const bankRes = await questionBankService.list({
          subjectCode: selectedCourseSlug || undefined,
          grade: Number(grade) || undefined,
          limit: 80,
        });
        for (const item of bankRes.items || []) {
          const itemLesson = item.lesson_code || targetLessons[0]?.lesson_code;
          const matchedTab = findMatchingLessonTab(targetLessons, itemLesson);
          if (targetLessons.length > 0 && item.lesson_code && !matchedTab) continue;
          const mappedSrc: BankSource =
            item.source === 'book' ? 'book' : item.source === 'teacher' ? 'teacher' : 'official';
          pushCandidate(
            item,
            mappedSrc,
            matchedTab?.lesson_code || item.lesson_code,
            item.lesson_name || matchedTab?.lesson_name,
            item.unit_code || matchedTab?.unit_code,
            item.unit_name || matchedTab?.unit_name
          );
        }
      } catch (qbErr) {
        console.warn('questionBankService list fallback:', qbErr);
      }

      // 3. Teacher's existing saved quizzes matching selected lessons or course
      for (const qz of quizzes) {
        if (selectedCourseSlug && qz.course_slug && qz.course_slug !== selectedCourseSlug) continue;
        for (const qq of qz.questions || []) {
          const targetLesson = qq.lesson_code || qz.lesson_code;
          const matchedTab = findMatchingLessonTab(targetLessons, targetLesson);
          if (targetLessons.length > 0 && targetLesson && !matchedTab) continue;
          pushCandidate(
            qq,
            qz.teacher_id === teacherId ? 'teacher' : 'official',
            matchedTab?.lesson_code || targetLesson || targetLessons[0]?.lesson_code,
            qq.lesson_name || qz.lesson_name || matchedTab?.lesson_name,
            qq.unit_code || qz.unit_code || matchedTab?.unit_code,
            qq.unit_name || qz.unit_name || matchedTab?.unit_name
          );
        }
      }

      // 4. Ministerial DB fallback when sparse
      if (candidates.length < 3 && selectedCourseSlug) {
        try {
          const { data: dbQuizzes } = await supabase
            .from('quizzes')
            .select('quiz_id, quiz_title, course_slug, unit_code, lesson_code, is_ministerial_style, quiz_questions(*)')
            .or(`course_slug.eq.${selectedCourseSlug},is_ministerial_style.eq.true`)
            .limit(8);
          for (const qz of dbQuizzes || []) {
            for (const qq of (qz.quiz_questions as any[]) || []) {
              const lc = qq.lesson_code || qz.lesson_code;
              const matchedTab = findMatchingLessonTab(targetLessons, lc);
              if (targetLessons.length > 0 && lc && !matchedTab) continue;
              pushCandidate(
                { ...qq, quiz_title: qz.quiz_title },
                'official',
                matchedTab?.lesson_code || lc || targetLessons[0]?.lesson_code,
                matchedTab?.lesson_name,
                qq.unit_code || qz.unit_code || matchedTab?.unit_code,
                matchedTab?.unit_name
              );
            }
          }
        } catch {}
      }

      setBankQuestions(candidates);
      if (targetLessons.length > 0 && activeBankLessonTab !== 'all') {
        const stillExists = !!findMatchingLessonTab(targetLessons, activeBankLessonTab);
        if (!stillExists) setActiveBankLessonTab('all');
      }
    } finally {
      setLoadingBank(false);
    }
  }, [selectedLessonTabs, selectedCourseSlug, grade, quizzes, teacherId, activeBankLessonTab, findMatchingLessonTab]);

  // Trigger smart bank load when entering Step 2 or changing range
  useEffect(() => {
    if (isCreating && wizardStep === 2) {
      loadSmartBankQuestions();
    }
  }, [isCreating, wizardStep, selectedLessonCodes.join(','), selectedCourseSlug]);

  useEffect(() => {
    if (!activeFilterModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveFilterModal(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeFilterModal]);

  const matchesBankFilters = useCallback(
    (item: BankQuestionCandidate, exclude?: 'lesson' | 'type' | 'difficulty' | 'source') => {
      if (
        exclude !== 'lesson' &&
        activeBankLessonTab !== 'all' &&
        item.lesson_code !== activeBankLessonTab &&
        cleanLessonCode(item.lesson_code) !== cleanLessonCode(activeBankLessonTab)
      ) {
        return false;
      }
      if (exclude !== 'type' && bankTypeFilter !== 'all' && item.question_type !== bankTypeFilter) return false;
      if (exclude !== 'difficulty' && bankDiffFilter !== 'all' && (item.difficulty || 'medium') !== bankDiffFilter) {
        return false;
      }
      if (exclude !== 'source' && bankSourceFilter !== 'all' && item._source !== bankSourceFilter) return false;
      if (bankSearchQuery.trim()) {
        const q = bankSearchQuery.trim().toLowerCase();
        if (
          !item.question_text.toLowerCase().includes(q) &&
          !(item.lesson_name || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    },
    [activeBankLessonTab, bankTypeFilter, bankDiffFilter, bankSourceFilter, bankSearchQuery]
  );

  // Nested filtered bank items inside active Lesson Tab
  const filteredBankItems = useMemo(() => {
    return bankQuestions.filter((item) => matchesBankFilters(item));
  }, [bankQuestions, matchesBankFilters]);

  const activeBankFilterCount =
    (activeBankLessonTab !== 'all' ? 1 : 0) +
    (bankTypeFilter !== 'all' ? 1 : 0) +
    (bankDiffFilter !== 'all' ? 1 : 0) +
    (bankSourceFilter !== 'all' ? 1 : 0) +
    (bankSearchQuery.trim() ? 1 : 0);

  const handleResetBankFilters = () => {
    setActiveBankLessonTab('all');
    setBankTypeFilter('all');
    setBankDiffFilter('all');
    setBankSourceFilter('all');
    setBankSearchQuery('');
  };

  const activeLessonLabel = useMemo(() => {
    if (activeBankLessonTab === 'all') return 'الكل';
    const matched = findMatchingLessonTab(selectedLessonTabs, activeBankLessonTab);
    return matched?.lesson_name || activeBankLessonTab;
  }, [activeBankLessonTab, selectedLessonTabs, findMatchingLessonTab]);

  const activeTypeLabel =
    bankTypeFilter === 'multiple_choice'
      ? 'اختيار من متعدد'
      : bankTypeFilter === 'true_false'
      ? 'صح وخطأ'
      : 'الكل';

  const activeDifficultyLabel =
    bankDiffFilter === 'easy'
      ? 'سهل'
      : bankDiffFilter === 'medium'
      ? 'متوسط'
      : bankDiffFilter === 'hard'
      ? 'صعب'
      : 'الكل';

  const activeSourceLabel =
    bankSourceFilter === 'official'
      ? 'وزاري'
      : bankSourceFilter === 'book'
      ? 'الكتاب'
      : bankSourceFilter === 'teacher'
      ? 'أسئلتي'
      : 'الكل';

  const filterModalData = useMemo(() => {
    if (!activeFilterModal) return null;

    if (activeFilterModal === 'lesson') {
      const baseItems = bankQuestions.filter((item) => matchesBankFilters(item, 'lesson'));
      return {
        title: 'اختر الدرس',
        subtitle: 'اضغط على بطاقة الدرس لتصفية الأسئلة فوراً',
        cards: [
          {
            id: 'all',
            label: 'كل الدروس',
            count: baseItems.length,
            selected: activeBankLessonTab === 'all',
            icon: <Layers className="w-6 h-6" />,
            onSelect: () => setActiveBankLessonTab('all'),
          },
          ...selectedLessonTabs.map((les) => ({
            id: les.lesson_code,
            label: les.lesson_name,
            count: baseItems.filter(
              (item) =>
                item.lesson_code === les.lesson_code ||
                cleanLessonCode(item.lesson_code) === cleanLessonCode(les.lesson_code)
            ).length,
            selected:
              activeBankLessonTab === les.lesson_code ||
              (activeBankLessonTab !== 'all' &&
                cleanLessonCode(activeBankLessonTab) === cleanLessonCode(les.lesson_code)),
            icon: <BookOpen className="w-6 h-6" />,
            onSelect: () => setActiveBankLessonTab(les.lesson_code),
          })),
        ],
      };
    }

    if (activeFilterModal === 'type') {
      const baseItems = bankQuestions.filter((item) => matchesBankFilters(item, 'type'));
      return {
        title: 'اختر نوع السؤال',
        subtitle: 'اضغط على البطاقة لتحديد نوع الأسئلة المطلوبة',
        cards: [
          {
            id: 'all',
            label: 'كل الأنواع',
            count: baseItems.length,
            selected: bankTypeFilter === 'all',
            icon: <ListChecks className="w-6 h-6" />,
            onSelect: () => setBankTypeFilter('all'),
          },
          {
            id: 'multiple_choice',
            label: 'اختيار من متعدد',
            count: baseItems.filter((item) => item.question_type === 'multiple_choice').length,
            selected: bankTypeFilter === 'multiple_choice',
            icon: <CheckSquare className="w-6 h-6" />,
            onSelect: () => setBankTypeFilter('multiple_choice'),
          },
          {
            id: 'true_false',
            label: 'صح وخطأ',
            count: baseItems.filter((item) => item.question_type === 'true_false').length,
            selected: bankTypeFilter === 'true_false',
            icon: <CheckCircle2 className="w-6 h-6" />,
            onSelect: () => setBankTypeFilter('true_false'),
          },
        ],
      };
    }

    if (activeFilterModal === 'difficulty') {
      const baseItems = bankQuestions.filter((item) => matchesBankFilters(item, 'difficulty'));
      return {
        title: 'اختر مستوى الصعوبة',
        subtitle: 'اضغط على البطاقة لاختيار مستوى صعوبة الأسئلة',
        cards: [
          {
            id: 'all',
            label: 'كل المستويات',
            count: baseItems.length,
            selected: bankDiffFilter === 'all',
            icon: <Sparkles className="w-6 h-6" />,
            onSelect: () => setBankDiffFilter('all'),
          },
          {
            id: 'easy',
            label: 'سهل',
            count: baseItems.filter((item) => (item.difficulty || 'medium') === 'easy').length,
            selected: bankDiffFilter === 'easy',
            icon: <CheckCircle className="w-6 h-6" />,
            onSelect: () => setBankDiffFilter('easy'),
          },
          {
            id: 'medium',
            label: 'متوسط',
            count: baseItems.filter((item) => (item.difficulty || 'medium') === 'medium').length,
            selected: bankDiffFilter === 'medium',
            icon: <Clock className="w-6 h-6" />,
            onSelect: () => setBankDiffFilter('medium'),
          },
          {
            id: 'hard',
            label: 'صعب',
            count: baseItems.filter((item) => (item.difficulty || 'medium') === 'hard').length,
            selected: bankDiffFilter === 'hard',
            icon: <GraduationCap className="w-6 h-6" />,
            onSelect: () => setBankDiffFilter('hard'),
          },
        ],
      };
    }

    const baseItems = bankQuestions.filter((item) => matchesBankFilters(item, 'source'));
    return {
      title: 'اختر مصدر السؤال',
      subtitle: 'اضغط على البطاقة لاختيار مصدر الأسئلة',
      cards: [
        {
          id: 'all',
          label: 'كل المصادر',
          count: baseItems.length,
          selected: bankSourceFilter === 'all',
          icon: <Layers className="w-6 h-6" />,
          onSelect: () => setBankSourceFilter('all'),
        },
        {
          id: 'official',
          label: 'وزاري',
          count: baseItems.filter((item) => item._source === 'official').length,
          selected: bankSourceFilter === 'official',
          icon: <Building2 className="w-6 h-6" />,
          onSelect: () => setBankSourceFilter('official'),
        },
        {
          id: 'book',
          label: 'الكتاب',
          count: baseItems.filter((item) => item._source === 'book').length,
          selected: bankSourceFilter === 'book',
          icon: <BookOpen className="w-6 h-6" />,
          onSelect: () => setBankSourceFilter('book'),
        },
        {
          id: 'teacher',
          label: 'أسئلتي',
          count: baseItems.filter((item) => item._source === 'teacher').length,
          selected: bankSourceFilter === 'teacher',
          icon: <GraduationCap className="w-6 h-6" />,
          onSelect: () => setBankSourceFilter('teacher'),
        },
      ],
    };
  }, [
    activeFilterModal,
    bankQuestions,
    matchesBankFilters,
    activeBankLessonTab,
    selectedLessonTabs,
    bankTypeFilter,
    bankDiffFilter,
    bankSourceFilter,
  ]);

  const existingQuestionTextSet = useMemo(() => {
    return new Set(
      questions.filter((q) => !q.is_template && q.question_text.trim()).map((q) => q.question_text.trim())
    );
  }, [questions]);

  const handleToggleBankSelect = (key: string) => {
    setSelectedBankKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSelectAllFilteredBank = () => {
    const addableKeys = filteredBankItems
      .filter((item) => !existingQuestionTextSet.has(item.question_text.trim()))
      .map((item) => item._bankKey);
    const allSelected = addableKeys.length > 0 && addableKeys.every((k) => selectedBankKeys.includes(k));
    if (allSelected) {
      setSelectedBankKeys((prev) => prev.filter((k) => !addableKeys.includes(k)));
    } else {
      setSelectedBankKeys((prev) => Array.from(new Set([...prev, ...addableKeys])));
    }
  };

  const handleAddSelectedFromBank = () => {
    const picked = bankQuestions.filter(
      (item) =>
        selectedBankKeys.includes(item._bankKey) && !existingQuestionTextSet.has(item.question_text.trim())
    );
    if (picked.length === 0) {
      showBanner('info', 'اختر سؤالاً واحداً جديداً على الأقل لإضافته إلى الاختبار.');
      return;
    }
    const cleanToAdd: TeacherQuizQuestion[] = picked.map(({ _bankKey, _source, ...q }) => ({ ...q }));
    setQuestions((prev) => {
      const realExisting = prev.filter((q) => !q.is_template && q.question_text.trim());
      return [...realExisting, ...cleanToAdd];
    });
    setSelectedBankKeys([]);
    if (!title.trim()) handleAutoSuggestTitle();
    showBanner('success', `تمت إضافة ${cleanToAdd.length} سؤالاً إلى مسودة الاختبار ✓`);
  };

  const handleRangeApplied = (selection: CourseRangeSelection) => {
    setSelectedCourseSlug(selection.courseSlug);
    setSelectedUnitCodes(selection.selectedUnitCodes);
    setSelectedLessonCodes(selection.selectedLessonCodes);
    setScopeSummary(selection.scopeSummary);
    setSelectedLessonsDetails(selection.selectedLessonsDetails);
    setActiveBankLessonTab(selection.selectedLessonsDetails[0]?.lesson_code || 'all');

    if (selection.selectedLessonCodes.length === 1) setSelectedLessonCode(selection.selectedLessonCodes[0]);
    else setSelectedLessonCode('');

    if (selection.selectedUnitCodes.length === 1) setSelectedUnitCode(selection.selectedUnitCodes[0]);
    else setSelectedUnitCode('');

    if (!title.trim() && selection.scopeSummary) {
      setTitle(`${getExamTypeLabel(examType)}: ${selection.scopeSummary}`);
    }
  };

  const handleRemoveLessonFromRange = (lCode: string) => {
    const nextLessonCodes = selectedLessonCodes.filter((c) => c !== lCode);
    setSelectedLessonCodes(nextLessonCodes);
    setSelectedLessonsDetails((prev) => prev.filter((item) => item.lesson_code !== lCode));
    if (activeBankLessonTab === lCode) setActiveBankLessonTab('all');

    const nextUnitCodes: string[] = [];
    availableUnits.forEach((u) => {
      const uLessonCodes = (u.lessons || []).map((l) => l.lesson_code);
      if (uLessonCodes.length > 0 && uLessonCodes.every((c) => nextLessonCodes.includes(c))) {
        nextUnitCodes.push(u.unit_code);
      }
    });
    setSelectedUnitCodes(nextUnitCodes);
    setScopeSummary(nextLessonCodes.length === 0 ? '' : `${nextLessonCodes.length} دروس مختارة`);
  };

  const handleAutoSuggestTitle = () => {
    const typeLabel = getExamTypeLabel(examType);
    if (scopeSummary) {
      setTitle(`${typeLabel}: ${scopeSummary}`);
    } else if (selectedLesson) {
      setTitle(`${typeLabel} — ${selectedLesson.lesson_name}`);
    } else if (selectedUnit) {
      setTitle(`${typeLabel} — ${selectedUnit.unit_name}`);
    } else if (selectedCourse) {
      setTitle(`${typeLabel} في ${selectedCourse.title || subject}`);
    } else {
      setTitle(`${typeLabel} في مادة ${subject}`);
    }
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => {
      const activeLes = selectedLessonTabs.find((t) => t.lesson_code === activeBankLessonTab);
      const nextIdx = prev.length;
      setExpandedQuestionIdx(nextIdx);
      return [
        ...prev,
        {
          question_text: '',
          question_type: 'multiple_choice',
          difficulty: 'medium',
          options: ['', '', '', ''],
          correct_answer: '',
          explanation: '',
          feedback: '',
          points: 2,
          lesson_code: activeLes?.lesson_code || undefined,
          lesson_name: activeLes?.lesson_name || undefined,
          unit_code: activeLes?.unit_code || undefined,
          unit_name: activeLes?.unit_name || undefined,
        },
      ];
    });
  };

  const handleRemoveQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    if (expandedQuestionIdx === idx) setExpandedQuestionIdx(null);
  };

  const handleUpdateQuestion = (idx: number, field: keyof TeacherQuizQuestion, val: any) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, [field]: val } : q)));
  };

  const handleQuestionTypeChange = (idx: number, newType: 'multiple_choice' | 'true_false') => {
    setQuestions((prev) =>
      prev.map((question, i) => {
        if (i !== idx) return question;
        if (newType === 'true_false') {
          const nextCorrect =
            question.correct_answer === 'صح' || question.correct_answer === 'خطأ' ? question.correct_answer : 'صح';
          return {
            ...question,
            question_type: 'true_false',
            options: ['صح', 'خطأ'],
            correct_answer: nextCorrect,
            points: !question.points || question.points > 2 ? 1 : question.points,
          };
        }
        const hadTfOpts =
          !question.options ||
          question.options.length !== 4 ||
          (question.options[0] === 'صح' && question.options[1] === 'خطأ');
        return {
          ...question,
          question_type: 'multiple_choice',
          options: hadTfOpts ? ['', '', '', ''] : [...question.options],
          correct_answer:
            question.correct_answer === 'صح' || question.correct_answer === 'خطأ' ? '' : question.correct_answer,
          points: !question.points || question.points < 2 ? 2 : question.points,
        };
      })
    );
  };

  const handleQuestionDifficultyChange = (idx: number, diff: 'easy' | 'medium' | 'hard') => {
    const pts = diff === 'easy' ? 1 : diff === 'medium' ? 2 : 3;
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, difficulty: diff, points: pts } : q)));
  };

  // Immutable option change fix (creates fresh question object & fresh options array)
  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((question, index) => {
        if (index !== qIdx) return question;
        const nextOptions = [...(question.options || [])];
        const prevOptVal = nextOptions[optIdx];
        nextOptions[optIdx] = val;
        const nextCorrect =
          question.correct_answer === prevOptVal && prevOptVal !== '' ? val : question.correct_answer;
        return {
          ...question,
          options: nextOptions,
          correct_answer: nextCorrect,
        };
      })
    );
  };

  const buildDraftQuizObject = (): TeacherQuiz => {
    const targetType =
      selectedLessonCodes.length === 1 || selectedLessonCode
        ? 'lesson'
        : selectedUnitCodes.length === 1 || selectedUnitCode
        ? 'unit'
        : selectedCourseSlug
        ? 'course'
        : 'general';

    return {
      id: 'draft-preview',
      teacher_id: teacherId,
      title: title.trim() || `${getExamTypeLabel(examType)} — معاينة`,
      description: description.trim(),
      subject,
      grade,
      exam_type: examType,
      school_name: resolvedSchoolName,
      target_type: targetType,
      course_slug: selectedCourseSlug,
      course_name: selectedCourse?.title,
      unit_code: selectedUnitCode || (selectedUnitCodes.length === 1 ? selectedUnitCodes[0] : undefined),
      unit_name: selectedUnit?.unit_name,
      lesson_code: selectedLessonCode || (selectedLessonCodes.length === 1 ? selectedLessonCodes[0] : undefined),
      lesson_name: selectedLesson?.lesson_name,
      selected_unit_codes: selectedUnitCodes.length > 0 ? selectedUnitCodes : undefined,
      selected_lesson_codes: selectedLessonCodes.length > 0 ? selectedLessonCodes : undefined,
      scope_summary: scopeSummary || undefined,
      passing_score: passingScore,
      time_limit_minutes: timeLimit,
      difficulty,
      is_ministerial_style: isMinisterial,
      is_public: isPublic,
      questions,
    };
  };

  const handleGoToStep3Preview = () => {
    if (questions.length === 0) {
      showBanner('error', 'يرجى إضافة سؤال واحد على الأقل للمعاينة.');
      return;
    }
    const draft = buildDraftQuizObject();
    setPreviewQuiz(draft);
    setPreviewQuestions(questions);
    setPreviewCurrentIdx(0);
    setPreviewAnswers({});
    setPreviewSubmitted(false);
    setPreviewMode('practice');
    setPreviewExamTimeLeft((timeLimit || 20) * 60);
    setWizardStep(3);
  };

  const handleOpenSavedQuizPreview = (quiz: TeacherQuiz) => {
    setPreviewQuiz({ ...quiz, school_name: quiz.school_name || defaultProfileSchool || undefined });
    setPreviewQuestions(quiz.questions || []);
    setPreviewCurrentIdx(0);
    setPreviewAnswers({});
    setPreviewSubmitted(false);
    setPreviewMode('practice');
    setPreviewExamTimeLeft((quiz.time_limit_minutes || 20) * 60);
    setIsPreviewOpen(true);
  };

  const handlePrintQuiz = async (quiz: TeacherQuiz, qs?: TeacherQuizQuestion[]) => {
    const resolvedQuiz: TeacherQuiz = {
      ...quiz,
      school_name: quiz.school_name || resolvedSchoolName,
      exam_type: quiz.exam_type || examType,
    };
    const printQuestions = qs || resolvedQuiz.questions || [];
    setSelectedQuizForPrint({ quiz: resolvedQuiz, questions: printQuestions });
    try {
      const ok = await printMoeDocument({
        elementId: 'moe-printable-quiz-paper',
        title: resolvedQuiz.title || 'ورقة اختبار A4',
        bodyClass: 'printing-moe-quiz',
        onAfterPrint: () => setSelectedQuizForPrint(null),
      });
      if (!ok) {
        setSelectedQuizForPrint(null);
        showBanner('error', 'تعذر تحضير ورقة الاختبار للطباعة.');
      }
    } catch {
      setSelectedQuizForPrint(null);
      showBanner('error', 'حدث خطأ أثناء تحضير ورقة الاختبار للطباعة.');
    }
  };

  const handleSaveQuiz = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    const effectiveTitle = title.trim() || `${getExamTypeLabel(examType)} في مادة ${subject}`;
    if (!title.trim()) setTitle(effectiveTitle);

    if (questions.length === 0) {
      showBanner('error', 'يرجى إضافة سؤال واحد على الأقل.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        showBanner('error', `يرجى كتابة نص السؤال رقم ${i + 1}.`);
        setWizardStep(2);
        setExpandedQuestionIdx(i);
        return;
      }
      if (!q.correct_answer.trim()) {
        showBanner('error', `يرجى تحديد الإجابة الصحيحة للسؤال رقم ${i + 1}.`);
        setWizardStep(2);
        setExpandedQuestionIdx(i);
        return;
      }
      if (q.question_type === 'multiple_choice' && q.options.some((opt) => !opt.trim())) {
        showBanner('error', `يرجى إكمال الخيارات الأربعة للسؤال رقم ${i + 1}.`);
        setWizardStep(2);
        setExpandedQuestionIdx(i);
        return;
      }
    }

    const targetType =
      selectedLessonCodes.length === 1 || selectedLessonCode
        ? 'lesson'
        : selectedUnitCodes.length === 1 || selectedUnitCode
        ? 'unit'
        : selectedCourseSlug
        ? 'course'
        : 'general';

    const payload: Partial<TeacherQuiz> = {
      title: effectiveTitle,
      description: description.trim(),
      subject,
      grade,
      exam_type: examType,
      ...(customSchoolName ? { school_name: customSchoolName } : {}),
      target_type: targetType,
      target_id:
        selectedLessonCode ||
        (selectedLessonCodes.length === 1 ? selectedLessonCodes[0] : undefined) ||
        selectedUnitCode ||
        (selectedUnitCodes.length === 1 ? selectedUnitCodes[0] : undefined) ||
        selectedCourseSlug ||
        undefined,
      course_slug: selectedCourseSlug || undefined,
      course_name: selectedCourse?.title || undefined,
      unit_code: selectedUnitCode || (selectedUnitCodes.length === 1 ? selectedUnitCodes[0] : undefined),
      unit_name: selectedUnit?.unit_name || undefined,
      lesson_code: selectedLessonCode || (selectedLessonCodes.length === 1 ? selectedLessonCodes[0] : undefined),
      lesson_name: selectedLesson?.lesson_name || undefined,
      selected_unit_codes: selectedUnitCodes.length > 0 ? selectedUnitCodes : undefined,
      selected_lesson_codes: selectedLessonCodes.length > 0 ? selectedLessonCodes : undefined,
      scope_summary: scopeSummary || undefined,
      difficulty,
      passing_score: passingScore,
      time_limit_minutes: timeLimit,
      is_ministerial_style: isMinisterial,
      is_public: isPublic,
      questions,
    };

    setSaving(true);
    try {
      await teacherService.createQuiz(teacherId, payload);
      showBanner('success', 'تم حفظ ونشر الاختبار بنجاح!');
      setIsCreating(false);
      setWizardStep(1);
      onCloseCreate?.();
      try {
        localStorage.removeItem('lms_teacher_quiz_draft');
        setHasDraftToRestore(false);
      } catch {}
      onRefresh();
      setTitle('');
      setDescription('');
      setSelectedUnitCodes([]);
      setSelectedLessonCodes([]);
      setScopeSummary('');
      setSelectedLessonsDetails([]);
    } catch (err) {
      console.error('Save quiz error:', err);
      try {
        const rawQueue = localStorage.getItem('lms_pending_quiz_queue');
        const queue: any[] = rawQueue ? JSON.parse(rawQueue) : [];
        queue.push({ teacherId, payload, savedAt: Date.now() });
        localStorage.setItem('lms_pending_quiz_queue', JSON.stringify(queue));
        showBanner('info', 'تم حفظ الاختبار محلياً في طابور المزامنة، وسيتم رفعه فور عودة الاتصال 📶');
        setIsCreating(false);
        setWizardStep(1);
        onCloseCreate?.();
      } catch {
        showBanner('error', 'حدث خطأ أثناء الحفظ.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا الاختبار؟')) {
      await teacherService.deleteQuiz(teacherId, id);
      onRefresh();
    }
  };

  const getQuizShareUrl = (quizId: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    return `${origin}/quiz/${quizId}`;
  };

  const handleCopyLink = async (quiz: TeacherQuiz) => {
    const copied = await copyTextToClipboard(getQuizShareUrl(quiz.id));
    if (!copied) {
      showBanner('error', 'تعذر نسخ رابط الاختبار تلقائياً، يرجى نسخه يدوياً');
      return;
    }
    setCopiedQuizId(quiz.id);
    showBanner('success', 'تم نسخ رابط الاختبار ✅ يمكنك إرساله لطلابك الآن');
    setTimeout(() => {
      setCopiedQuizId((prev) => (prev === quiz.id ? null : prev));
    }, 2500);
  };

  const handleWhatsAppShare = (quiz: TeacherQuiz) => {
    const url = getQuizShareUrl(quiz.id);
    const message = `✨ اختبار تفاعلي مؤتمت في مادة ${quiz.subject} (الصف ${quiz.grade}):\n"${quiz.title}"\nأجب عن الأسئلة واحصل على درجتك والتفسير فوراً:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const mcqLetters = ['أ', 'ب', 'ج', 'د'];

  const previewScore = useMemo(() => {
    let earned = 0;
    previewQuestions.forEach((q, idx) => {
      if (previewAnswers[idx] && previewAnswers[idx] === q.correct_answer) {
        earned += q.points || 1;
      }
    });
    return earned;
  }, [previewQuestions, previewAnswers]);

  const previewTotalPossible = useMemo(
    () => previewQuestions.reduce((sum, q) => sum + (q.points || 1), 0),
    [previewQuestions]
  );

  const previewPercentage = previewTotalPossible > 0 ? Math.round((previewScore / previewTotalPossible) * 100) : 0;
  const previewPassed = previewPercentage >= (previewQuiz?.passing_score || 70);

  // Light + Dark Theme Interactive Quiz Preview Renderer
  const renderPreviewContent = (onClose: () => void, isDraft: boolean) => {
    if (!previewQuiz) return null;
    return (
      <div className="space-y-4 text-right flex flex-col justify-between min-h-[380px]">
        {/* Header */}
        <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 text-right min-w-0">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
              <Eye className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                <span className="truncate">{previewQuiz.title}</span>
                <span className="text-[10px] bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-200 border border-purple-200 dark:border-purple-500/30 px-2 py-0.5 rounded-full font-bold">
                  {getExamTypeLabel(previewQuiz.exam_type)}
                </span>
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate">
                {previewQuiz.subject} • الصف {previewQuiz.grade}
                {previewQuiz.school_name ? ` • ${previewQuiz.school_name}` : ''} • {previewQuiz.time_limit_minutes || 20} د
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePrintQuiz(previewQuiz, previewQuestions)}
              className="px-3.5 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-blue-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>طباعة A4</span>
            </button>
            {isDraft ? (
              <button
                type="button"
                onClick={() => handleSaveQuiz()}
                disabled={saving}
                className="px-4 py-2 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md shadow-purple-600/20"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر الاختبار'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق المعاينة"
                className="p-2 min-h-[44px] min-w-[44px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="py-2 flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setPreviewMode('practice');
                setPreviewSubmitted(false);
              }}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-black transition-all cursor-pointer ${
                previewMode === 'practice'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              تدريب تفاعلي فوري
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewMode('exam');
                setPreviewExamTimeLeft((previewQuiz?.time_limit_minutes || 20) * 60);
              }}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-black transition-all cursor-pointer ${
                previewMode === 'exam'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              محاكاة وزارية ⏱️
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {previewMode === 'exam' && !previewSubmitted && (
              <div
                className={`px-2.5 py-1 rounded-xl border text-xs font-mono font-black flex items-center gap-1.5 ${
                  previewExamTimeLeft < 300
                    ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-950 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatExamTimer(previewExamTimeLeft)}</span>
              </div>
            )}
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              السؤال {previewCurrentIdx + 1} من {previewQuestions.length}
            </div>
          </div>
        </div>

        {/* Question Body / Result */}
        <div className="flex-1 overflow-y-auto py-2 space-y-4">
          {previewMode === 'exam' && previewSubmitted ? (
            <div className="space-y-4">
              <div className="p-6 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-purple-200 dark:border-purple-500/40 space-y-4 text-center">
                <div className="w-14 h-14 rounded-2xl bg-purple-600/15 dark:bg-purple-600/20 border border-purple-300 dark:border-purple-500/30 flex items-center justify-center mx-auto">
                  {previewPassed ? (
                    <GraduationCap size={28} className="text-amber-500 dark:text-amber-400" />
                  ) : (
                    <BookOpen size={28} className="text-sky-600 dark:text-sky-400" />
                  )}
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    نتيجة الاختبار التجريبي المؤتمت
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                    معاينة تجريبية غير مسجلة في سجل الدرجات
                  </p>
                </div>

                <div className="flex items-center justify-center gap-6 py-3 border-y border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{previewPercentage}%</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">النسبة المئوية</div>
                  </div>
                  <div className="border-r border-slate-200 dark:border-slate-800 pr-6">
                    <div className="text-3xl font-black text-slate-900 dark:text-white">
                      {previewScore} / {previewTotalPossible}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">الدرجة المحققة</div>
                  </div>
                </div>

                <span
                  className={`inline-block px-4 py-1.5 rounded-full text-xs font-black ${
                    previewPassed
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                      : 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                  }`}
                >
                  {previewPassed ? 'ناجح ومستوفٍ لنسبة الاجتياز' : 'بحاجة إلى مراجعة إضافية للمفاهيم'}
                </span>
              </div>

              <div className="space-y-2">
                <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">مراجعة إجاباتك على الأسئلة:</h5>
                {previewQuestions.map((q, qIdx) => {
                  const userAns = previewAnswers[qIdx];
                  const isAnsCorrect = userAns === q.correct_answer;
                  return (
                    <div
                      key={qIdx}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        isAnsCorrect
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-slate-900 dark:text-white">س {qIdx + 1}: {q.question_text}</span>
                        <span className={isAnsCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {isAnsCorrect ? `+${q.points || 1}` : '0'} درجات
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs flex-wrap">
                        <span className="text-slate-600 dark:text-slate-300">
                          إجابتك:{' '}
                          <strong className={isAnsCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
                            {userAns || 'لم تتم الإجابة'}
                          </strong>
                        </span>
                        {!isAnsCorrect && (
                          <span className="text-slate-600 dark:text-slate-300">
                            الإجابة الصحيحة:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-300">{q.correct_answer}</strong>
                          </span>
                        )}
                      </div>
                      {q.explanation && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-1">
                          <span className="text-amber-700 dark:text-amber-300 font-bold ml-1">تفسير الحل:</span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            previewQuestions.length > 0 &&
            (() => {
              const q = previewQuestions[previewCurrentIdx];
              const chosenAnswer = previewAnswers[previewCurrentIdx];
              const hasAnswered = !!chosenAnswer;
              const isCorrect = chosenAnswer === q.correct_answer;

              return (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl">
                    <div className="flex items-start justify-between gap-2 mb-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/20 dark:border-purple-500/30">
                          سؤال ({previewCurrentIdx + 1}) • {q.points || 1} درجات
                        </span>
                        {(q.lesson_name || q.unit_name) && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/20 dark:border-blue-500/30">
                            📖 {q.lesson_name ? `الدرس: ${q.lesson_name}` : `الوحدة: ${q.unit_name}`}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          q.difficulty === 'easy'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                            : q.difficulty === 'hard'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/20'
                        }`}
                      >
                        {q.difficulty === 'easy' ? 'مستوى سهل' : q.difficulty === 'hard' ? 'مستوى صعب' : 'مستوى متوسط'}
                      </span>
                    </div>
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-relaxed">
                      {q.question_text}
                    </h4>
                  </div>

                  {/* Options */}
                  <div className="space-y-2">
                    {q.question_type === 'true_false' ? (
                      <div className="grid grid-cols-2 gap-3">
                        {['صح', 'خطأ'].map((opt) => {
                          const isSelected = chosenAnswer === opt;
                          const isOptCorrect = opt === q.correct_answer;
                          let borderClass =
                            'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
                          if (previewMode === 'practice' && hasAnswered) {
                            if (isOptCorrect)
                              borderClass =
                                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30';
                            else if (isSelected && !isOptCorrect)
                              borderClass =
                                'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/30';
                          } else if (isSelected) {
                            borderClass =
                              'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 ring-2 ring-purple-500/30';
                          }
                          return (
                            <button
                              type="button"
                              key={opt}
                              onClick={() => setPreviewAnswers((prev) => ({ ...prev, [previewCurrentIdx]: opt }))}
                              className={`p-4 min-h-[48px] rounded-2xl border-2 font-black text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${borderClass}`}
                            >
                              <span>{opt}</span>
                              {previewMode === 'practice' && hasAnswered && isOptCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = chosenAnswer === opt;
                          const isOptCorrect = opt === q.correct_answer;
                          const letter = mcqLetters[oIdx];
                          let borderClass =
                            'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
                          if (previewMode === 'practice' && hasAnswered) {
                            if (isOptCorrect)
                              borderClass =
                                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30';
                            else if (isSelected && !isOptCorrect)
                              borderClass =
                                'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/30';
                          } else if (isSelected) {
                            borderClass =
                              'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 ring-2 ring-purple-500/30';
                          }
                          return (
                            <button
                              type="button"
                              key={oIdx}
                              onClick={() => setPreviewAnswers((prev) => ({ ...prev, [previewCurrentIdx]: opt }))}
                              className={`p-3 min-h-[44px] rounded-2xl border text-right transition-all flex items-center gap-2.5 cursor-pointer shadow-xs ${borderClass}`}
                            >
                              <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-black shrink-0">
                                {letter}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold flex-1 leading-snug">{opt}</span>
                              {previewMode === 'practice' && hasAnswered && isOptCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Light + Dark Mode Practice Feedback */}
                  {previewMode === 'practice' && hasAnswered && (
                    <div
                      className={`p-4 rounded-2xl border space-y-2 ${
                        isCorrect
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-black text-xs sm:text-sm">
                        {isCorrect ? (
                          <>
                            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span>إجابة صحيحة وممتازة! (+{q.points || 1} درجات)</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                            <span>إجابة غير صحيحة، الإجابة النموذجية هي: ({q.correct_answer})</span>
                          </>
                        )}
                      </div>

                      {q.explanation && (
                        <p className="text-[11px] text-slate-700 dark:text-slate-300 pt-1 leading-relaxed border-t border-slate-200 dark:border-white/10">
                          <strong className="text-amber-700 dark:text-amber-300 ml-1">تفسير الحل:</strong>
                          {q.explanation}
                        </p>
                      )}

                      {q.feedback && (
                        <p className="text-[11px] text-purple-800 dark:text-purple-300 pt-0.5 leading-relaxed">
                          <strong className="text-purple-700 dark:text-purple-400 ml-1">توجيه وزاري:</strong>
                          {q.feedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>

        {/* Footer / Pagination */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 gap-2">
          {previewMode === 'exam' && previewSubmitted ? (
            <div className="flex items-center justify-between w-full flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewAnswers({});
                  setPreviewCurrentIdx(0);
                  setPreviewSubmitted(false);
                }}
                className="px-4 py-2 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة الاختبار التجريبي</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {isDraft ? 'العودة للأسئلة' : 'إنهاء المعاينة'}
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={previewCurrentIdx === 0}
                onClick={() => setPreviewCurrentIdx((prev) => Math.max(0, prev - 1))}
                className="px-3.5 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 border border-slate-200 dark:border-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </button>

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-[200px] sm:max-w-xs no-scrollbar px-1">
                {previewQuestions.map((_, dotIdx) => {
                  const isAnswered = !!previewAnswers[dotIdx];
                  const isCurrent = dotIdx === previewCurrentIdx;
                  return (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => setPreviewCurrentIdx(dotIdx)}
                      className={`w-7 h-7 rounded-lg text-[10px] font-black flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                        isCurrent
                          ? 'bg-purple-600 text-white ring-2 ring-purple-400'
                          : isAnswered
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {dotIdx + 1}
                    </button>
                  );
                })}
              </div>

              {previewCurrentIdx < previewQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setPreviewCurrentIdx((prev) => Math.min(previewQuestions.length - 1, prev + 1))}
                  className="px-3.5 py-2 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              ) : previewMode === 'exam' && !previewSubmitted ? (
                <button
                  type="button"
                  onClick={() => setPreviewSubmitted(true)}
                  className="px-4 py-2 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-colors cursor-pointer"
                >
                  تسليم الاختبار 🏁
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  {isDraft ? 'العودة للأسئلة' : 'إنهاء المعاينة'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const totalSelectedBankPoints = useMemo(
    () => questions.reduce((acc, q) => acc + (q.points || 1), 0),
    [questions]
  );

  return (
    <div className={`space-y-4 sm:space-y-6 ${isMobileApp() ? 'pb-6 md:pb-12' : 'pb-28 md:pb-12'}`} dir="rtl">
      {/* Official MoE Quiz Paper Printable Portal */}
      <PrintableQuizPaper
        quiz={
          selectedQuizForPrint?.quiz
            ? {
                ...selectedQuizForPrint.quiz,
                school_name: selectedQuizForPrint.quiz.school_name || resolvedSchoolName,
              }
            : null
        }
        questions={selectedQuizForPrint?.questions}
      />

      {/* Status Toast Banner */}
      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 shadow-md ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : statusBanner.type === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                : 'bg-blue-500/15 border-blue-500/40 text-blue-700 dark:text-blue-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{statusBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="p-1 hover:bg-black/10 dark:hover:bg-black/20 rounded-lg text-current cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* SMART 3-STEP EXAM STUDIO WIZARD (WEB & MOBILE)                           */}
      {/* ========================================================================= */}
      {isCreating ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5 text-slate-900 dark:text-white">
          {showRangeSelectorView ? (
            <CourseRangeSelector
              courses={courses}
              initialCourseSlug={selectedCourseSlug}
              initialSelectedUnitCodes={selectedUnitCodes}
              initialSelectedLessonCodes={selectedLessonCodes}
              onApplyRange={(selection) => {
                handleRangeApplied(selection);
                setShowRangeSelectorView(false);
              }}
              onClose={() => setShowRangeSelectorView(false)}
              embedded={true}
              teacherProfile={profile}
            />
          ) : (
            <>
              {/* Top Wizard Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={handleSafelyCloseCreate}
                    aria-label="العودة لقائمة الاختبارات"
                    className="p-2 min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white truncate">
                      معالج إعداد الاختبار الذكي
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {questions.length} أسئلة • {totalSelectedBankPoints} درجة • {getExamTypeLabel(examType)}
                    </p>
                  </div>
                </div>

                {/* 3-Step Interactive Progress Header */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5">
                  {[
                    { step: 1 as WizardStep, label: '١. النطاق والإعدادات' },
                    { step: 2 as WizardStep, label: '٢. بنك الأسئلة والأسئلة' },
                    { step: 3 as WizardStep, label: '٣. المعاينة والنشر' },
                  ].map((tab) => {
                    const isActive = wizardStep === tab.step;
                    const isPassed = wizardStep > tab.step;
                    return (
                      <button
                        key={tab.step}
                        type="button"
                        onClick={() => {
                          if (tab.step === 3) {
                            handleGoToStep3Preview();
                          } else {
                            setWizardStep(tab.step);
                          }
                        }}
                        className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
                          isActive
                            ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/20'
                            : isPassed
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isPassed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Draft Recovery inside Wizard */}
              {hasDraftToRestore && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold">
                    <History className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      مسودة محفوظة تلقائياً{draftSavedAt ? ` (${new Date(draftSavedAt).toLocaleTimeString('ar-YE')})` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestoreDraft}
                      className="px-3 py-1.5 min-h-[38px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer"
                    >
                      استعادة
                    </button>
                    <button
                      type="button"
                      onClick={handleDiscardDraft}
                      className="px-3 py-1.5 min-h-[38px] bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      تجاهل
                    </button>
                  </div>
                </div>
              )}

              {/* ---------------- STEP 1: النطاق والإعدادات ---------------- */}
              {wizardStep === 1 && (
                <div className="space-y-5">
                  {/* Curriculum Range Card */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-purple-500/20 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-purple-600/15 text-purple-600 dark:text-purple-400 border border-purple-500/25 flex items-center justify-center shrink-0">
                          <FolderTree className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                            نطاق الاختبار المنهاجي
                          </h3>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            اختر المقرر والوحدات والدروس لتجهيز تبويبات بنك الأسئلة في الخطوة التالية
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowRangeSelectorView(true)}
                        className="px-4 py-2.5 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
                      >
                        <FolderTree className="w-4 h-4" />
                        <span>{selectedLessonCodes.length > 0 ? `تعديل الدروس (${selectedLessonCodes.length})` : 'تحديد المقرر والدروس'}</span>
                      </button>
                    </div>

                    {/* Selected Lessons Summary Chips */}
                    {selectedLessonCodes.length > 0 ? (
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-purple-500/30 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-black text-purple-700 dark:text-purple-300">
                            {scopeSummary || `${selectedLessonCodes.length} دروس محددة`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLessonCodes([]);
                              setSelectedUnitCodes([]);
                              setSelectedLessonsDetails([]);
                              setScopeSummary('');
                            }}
                            className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                          >
                            مسح النطاق
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(selectedLessonsDetails.length > 0
                            ? selectedLessonsDetails
                            : selectedLessonCodes.map((c) => ({ lesson_code: c, lesson_name: c, unit_name: '' }))
                          ).map((item) => (
                            <span
                              key={item.lesson_code}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-bold"
                            >
                              <span>{item.lesson_name}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveLessonFromRange(item.lesson_code)}
                                aria-label={`إزالة ${item.lesson_name}`}
                                className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <CurriculumCoursePicker
                          courses={courses}
                          selectedCourseSlug={selectedCourseSlug}
                          onSelectCourse={(val, matchedCourse) => {
                            setSelectedCourseSlug(val);
                            setSelectedUnitCode('');
                            setSelectedLessonCode('');
                            setSelectedUnitCodes([]);
                            setSelectedLessonCodes([]);
                            setSelectedLessonsDetails([]);
                            setScopeSummary('');
                            if (matchedCourse?.subject) setSubject(matchedCourse.subject);
                            if (matchedCourse?.grade) setGrade(String(matchedCourse.grade));
                          }}
                          teacherProfile={profile}
                          label="المقرر الدراسي *"
                          required
                          showQuickFilters={true}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <SearchableDropdown
                            label={`الوحدة الدراسية ${loadingStructure ? '...' : ''}`}
                            options={unitDropdownOptions}
                            value={selectedUnitCode}
                            onChange={(val) => {
                              setSelectedUnitCode(val);
                              setSelectedLessonCode('');
                              if (val) {
                                const targetU = availableUnits.find((u) => u.unit_code === val);
                                const uLessons = targetU?.lessons || [];
                                setSelectedUnitCodes([val]);
                                setSelectedLessonCodes(uLessons.map((l) => l.lesson_code));
                                setSelectedLessonsDetails(
                                  uLessons.map((l) => ({
                                    lesson_code: l.lesson_code,
                                    lesson_name: l.lesson_name,
                                    unit_code: val,
                                    unit_name: targetU?.unit_name || '',
                                  }))
                                );
                                setScopeSummary(`${targetU?.unit_name || val} (${uLessons.length} دروس)`);
                              }
                            }}
                            disabled={loadingStructure || availableUnits.length === 0}
                            placeholder="اختر الوحدة..."
                            searchPlaceholder="ابحث باسم الوحدة..."
                            size="sm"
                            allowClear={true}
                          />
                          <SearchableDropdown
                            label="الدرس المنهاجي"
                            options={lessonDropdownOptions}
                            value={selectedLessonCode}
                            onChange={(val) => {
                              setSelectedLessonCode(val);
                              if (val) {
                                const targetL = availableLessons.find((l) => l.lesson_code === val);
                                const parentU = availableUnits.find((u) =>
                                  (u.lessons || []).some((l) => l.lesson_code === val)
                                );
                                setSelectedLessonCodes([val]);
                                setSelectedLessonsDetails([
                                  {
                                    lesson_code: val,
                                    lesson_name: targetL?.lesson_name || val,
                                    unit_code: parentU?.unit_code || '',
                                    unit_name: parentU?.unit_name || '',
                                  },
                                ]);
                                setScopeSummary(targetL?.lesson_name || val);
                              }
                            }}
                            disabled={loadingStructure || availableLessons.length === 0}
                            placeholder="اختر الدرس..."
                            searchPlaceholder="ابحث باسم الدرس..."
                            size="sm"
                            allowClear={true}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Exam Type Pills */}
                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-800 dark:text-slate-200">
                      نوع الاختبار والتقييم
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {EXAM_TYPE_OPTIONS.map((item) => {
                        const isSelected = examType === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setExamType(item.id)}
                            className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-purple-600 text-white border-purple-600 shadow-sm font-black'
                                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Title, School Name, Subject & Grade */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-black text-slate-800 dark:text-slate-200">
                          عنوان الاختبار *
                        </label>
                        <button
                          type="button"
                          onClick={handleAutoSuggestTitle}
                          className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>اقتراح عنوان تلقائي</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={`مثال: ${getExamTypeLabel(examType)} في ${subject}`}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-purple-500" />
                        <span>اسم المدرسة / المجمع (يظهر في ورقة الطباعة A4)</span>
                      </label>
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder={defaultProfileSchool || 'المدرسة (اختياري — افتراضياً من ملفك الشخصي)'}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5">
                          المادة الدراسية
                        </label>
                        <input
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <SearchableDropdown
                          label="الصف الدراسي"
                          options={gradeDropdownOptions}
                          value={grade}
                          onChange={(val) => setGrade(val || '10')}
                          placeholder="الصف..."
                          size="sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Advanced Settings */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedQuiz((v) => !v)}
                      className="w-full px-4 py-3 min-h-[44px] bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-black text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-4 h-4 text-purple-500" />
                        <span>إعدادات الدرجات والزمن المتقدمة ({timeLimit} د • نجاح {passingScore}%)</span>
                      </span>
                      {showAdvancedQuiz ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {showAdvancedQuiz && (
                      <div className="p-4 space-y-4 bg-white dark:bg-slate-900">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                              نسبة النجاح (%)
                            </label>
                            <input
                              type="number"
                              min={40}
                              max={100}
                              value={passingScore}
                              onChange={(e) => setPassingScore(Number(e.target.value))}
                              className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                              مدة الاختبار (دقائق)
                            </label>
                            <input
                              type="number"
                              min={5}
                              max={180}
                              value={timeLimit}
                              onChange={(e) => setTimeLimit(Number(e.target.value))}
                              className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                              مستوى الصعوبة العام
                            </label>
                            <select
                              value={difficulty}
                              onChange={(e) => setDifficulty(e.target.value as any)}
                              className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                            >
                              <option value="easy">سهل</option>
                              <option value="medium">متوسط</option>
                              <option value="hard">صعب</option>
                            </select>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="تعليمات وإرشادات الاختبار للطلاب (اختياري)..."
                          className="w-full min-h-[44px] px-3.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs"
                        />

                        <div className="flex flex-wrap gap-4 text-xs font-bold">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isMinisterial}
                              onChange={(e) => setIsMinisterial(e.target.checked)}
                              className="w-4 h-4 rounded text-purple-600"
                            />
                            <span>نمط الأتمتة الوزارية اليمني</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isPublic}
                              onChange={(e) => setIsPublic(e.target.checked)}
                              className="w-4 h-4 rounded text-purple-600"
                            />
                            <span>نشر عام للطلاب</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 1 Footer */}
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleSafelyCloseCreate}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="px-6 py-2.5 min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-md shadow-purple-600/20"
                    >
                      <span>التالي: بنك الأسئلة والأسئلة</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* ---------------- STEP 2: بنك الأسئلة (لكل درس تبويب) + محرر الأسئلة ---------------- */}
              {wizardStep === 2 && (
                <div className="space-y-6">
                  {/* Per-Lesson Tabbed Smart Question Bank */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <ListChecks className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <span>بنك الأسئلة الذكي حسب الدروس المختارة</span>
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          اختر تبويب الدرس ثم صفّ الأسئلة وحدد ما يناسبك لإضافته بضغطة واحدة
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={loadSmartBankQuestions}
                        disabled={loadingBank}
                        className="px-3 py-2 min-h-[40px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingBank ? 'animate-spin' : ''}`} />
                        <span>تحديث البنك</span>
                      </button>
                    </div>

                    {/* Horizontal Lesson Tabs (from Step 1 CourseRangeSelector) */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                      <button
                        type="button"
                        onClick={() => setActiveBankLessonTab('all')}
                        className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-black whitespace-nowrap border transition-all cursor-pointer shrink-0 ${
                          activeBankLessonTab === 'all'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        الكل ({bankQuestions.length})
                      </button>

                      {selectedLessonTabs.map((les) => {
                        const count = bankQuestions.filter(
                          (b) =>
                            b.lesson_code === les.lesson_code ||
                            cleanLessonCode(b.lesson_code) === cleanLessonCode(les.lesson_code)
                        ).length;
                        const active =
                          activeBankLessonTab === les.lesson_code ||
                          (activeBankLessonTab !== 'all' &&
                            cleanLessonCode(activeBankLessonTab) === cleanLessonCode(les.lesson_code));
                        return (
                          <button
                            key={les.lesson_code}
                            type="button"
                            onClick={() => setActiveBankLessonTab(les.lesson_code)}
                            className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                              active
                                ? 'bg-purple-600 text-white border-purple-600 shadow-xs font-black'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate max-w-[160px]">{les.lesson_name}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                                active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Collapsible / Auto-Hide Filter Header + 4 Large Arabic Filter Buttons */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setShowFilterBar((prev) => !prev)}
                          aria-expanded={showFilterBar}
                          className="px-3.5 py-2 min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 cursor-pointer hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
                        >
                          <Filter className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>إظهار / إخفاء أدوات التصفية</span>
                          {activeBankFilterCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-black">
                              {activeBankFilterCount} نشط
                            </span>
                          )}
                          {showFilterBar ? (
                            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </button>

                        {activeBankFilterCount > 0 && (
                          <button
                            type="button"
                            onClick={handleResetBankFilters}
                            className="px-3 py-2 min-h-[40px] rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>مسح التصفية</span>
                          </button>
                        )}
                      </div>

                      {showFilterBar && (
                        <div className="space-y-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                          <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={bankSearchQuery}
                              onChange={(e) => setBankSearchQuery(e.target.value)}
                              placeholder="ابحث داخل أسئلة التبويب الحالي..."
                              className="w-full min-h-[44px] pr-9 pl-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                            />
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setActiveFilterModal('lesson')}
                              className={`min-h-[60px] p-2.5 sm:p-3 rounded-2xl border text-right flex flex-col justify-between gap-1.5 transition-all cursor-pointer ${
                                activeBankLessonTab !== 'all'
                                  ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-400 dark:border-purple-500 text-purple-900 dark:text-purple-100'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-purple-300 dark:hover:border-purple-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 w-full">
                                <span className="text-[11px] font-black flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                                  <span>اختيار الدرس</span>
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </div>
                              <span className="text-xs font-bold truncate w-full text-slate-600 dark:text-slate-300">
                                {activeLessonLabel}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveFilterModal('type')}
                              className={`min-h-[60px] p-2.5 sm:p-3 rounded-2xl border text-right flex flex-col justify-between gap-1.5 transition-all cursor-pointer ${
                                bankTypeFilter !== 'all'
                                  ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-400 dark:border-purple-500 text-purple-900 dark:text-purple-100'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-purple-300 dark:hover:border-purple-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 w-full">
                                <span className="text-[11px] font-black flex items-center gap-1.5">
                                  <ListChecks className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                                  <span>نوع السؤال</span>
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </div>
                              <span className="text-xs font-bold truncate w-full text-slate-600 dark:text-slate-300">
                                {activeTypeLabel}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveFilterModal('difficulty')}
                              className={`min-h-[60px] p-2.5 sm:p-3 rounded-2xl border text-right flex flex-col justify-between gap-1.5 transition-all cursor-pointer ${
                                bankDiffFilter !== 'all'
                                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400 dark:border-amber-500 text-amber-900 dark:text-amber-100'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-amber-300 dark:hover:border-amber-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 w-full">
                                <span className="text-[11px] font-black flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                  <span>مستوى الصعوبة</span>
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </div>
                              <span className="text-xs font-bold truncate w-full text-slate-600 dark:text-slate-300">
                                {activeDifficultyLabel}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveFilterModal('source')}
                              className={`min-h-[60px] p-2.5 sm:p-3 rounded-2xl border text-right flex flex-col justify-between gap-1.5 transition-all cursor-pointer ${
                                bankSourceFilter !== 'all'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-500 text-emerald-900 dark:text-emerald-100'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-300 dark:hover:border-emerald-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 w-full">
                                <span className="text-[11px] font-black flex items-center gap-1.5">
                                  <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  <span>مصدر السؤال</span>
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </div>
                              <span className="text-xs font-bold truncate w-full text-slate-600 dark:text-slate-300">
                                {activeSourceLabel}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Batch Add Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAllFilteredBank}
                        className="px-3.5 py-2 min-h-[44px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckSquare className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span>تحديد الكل المفلترة ({filteredBankItems.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleAddSelectedFromBank}
                        disabled={selectedBankKeys.length === 0}
                        className="px-4 py-2 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة المحدد للاختبار ({selectedBankKeys.length})</span>
                      </button>
                    </div>

                    {/* Bank Candidate List */}
                    {loadingBank ? (
                      <div className="py-6 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                        جاري جلب الأسئلة من المنهج وبنك الأسئلة...
                      </div>
                    ) : filteredBankItems.length === 0 ? (
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                        لا توجد أسئلة مطابقة للفلاتر في هذا التبويب. يمكنك اختيار تبويب آخر أو إضافة سؤال يدوي أدناه.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {filteredBankItems.map((item) => {
                          const isAlreadyAdded = existingQuestionTextSet.has(item.question_text.trim());
                          const isChecked = selectedBankKeys.includes(item._bankKey);
                          return (
                            <label
                              key={item._bankKey}
                              className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                                isAlreadyAdded
                                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30 opacity-85'
                                  : isChecked
                                  ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-400 dark:border-purple-500'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked || isAlreadyAdded}
                                disabled={isAlreadyAdded}
                                onChange={() => handleToggleBankSelect(item._bankKey)}
                                className="mt-1 w-4 h-4 rounded text-purple-600 shrink-0"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-xs font-bold text-slate-900 dark:text-white leading-relaxed">
                                  {item.question_text}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {item.question_type === 'true_false' ? 'صح وخطأ' : 'اختيار من متعدد'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                    {item.difficulty === 'easy' ? 'سهل' : item.difficulty === 'hard' ? 'صعب' : 'متوسط'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                    {item._source === 'official' ? 'وزاري' : item._source === 'book' ? 'الكتاب' : 'المعلم'}
                                  </span>
                                  {item.lesson_name && (
                                    <span className="text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                                      • {item.lesson_name}
                                    </span>
                                  )}
                                  {isAlreadyAdded && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white">مضاف ✓</span>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Selected Exam Questions (Compact Accordion Cards) */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span>أسئلة الاختبار المختارة ({questions.length})</span>
                      </h4>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="px-3.5 py-2 min-h-[44px] rounded-xl bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة سؤال يدوي</span>
                      </button>
                    </div>

                    {questions.map((q, qIdx) => {
                      const isExpanded = expandedQuestionIdx === qIdx;
                      const showExtra = !!showQuestionDetailsIdx[qIdx];
                      return (
                        <div
                          key={q.id || `quiz-q-${qIdx}`}
                          className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-2xl overflow-hidden shadow-xs"
                        >
                          {/* 1-Line Compact Summary Accordion Header */}
                          <div className="flex items-center justify-between gap-2 p-3 sm:p-4">
                            <button
                              type="button"
                              onClick={() => setExpandedQuestionIdx(isExpanded ? null : qIdx)}
                              className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer min-h-[40px]"
                            >
                              <span className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center text-xs font-black shrink-0">
                                {qIdx + 1}
                              </span>
                              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate flex-1">
                                {q.question_text.trim() || `سؤال جديد رقم ${qIdx + 1}`}
                              </span>
                              <span className="hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                {q.points || 1} د
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                            </button>

                            {questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(qIdx)}
                                aria-label={`حذف السؤال ${qIdx + 1}`}
                                className="p-2 min-h-[40px] min-w-[40px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {isExpanded && (
                            <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-700/60 space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                                  <button
                                    type="button"
                                    onClick={() => handleQuestionTypeChange(qIdx, 'multiple_choice')}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                      q.question_type === 'multiple_choice'
                                        ? 'bg-purple-600 text-white'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    اختيار من متعدد
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleQuestionTypeChange(qIdx, 'true_false')}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                      q.question_type === 'true_false'
                                        ? 'bg-purple-600 text-white'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    صح أو خطأ
                                  </button>
                                </div>

                                <div className="flex items-center gap-2">
                                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                                    {(['easy', 'medium', 'hard'] as const).map((diff) => (
                                      <button
                                        key={diff}
                                        type="button"
                                        onClick={() => handleQuestionDifficultyChange(qIdx, diff)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                          (q.difficulty || 'medium') === diff
                                            ? 'bg-amber-600 text-white'
                                            : 'text-slate-600 dark:text-slate-300'
                                        }`}
                                      >
                                        {diff === 'easy' ? 'سهل' : diff === 'hard' ? 'صعب' : 'متوسط'}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={q.points || 1}
                                    onChange={(e) => handleUpdateQuestion(qIdx, 'points', Number(e.target.value))}
                                    aria-label="الدرجات"
                                    className="w-12 min-h-[36px] px-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-center text-xs font-black"
                                  />
                                </div>
                              </div>

                              <textarea
                                rows={2}
                                value={q.question_text}
                                onChange={(e) => handleUpdateQuestion(qIdx, 'question_text', e.target.value)}
                                placeholder="اكتب نص السؤال..."
                                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-medium outline-none focus:border-purple-500"
                              />

                              {q.question_type === 'true_false' ? (
                                <div className="grid grid-cols-2 gap-3">
                                  {['صح', 'خطأ'].map((label) => {
                                    const isSelected = q.correct_answer === label;
                                    return (
                                      <button
                                        key={label}
                                        type="button"
                                        onClick={() => handleUpdateQuestion(qIdx, 'correct_answer', label)}
                                        className={`p-3 min-h-[44px] rounded-2xl border-2 font-black text-xs cursor-pointer ${
                                          isSelected
                                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                                        }`}
                                      >
                                        {label} {isSelected ? '✓' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {q.options.map((opt, optIdx) => {
                                    const letter = mcqLetters[optIdx];
                                    const isSelected = q.correct_answer === opt && opt.trim() !== '';
                                    return (
                                      <div
                                        key={optIdx}
                                        className={`flex items-center gap-2 px-3 py-2 rounded-2xl border ${
                                          isSelected
                                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20'
                                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (opt.trim()) handleUpdateQuestion(qIdx, 'correct_answer', opt);
                                            else showBanner('error', 'اكتب نص الخيار أولاً ثم حدده كإجابة صحيحة.', 3000);
                                          }}
                                          className={`w-7 h-7 rounded-xl text-xs font-black shrink-0 cursor-pointer ${
                                            isSelected
                                              ? 'bg-emerald-600 text-white'
                                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                          }`}
                                        >
                                          {isSelected ? '✓' : letter}
                                        </button>
                                        <input
                                          type="text"
                                          value={opt}
                                          onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                          placeholder={`الخيار (${letter})`}
                                          className="w-full bg-transparent text-xs outline-none font-medium"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Tucked Extra Details Accordion */}
                              <div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowQuestionDetailsIdx((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }))
                                  }
                                  className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{showExtra ? 'إخفاء تفاصيل إضافية' : 'تفاصيل إضافية (التفسير، التوجيه، الدرس)'}</span>
                                  {showExtra ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>

                                {showExtra && (
                                  <div className="mt-3 space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    {allLessonsDropdownOptions.length > 0 && (
                                      <SearchableDropdown
                                        options={allLessonsDropdownOptions}
                                        value={q.lesson_code || ''}
                                        onChange={(val, opt) => {
                                          handleUpdateQuestion(qIdx, 'lesson_code', val || '');
                                          handleUpdateQuestion(qIdx, 'lesson_name', opt?.label || '');
                                        }}
                                        placeholder="ربط السؤال بدرس منهجي..."
                                        searchPlaceholder="ابحث باسم الدرس..."
                                        size="sm"
                                        allowClear={true}
                                      />
                                    )}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                      <textarea
                                        rows={2}
                                        value={q.explanation || ''}
                                        onChange={(e) => handleUpdateQuestion(qIdx, 'explanation', e.target.value)}
                                        placeholder="خطوات الحل والتفسير..."
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-[11px] outline-none resize-none"
                                      />
                                      <textarea
                                        rows={2}
                                        value={q.feedback || ''}
                                        onChange={(e) => handleUpdateQuestion(qIdx, 'feedback', e.target.value)}
                                        placeholder="التغذية الراجعة..."
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-[11px] outline-none resize-none"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Step 2 Navigation Footer */}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                      <span>السابق</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGoToStep3Preview}
                      className="px-6 py-2.5 min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-md shadow-purple-600/20"
                    >
                      <span>التالي: المعاينة والنشر ({questions.length})</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* ---------------- STEP 3: المعاينة والنشر ---------------- */}
              {wizardStep === 3 && (
                <div className="space-y-4">
                  {renderPreviewContent(() => setWizardStep(2), true)}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {/* Top Header */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-row items-center justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
                <Sparkles className="w-5 h-5 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>استوديو الاختبارات والأتمتة</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setWizardStep(1);
                setIsCreating(true);
              }}
              className="px-3.5 sm:px-5 py-2 sm:py-3 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl sm:rounded-2xl text-xs md:text-sm font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer shrink-0 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>+ اختبار جديد</span>
            </button>
          </div>

          {/* Saved Draft Alert */}
          {hasDraftToRestore && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-300 shrink-0">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">
                    لديك مسودة اختبار قيد الإعداد غير منشورة
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-300/80">
                    يمكنك استكمال تحريرها أو حذفها نهائياً.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="flex-1 sm:flex-initial px-4 py-2 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استكمال المسودة</span>
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="px-3 py-2 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300 font-bold rounded-xl text-xs transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                  title="حذف المسودة"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Search & Filters */}
          {quizzes.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quizListSearch}
                  onChange={(e) => setQuizListSearch(e.target.value)}
                  placeholder="ابحث بعنوان الاختبار، المادة، أو الدرس..."
                  className="w-full min-h-[44px] pl-9 pr-9 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                />
                {quizListSearch && (
                  <button
                    type="button"
                    onClick={() => setQuizListSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                {distinctQuizCourses.length > 0 && (
                  <select
                    value={quizCourseFilter}
                    onChange={(e) => setQuizCourseFilter(e.target.value)}
                    className="px-3 py-2 min-h-[40px] bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="all">جميع المقررات ({quizzes.length})</option>
                    {distinctQuizCourses.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar max-w-full">
                  <button
                    type="button"
                    onClick={() => setQuizTypeFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      quizTypeFilter === 'all'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    الكل ({quizzes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizTypeFilter('ministerial')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      quizTypeFilter === 'ministerial'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    أتمتة وزارية
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizTypeFilter('unit_lesson')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      quizTypeFilter === 'unit_lesson'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    وحدات ودروس
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Clean Quizzes List (Mobile Card -> TeacherItemActionSheet, Desktop Hover-Reveal) */}
          {quizzes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 md:p-14 text-center space-y-3 shadow-sm">
              <BookOpen className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto" />
              <h3 className="font-bold text-slate-900 dark:text-white text-sm md:text-base">
                لا توجد اختبارات منشورة بعد
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                ابدأ بإنشاء أول اختبار مؤتمت عبر المعالج الذكي وشاركه مع طلابك.
              </p>
              <button
                type="button"
                onClick={() => {
                  setWizardStep(1);
                  setIsCreating(true);
                }}
                className="px-5 py-2.5 min-h-[44px] bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-500 transition-colors shadow-md cursor-pointer"
              >
                إنشاء أول اختبار الآن
              </button>
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-3 shadow-sm">
              <Search className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" />
              <h3 className="font-bold text-slate-900 dark:text-white text-sm md:text-base">
                لا توجد اختبارات مطابقة لبحثك
              </h3>
              <button
                type="button"
                onClick={() => {
                  setQuizListSearch('');
                  setQuizCourseFilter('all');
                  setQuizTypeFilter('all');
                }}
                className="px-4 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-purple-600 dark:text-purple-400 rounded-xl text-xs font-bold cursor-pointer"
              >
                إعادة ضبط خيارات البحث ↺
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {filteredQuizzes.map((quiz) => {
                const qCount = quiz.questions?.length || 0;
                const examLabel = getExamTypeLabel(quiz.exam_type);
                return (
                  <div
                    key={quiz.id}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm transition-all duration-200 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveQuizSheet(quiz)}
                        className="min-w-0 flex-1 text-right space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
                            {quiz.subject} • الصف {quiz.grade}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                            {examLabel}
                          </span>
                        </div>

                        <h3 className="font-black text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">
                          {quiz.title}
                        </h3>

                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {qCount} سؤال • {quiz.time_limit_minutes || 20} دقيقة • {quiz.attempts_count || 0} محاولة
                        </p>
                      </button>

                      {/* Compact Mobile Trigger for TeacherItemActionSheet */}
                      <button
                        type="button"
                        aria-label="خيارات الاختبار"
                        onClick={() => setActiveQuizSheet(quiz)}
                        className="md:hidden min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Desktop Hover-Reveal Icon Strip */}
                    <div className="hidden md:flex items-center justify-between gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenSavedQuizPreview(quiz)}
                          title="معاينة الاختبار"
                          className="p-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 hover:bg-purple-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnalyticsQuiz(quiz)}
                          title="تحليلات الإجابات"
                          className="p-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintQuiz(quiz)}
                          title="طباعة A4"
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(quiz)}
                          title="نسخ الرابط"
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          {copiedQuizId === quiz.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWhatsAppShare(quiz)}
                          title="مشاركة واتساب"
                          className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <WhatsAppIcon className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuiz(quiz.id)}
                        title="حذف الاختبار"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TeacherItemActionSheet for Mobile Quiz Card Actions */}
      <TeacherItemActionSheet
        isOpen={Boolean(activeQuizSheet)}
        onClose={() => setActiveQuizSheet(null)}
        title={activeQuizSheet?.title || ''}
        subtitle={
          activeQuizSheet
            ? `${activeQuizSheet.subject || ''} • الصف ${activeQuizSheet.grade || ''}`
            : undefined
        }
        badges={
          activeQuizSheet
            ? [
                { label: getExamTypeLabel(activeQuizSheet.exam_type), tone: 'amber' },
                { label: activeQuizSheet.is_public ? 'منشور' : 'مسودة', tone: activeQuizSheet.is_public ? 'emerald' : 'slate' },
              ]
            : undefined
        }
        metadata={
          activeQuizSheet
            ? [
                { label: 'عدد الأسئلة', value: `${activeQuizSheet.questions?.length || 0} سؤال` },
                { label: 'المدة', value: `${activeQuizSheet.time_limit_minutes || 20} دقيقة` },
                { label: 'المحاولات', value: `${activeQuizSheet.attempts_count || 0}` },
                { label: 'المتوسط', value: `${activeQuizSheet.average_score ?? 0}%` },
              ]
            : undefined
        }
        actions={
          activeQuizSheet
            ? [
                {
                  id: 'preview',
                  label: 'معاينة الاختبار كطالب',
                  icon: <Eye className="w-4 h-4" />,
                  variant: 'primary',
                  onClick: () => handleOpenSavedQuizPreview(activeQuizSheet),
                },
                {
                  id: 'analytics',
                  label: 'تحليلات إجابات الطلاب',
                  icon: <BarChart3 className="w-4 h-4" />,
                  onClick: () => setAnalyticsQuiz(activeQuizSheet),
                },
                {
                  id: 'print',
                  label: 'طباعة ورقة الاختبار A4',
                  icon: <Printer className="w-4 h-4" />,
                  onClick: () => handlePrintQuiz(activeQuizSheet),
                },
                {
                  id: 'whatsapp',
                  label: 'مشاركة عبر واتساب',
                  icon: <WhatsAppIcon className="w-4 h-4" />,
                  variant: 'emerald',
                  onClick: () => handleWhatsAppShare(activeQuizSheet),
                },
                {
                  id: 'copy',
                  label: 'نسخ الرابط المباشر',
                  icon: <Copy className="w-4 h-4" />,
                  onClick: () => handleCopyLink(activeQuizSheet),
                },
                {
                  id: 'delete',
                  label: 'حذف الاختبار',
                  icon: <Trash2 className="w-4 h-4" />,
                  variant: 'danger',
                  onClick: () => handleDeleteQuiz(activeQuizSheet.id),
                },
              ]
            : []
        }
      />

      {/* Saved Quiz In-Memory Preview Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isPreviewOpen && previewQuiz && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget) setIsPreviewOpen(false);
                }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-purple-500/30 rounded-3xl p-4 sm:p-6 pb-8 shadow-2xl text-right my-4 sm:my-8 max-h-[94vh] flex flex-col justify-between overflow-hidden text-slate-900 dark:text-white"
                >
                  {renderPreviewContent(() => setIsPreviewOpen(false), false)}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Question Bank Square-Card Filter Sheet / Modal (RTL) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeFilterModal && filterModalData && (
              <div
                dir="rtl"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setActiveFilterModal(null);
                }}
                className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.98 }}
                  transition={{ duration: 0.18 }}
                  role="dialog"
                  aria-modal="true"
                  aria-label={filterModalData.title}
                  className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl text-right max-h-[85vh] flex flex-col gap-4 text-slate-900 dark:text-white"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {filterModalData.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {filterModalData.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveFilterModal(null)}
                      aria-label="إغلاق نافذة التصفية"
                      className="p-2 min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="overflow-y-auto pr-1 pb-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {filterModalData.cards.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            card.onSelect();
                            setActiveFilterModal(null);
                          }}
                          className={`aspect-square rounded-2xl p-3 sm:p-4 border-2 flex flex-col items-center justify-center text-center gap-2 transition-all cursor-pointer active:scale-95 ${
                            card.selected
                              ? 'bg-purple-600 text-white border-purple-600 shadow-lg shadow-purple-600/25'
                              : 'bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-purple-400 dark:hover:border-purple-500 hover:bg-purple-50/50 dark:hover:bg-purple-950/30'
                          }`}
                        >
                          <div
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                              card.selected
                                ? 'bg-white/20 text-white'
                                : 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                            }`}
                          >
                            {card.icon}
                          </div>
                          <span className="text-xs sm:text-sm font-black leading-snug line-clamp-2">
                            {card.label}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                              card.selected
                                ? 'bg-white/20 text-white'
                                : 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-200'
                            }`}
                          >
                            {card.count} سؤال
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Answers Analytics Dashboard */}
      {analyticsQuiz && <QuizAnalyticsPanel quiz={analyticsQuiz} onClose={() => setAnalyticsQuiz(null)} />}
    </div>
  );
};
