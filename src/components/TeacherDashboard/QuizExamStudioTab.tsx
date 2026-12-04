import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { 
  BookOpen, 
  Plus, 
  Trash2, 
  Share2, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  Copy, 
  Check, 
  X, 
  Award, 
  Eye, 
  FileCheck,
  Send,
  ExternalLink,
  Shuffle,
  Flame,
  CheckCircle,
  XCircle,
  Lightbulb,
  MessageSquare,
  Printer,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Layers,
  GraduationCap,
  FolderTree,
  Download,
  Edit3,
  History,
  AlertCircle,
  BarChart3,
  Search,
  Filter,
  ChevronDown,
  Settings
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
  LessonStructureSummary 
} from '../../services/courseApi';
import { PrintableQuizPaper } from './PrintableQuizPaper';
import { QuizAnalyticsPanel } from './QuizAnalyticsPanel';
import { CourseRangeSelector, CourseRangeSelection, SelectedLessonDetail } from './CourseRangeSelector';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';
import { CurriculumCoursePicker } from './CurriculumCoursePicker';
import { supabase } from '../../lib/supabase';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';
import { isMobileApp } from '../../lib/mobileBridge';
import { copyTextToClipboard } from '../../lib/clipboard';

interface QuizExamStudioTabProps {
  teacherId: string;
  quizzes: TeacherQuiz[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
  profile?: TeacherProfile | null;
  initialCourseSlug?: string;
  onCloseCreate?: () => void;
}

export const QuizExamStudioTab: React.FC<QuizExamStudioTabProps> = ({
  teacherId,
  quizzes,
  onRefresh,
  isCreateOpenInitial = false,
  profile,
  initialCourseSlug,
  onCloseCreate
}) => {
  const [searchParams] = useSearchParams();
  const courseSlugParam = searchParams.get('courseSlug') || '';
  const lessonCodeParam = searchParams.get('lessonCode') || '';

  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);

  // Synchronize dynamic open trigger from parent or quick actions
  useEffect(() => {
    if (isCreateOpenInitial) {
      setIsCreating(true);
    }
  }, [isCreateOpenInitial]);

  type CreateModalView = 'form' | 'range_selector' | 'preview';
  const [createView, setCreateView] = useState<CreateModalView>('form');
  const [copiedQuizId, setCopiedQuizId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Curriculum Data
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(initialCourseSlug || courseSlugParam);

  // Synchronize initialCourseSlug if updated by parent
  useEffect(() => {
    if (initialCourseSlug) {
      setSelectedCourseSlug(initialCourseSlug);
    }
  }, [initialCourseSlug]);
  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(false);
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>('');
  const [selectedLessonCode, setSelectedLessonCode] = useState<string>(lessonCodeParam);

  // Course Range Selector Modal State (Hierarchical Multi-Select)
  const [isRangeModalOpen, setIsRangeModalOpen] = useState(false);
  const [selectedUnitCodes, setSelectedUnitCodes] = useState<string[]>([]);
  const [selectedLessonCodes, setSelectedLessonCodes] = useState<string[]>(lessonCodeParam ? [lessonCodeParam] : []);
  const [scopeSummary, setScopeSummary] = useState<string>('');
  const [selectedLessonsDetails, setSelectedLessonsDetails] = useState<SelectedLessonDetail[]>([]);
  const [importingQuestions, setImportingQuestions] = useState(false);

  // New Quiz Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimit, setTimeLimit] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [isMinisterial, setIsMinisterial] = useState(true);
  const [showAdvancedQuiz, setShowAdvancedQuiz] = useState(false);

  // Test Preview State (IN-MEMORY ONLY: DOES NOT ADD TO DATABASE OR QUIZ LIST)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewQuiz, setPreviewQuiz] = useState<TeacherQuiz | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<TeacherQuizQuestion[]>([]);
  const [previewMode, setPreviewMode] = useState<'practice' | 'exam'>('practice');
  const [previewCurrentIdx, setPreviewCurrentIdx] = useState(0);
  const [previewAnswers, setPreviewAnswers] = useState<Record<number, string>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [selectedQuizForPrint, setSelectedQuizForPrint] = useState<{ quiz: TeacherQuiz; questions: TeacherQuizQuestion[] } | null>(null);
  const [analyticsQuiz, setAnalyticsQuiz] = useState<TeacherQuiz | null>(null);

  // Status Banner State for non-blocking notifications
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const showBanner = (type: 'success' | 'error' | 'info', message: string, durationMs = 4500) => {
    setStatusBanner({ type, message });
    if (durationMs > 0) {
      setTimeout(() => {
        setStatusBanner(prev => (prev?.message === message ? null : prev));
      }, durationMs);
    }
  };

  // Resilient Draft Auto-Save & Recovery State
  const [hasDraftToRestore, setHasDraftToRestore] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);

  // Live countdown timer for ministerial exam simulation preview (with auto cleanup)
  const [previewExamTimeLeft, setPreviewExamTimeLeft] = useState<number>(20 * 60);

  // Quizzes List Interactive Filtering & Search State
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
      is_template: true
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
      is_template: true
    }
  ]);

  // Helper to determine the best default course matching teacher's specialization
  const resolveDefaultCourseSlug = (availableCourses: CourseData[]) => {
    const explicit = initialCourseSlug || courseSlugParam;
    if (explicit) return explicit;
    if (profile?.specialization && availableCourses.length > 0) {
      const stage = profile.stage_tier || (profile.grades_taught?.length ? detectStageFromGrades(profile.grades_taught) : 'secondary');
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

  // Keep course selection aligned with teacher's specialization when not overridden by query or prop
  useEffect(() => {
    const explicitSlug = initialCourseSlug || courseSlugParam;
    if (!explicitSlug && profile?.specialization && courses.length > 0) {
      const stage = profile.stage_tier || (profile.grades_taught?.length ? detectStageFromGrades(profile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        courses,
        profile.specialization,
        stage
      );
      if (assigned.length > 0) {
        const isCurrentInAssigned = assigned.some(
          c => (c.subject_code || c.filename || '').toLowerCase() === selectedCourseSlug.toLowerCase()
        );
        if (!selectedCourseSlug || !isCurrentInAssigned) {
          const firstAssigned = assigned[0].subject_code || assigned[0].filename;
          if (firstAssigned) setSelectedCourseSlug(firstAssigned);
        }
      }
    }
  }, [profile, courses, initialCourseSlug, courseSlugParam]);

  // 1. Check for uncommitted draft in localStorage on initial mount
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
    } catch (e) {
      // Local storage read error ignore
    }
  }, []);

  // 2. Auto-save in-progress draft to localStorage whenever form data changes during creation
  useEffect(() => {
    if (!isCreating) return;
    if (title.trim() || questions.length > 0) {
      try {
        const draftData = {
          title,
          description,
          subject,
          grade,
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
          timestamp: Date.now()
        };
        localStorage.setItem('lms_teacher_quiz_draft', JSON.stringify(draftData));
        setDraftSavedAt(Date.now());
      } catch (e) {
        // Local storage write error ignore
      }
    }
  }, [
    isCreating,
    title,
    description,
    subject,
    grade,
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
    questions
  ]);

  // 3. Countdown timer for exam simulation preview with clean interval teardown
  useEffect(() => {
    let timer: any = null;
    const isExamActive = (createView === 'preview' || isPreviewOpen) && previewMode === 'exam' && !previewSubmitted && previewQuiz;

    if (isExamActive) {
      timer = setInterval(() => {
        setPreviewExamTimeLeft(prev => {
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
  }, [createView, isPreviewOpen, previewMode, previewSubmitted, previewQuiz]);

  // 4. Safe close handler that prompts if uncommitted questions exist
  const handleSafelyCloseCreate = () => {
    if (createView !== 'form') {
      setCreateView('form');
      return;
    }
    if (questions.length > 0 || title.trim() !== '') {
      const confirmLeave = window.confirm('لديك مسودة اختبار قيد الإعداد. هل أنت متأكد من الخروج؟ (مسودتك محفوظة تلقائياً للرجوع إليها لاحقاً)');
      if (!confirmLeave) return;
    }
    setIsCreating(false);
    setCreateView('form');
    onCloseCreate?.();
  };

  // 5. Global Keyboard Escape handler for modal overlays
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
  }, [isCreating, isPreviewOpen, createView, questions.length, title]);

  // 6. Draft Restore & Discard Handlers
  const handleRestoreDraft = () => {
    try {
      const saved = localStorage.getItem('lms_teacher_quiz_draft');
      if (saved) {
        const d = JSON.parse(saved);
        if (d.title !== undefined) setTitle(d.title);
        if (d.description !== undefined) setDescription(d.description);
        if (d.subject) setSubject(d.subject);
        if (d.grade) setGrade(d.grade);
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
        setCreateView('form');
        showBanner('success', 'تمت استعادة مسودة الاختبار بنجاح!');
      }
    } catch (e) {
      showBanner('error', 'تعذر استعادة المسودة.');
    }
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem('lms_teacher_quiz_draft');
      setHasDraftToRestore(false);
      showBanner('info', 'تم إلغاء وحذف المسودة المحفوظة.');
    } catch (e) {}
  };

  // Offline Resilience: Pending Quiz Queue & Online sync listener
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
          } catch (e) {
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
    return () => {
      window.removeEventListener('online', flushPendingQuizzes);
    };
  }, [teacherId, onRefresh]);

  // Sync course slug param if present in URL
  useEffect(() => {
    if (courseSlugParam) {
      setSelectedCourseSlug(courseSlugParam);
    }
    if (lessonCodeParam) {
      setSelectedLessonCode(lessonCodeParam);
    }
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
          // Find matching course in courses list to sync subject and grade
          const matchedCourse = courses.find(c => 
            c.subject_code?.toLowerCase() === selectedCourseSlug.toLowerCase() ||
            c.filename?.toLowerCase() === selectedCourseSlug.toLowerCase()
          );
          if (matchedCourse) {
            if (matchedCourse.subject) setSubject(matchedCourse.subject);
            if (matchedCourse.grade) setGrade(String(matchedCourse.grade));
          } else if (structure.subject) {
            setSubject(structure.subject);
          }

          // If lessonCodeParam is provided, find its unit
          if (lessonCodeParam && structure.units) {
            for (const u of structure.units) {
              const hasLesson = u.lessons?.some(l => l.lesson_code === lessonCodeParam || l.id === lessonCodeParam);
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
    return () => { isMounted = false; };
  }, [selectedCourseSlug, courses]);

  // Derived current units and lessons
  const availableUnits: UnitStructureSummary[] = useMemo(() => {
    return courseStructure?.units || [];
  }, [courseStructure]);

  const availableLessons: LessonStructureSummary[] = useMemo(() => {
    if (!selectedUnitCode) {
      // Return all lessons across units
      return availableUnits.flatMap(u => u.lessons || []);
    }
    const targetUnit = availableUnits.find(u => u.unit_code === selectedUnitCode);
    return targetUnit?.lessons || [];
  }, [availableUnits, selectedUnitCode]);

  const selectedCourse = useMemo(() => {
    return courses.find(c => 
      c.subject_code?.toLowerCase() === selectedCourseSlug.toLowerCase() ||
      c.filename?.toLowerCase() === selectedCourseSlug.toLowerCase()
    );
  }, [courses, selectedCourseSlug]);

  const selectedUnit = useMemo(() => {
    return availableUnits.find(u => u.unit_code === selectedUnitCode);
  }, [availableUnits, selectedUnitCode]);

  const selectedLesson = useMemo(() => {
    return availableLessons.find(l => l.lesson_code === selectedLessonCode || l.id === selectedLessonCode);
  }, [availableLessons, selectedLessonCode]);

  const allCourseLessons: LessonStructureSummary[] = useMemo(() => {
    return availableUnits.flatMap(u => u.lessons || []);
  }, [availableUnits]);

  // Memoized options for SearchableDropdown components
  const courseDropdownOptions: DropdownOption[] = useMemo(() => {
    return courses.map(c => ({
      value: c.subject_code || c.filename,
      label: c.title,
      badge: c.grade ? `الصف ${c.grade}` : c.subject,
      badgeColor: 'purple' as const,
      description: c.subject ? `${c.subject} • ${c.units_count ? `${c.units_count} وحدات` : ''}` : undefined
    }));
  }, [courses]);

  const unitDropdownOptions: DropdownOption[] = useMemo(() => {
    return [
      { value: '', label: '(اختياري) جميع وحدات المقرر / اختبار شامل', badge: 'شامل', badgeColor: 'slate' as const },
      ...availableUnits.map((u, idx) => ({
        value: u.unit_code,
        label: u.unit_name,
        badge: `${u.lessons?.length || 0} دروس`,
        badgeColor: 'blue' as const,
        description: `الوحدة ${idx + 1}`
      }))
    ];
  }, [availableUnits]);

  const lessonDropdownOptions: DropdownOption[] = useMemo(() => {
    return [
      { value: '', label: '(اختياري) اختبار شامل للوحدة', badge: 'شامل', badgeColor: 'slate' as const },
      ...availableLessons.map(l => {
        const parentU = availableUnits.find(u => (u.lessons || []).some(les => les.lesson_code === l.lesson_code));
        return {
          value: l.lesson_code,
          label: l.lesson_name,
          badge: l.start_page ? `ص ${l.start_page}` : undefined,
          badgeColor: 'emerald' as const,
          description: parentU?.unit_name || undefined
        };
      })
    ];
  }, [availableLessons, availableUnits]);

  const allLessonsDropdownOptions: DropdownOption[] = useMemo(() => {
    return availableUnits.flatMap(u =>
      (u.lessons || []).map(l => ({
        value: l.lesson_code,
        label: l.lesson_name,
        badge: u.unit_name || undefined,
        badgeColor: 'purple' as const,
        description: l.start_page ? `الصفحة: ${l.start_page}` : undefined,
        group: u.unit_name
      }))
    );
  }, [availableUnits]);

  const gradeDropdownOptions: DropdownOption[] = useMemo(() => [
    { value: '12', label: 'الصف الثاني عشر (الثالث ثانوي)', badge: 'ثانوي', badgeColor: 'rose' as const },
    { value: '11', label: 'الصف الحادي عشر (الثاني ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
    { value: '10', label: 'الصف العاشر (الأول ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
    { value: '9', label: 'الصف التاسع الأساسي', badge: 'أساسي', badgeColor: 'amber' as const },
    { value: '8', label: 'الصف الثامن', badge: 'أساسي', badgeColor: 'emerald' as const },
    { value: '7', label: 'الصف السابع', badge: 'أساسي', badgeColor: 'blue' as const }
  ], []);

  // Filtered Quizzes calculation for List View
  const filteredQuizzes = useMemo(() => {
    return quizzes.filter(q => {
      // 1. Search Query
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

      // 2. Course Filter
      if (quizCourseFilter !== 'all') {
        const matchesCourse = q.course_slug === quizCourseFilter || q.course_name?.toLowerCase().includes(quizCourseFilter.toLowerCase());
        if (!matchesCourse) return false;
      }

      // 3. Type Filter
      if (quizTypeFilter === 'ministerial') {
        if (!q.is_ministerial_style) return false;
      } else if (quizTypeFilter === 'unit_lesson') {
        if (!q.lesson_code && !q.unit_code && !q.scope_summary) return false;
      }

      return true;
    });
  }, [quizzes, quizListSearch, quizCourseFilter, quizTypeFilter]);

  // Distinct courses present in the teacher's quizzes for easy filter dropdown
  const distinctQuizCourses = useMemo(() => {
    const map = new Map<string, string>();
    quizzes.forEach(q => {
      if (q.course_slug) {
        map.set(q.course_slug, q.course_name || q.course_slug);
      }
    });
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [quizzes]);

  // Handle Range Selection from CourseRangeSelector modal
  const handleRangeApplied = (selection: CourseRangeSelection) => {
    setSelectedCourseSlug(selection.courseSlug);
    setSelectedUnitCodes(selection.selectedUnitCodes);
    setSelectedLessonCodes(selection.selectedLessonCodes);
    setScopeSummary(selection.scopeSummary);
    setSelectedLessonsDetails(selection.selectedLessonsDetails);

    if (selection.selectedLessonCodes.length === 1) {
      setSelectedLessonCode(selection.selectedLessonCodes[0]);
    } else {
      setSelectedLessonCode('');
    }

    if (selection.selectedUnitCodes.length === 1) {
      setSelectedUnitCode(selection.selectedUnitCodes[0]);
    } else {
      setSelectedUnitCode('');
    }

    // Auto set title if title is empty
    if (!title.trim() && selection.scopeSummary) {
      setTitle(`اختبار تقويمي: ${selection.scopeSummary}`);
    }
  };

  const handleRemoveLessonFromRange = (lCode: string) => {
    const nextLessonCodes = selectedLessonCodes.filter(c => c !== lCode);
    setSelectedLessonCodes(nextLessonCodes);
    setSelectedLessonsDetails(prev => prev.filter(item => item.lesson_code !== lCode));

    // Recheck unit codes
    const nextUnitCodes: string[] = [];
    availableUnits.forEach(u => {
      const uLessonCodes = (u.lessons || []).map(l => l.lesson_code);
      if (uLessonCodes.length > 0 && uLessonCodes.every(c => nextLessonCodes.includes(c))) {
        nextUnitCodes.push(u.unit_code);
      }
    });
    setSelectedUnitCodes(nextUnitCodes);

    if (nextLessonCodes.length === 0) {
      setScopeSummary('');
    } else {
      setScopeSummary(`${nextLessonCodes.length} دروس مختارة`);
    }
  };

  // Import curriculum questions from the selected lessons
  const handleImportCurriculumQuestions = async () => {
    if (selectedLessonCodes.length === 0) {
      showBanner('error', 'يرجى تحديد نطاق الدروس أولاً عبر محدد النطاق.');
      return;
    }
    setImportingQuestions(true);
    try {
      const results = await Promise.allSettled(
        selectedLessonCodes.map(lCode =>
          fetchLessonData(lCode, {
            course_slug: selectedCourseSlug,
            subject_code: selectedCourseSlug
          })
        )
      );

      const imported: TeacherQuizQuestion[] = [];
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          const lessonData = res.value;
          const lCode = selectedLessonCodes[idx];
          const qs = [
            ...(lessonData.questions || []),
            ...((lessonData.test as any)?.questions || [])
          ];

          for (const rawQ of qs) {
            const qText = rawQ.question || rawQ.question_text || rawQ.text;
            if (!qText) continue;
            const qOpts: string[] = Array.isArray(rawQ.options) ? [...rawQ.options] : [];
            const isTF = rawQ.type === 'true_false' || (qOpts.length === 2 && (qOpts[0] === 'صح' || qOpts[1] === 'خطأ'));

            let finalOpts: string[];
            if (isTF) {
              finalOpts = ['صح', 'خطأ'];
            } else {
              finalOpts = [...qOpts];
              while (finalOpts.length < 4) {
                finalOpts.push('');
              }
            }

            const correctAns = rawQ.correct_answer !== undefined 
              ? (typeof rawQ.correct_answer === 'number' && finalOpts[rawQ.correct_answer] ? finalOpts[rawQ.correct_answer] : String(rawQ.correct_answer))
              : (rawQ.answer || '');

            const matchedDetail = selectedLessonsDetails.find(d => d.lesson_code === lCode);
            const matchedUnit = availableUnits.find(u => (u.lessons || []).some(l => l.lesson_code === lCode));
            const matchedLesson = (matchedUnit?.lessons || []).find(l => l.lesson_code === lCode);

            imported.push({
              question_text: qText,
              question_type: isTF ? 'true_false' : 'multiple_choice',
              options: finalOpts,
              correct_answer: correctAns,
              explanation: rawQ.explanation || '',
              feedback: rawQ.feedback || `سؤال وزاري من درس: ${lessonData.lesson_name || lCode}`,
              difficulty: rawQ.difficulty || 'medium',
              points: rawQ.points || (rawQ.difficulty === 'hard' ? 3 : 2),
              is_template: false,
              unit_code: matchedDetail?.unit_code || matchedUnit?.unit_code,
              unit_name: matchedDetail?.unit_name || matchedUnit?.unit_name,
              lesson_code: lCode,
              lesson_name: matchedDetail?.lesson_name || lessonData.lesson_name || matchedLesson?.lesson_name || lCode
            });
          }
        } else {
          console.warn('Could not fetch questions for lesson:', selectedLessonCodes[idx], res.reason);
        }
      });

      // Fallback: Query Supabase official questions bank (variant: 'official' or ministerial quizzes)
      if (imported.length < 3) {
        try {
          // 1. Query activities where data->>variant = 'official'
          const { data: officialActivities } = await supabase
            .from('activities')
            .select('id, data, parent_type, parent_id')
            .eq('data->>variant', 'official')
            .limit(20);

          let officialQuizIds: string[] = [];
          if (officialActivities && officialActivities.length > 0) {
            officialQuizIds = officialActivities
              .map(a => a.data?.quiz_id)
              .filter(Boolean);
          }

          // 2. Query quizzes table for ministerial quizzes or course matches
          const { data: dbQuizzes } = await supabase
            .from('quizzes')
            .select('quiz_id, quiz_title, course_slug, unit_code, lesson_code, is_ministerial_style, quiz_questions(*)')
            .or(`course_slug.eq.${selectedCourseSlug || ''},is_ministerial_style.eq.true`)
            .limit(10);

          const candidateQuestions: any[] = [];

          if (dbQuizzes && dbQuizzes.length > 0) {
            for (const qz of dbQuizzes) {
              const matchesCourse = !qz.course_slug || qz.course_slug === selectedCourseSlug;
              const matchesLesson = !qz.lesson_code || selectedLessonCodes.includes(qz.lesson_code);
              const matchesUnit = !qz.unit_code || selectedUnitCodes.includes(qz.unit_code);

              if (matchesCourse || matchesLesson || matchesUnit) {
                if (Array.isArray(qz.quiz_questions)) {
                  for (const qq of qz.quiz_questions) {
                    candidateQuestions.push({
                      ...qq,
                      quiz_title: qz.quiz_title,
                      unit_code: qz.unit_code,
                      lesson_code: qz.lesson_code
                    });
                  }
                }
              }
            }
          }

          if (officialQuizIds.length > 0) {
            const { data: actQuestions } = await supabase
              .from('quiz_questions')
              .select('*')
              .in('quiz_id', officialQuizIds)
              .limit(50);

            if (actQuestions && actQuestions.length > 0) {
              for (const qq of actQuestions) {
                candidateQuestions.push({
                  ...qq,
                  quiz_title: 'بنك الأسئلة الوزاري الرسمي'
                });
              }
            }
          }

          // Convert candidate questions to TeacherQuizQuestion
          for (const rawQ of candidateQuestions) {
            const qText = (rawQ.question_text || rawQ.question || rawQ.text || '').trim();
            if (!qText) continue;

            if (imported.some(im => im.question_text.trim() === qText)) continue;

            let qOpts: string[] = [];
            if (Array.isArray(rawQ.options)) {
              qOpts = rawQ.options;
            } else if (typeof rawQ.options === 'string') {
              try { qOpts = JSON.parse(rawQ.options); } catch (e) { qOpts = []; }
            }

            const isTF = rawQ.question_type === 'true_false' || 
                         rawQ.type === 'true_false' || 
                         (qOpts.length === 2 && (qOpts.includes('صح') || qOpts.includes('صحيح') || qOpts.includes('خطأ')));

            let finalOpts: string[];
            if (isTF) {
              finalOpts = ['صح', 'خطأ'];
            } else {
              finalOpts = [...qOpts];
              while (finalOpts.length < 4) {
                finalOpts.push('');
              }
            }

            const correctAns = rawQ.correct_answer !== undefined 
              ? String(rawQ.correct_answer)
              : (rawQ.answer ? String(rawQ.answer) : '');

            imported.push({
              question_text: qText,
              question_type: isTF ? 'true_false' : 'multiple_choice',
              options: finalOpts,
              correct_answer: correctAns,
              explanation: rawQ.explanation || '',
              feedback: rawQ.feedback || `سؤال وزاري معتمد (${rawQ.quiz_title || 'بنك الأسئلة الرسمي'}) 🇾🇪`,
              difficulty: rawQ.difficulty || 'medium',
              points: rawQ.points || 2,
              is_template: false,
              unit_code: rawQ.unit_code || selectedUnitCodes[0],
              lesson_code: rawQ.lesson_code || selectedLessonCodes[0],
              lesson_name: selectedLessonsDetails[0]?.lesson_name
            });
          }
        } catch (supabaseErr) {
          console.warn('Graceful fallback: Supabase official questions query skipped or failed:', supabaseErr);
        }
      }

      if (imported.length === 0) {
        showBanner('info', 'لم يتم العثور على بنك أسئلة رسمي محفوظ للدروس المحددة حالياً. يمكنك إضافة الأسئلة يدوياً.');
      } else {
        setQuestions(prev => {
          // Remove default sample template questions cleanly without brittle string matching
          const existingReal = prev.filter(q => !q.is_template && q.question_text.trim());
          return [...existingReal, ...imported];
        });
        if (!title.trim()) {
          handleAutoSuggestTitle();
        }
        showBanner('success', `تم استيراد ${imported.length} سؤال بنجاح من المنهاج وبنك الأسئلة الوزاري! ✨`);
      }
    } catch (err) {
      console.error('Import curriculum questions error:', err);
      showBanner('error', 'حدث خطأ أثناء استيراد الأسئلة.');
    } finally {
      setImportingQuestions(false);
    }
  };

  // Suggest title based on linked scope, lesson or unit
  const handleAutoSuggestTitle = () => {
    if (scopeSummary) {
      if (allCourseLessons.length > 0 && selectedLessonCodes.length === allCourseLessons.length) {
        setTitle(`اختبار وزاري شامل لمقرر ${selectedCourse?.title || subject}`);
      } else if (selectedUnitCodes.length === 1 && selectedLessonCodes.length > 1) {
        const u = availableUnits.find(unit => unit.unit_code === selectedUnitCodes[0]);
        setTitle(`اختبار شامل: ${u?.unit_name || 'الوحدة'} (${selectedLessonCodes.length} دروس)`);
      } else if (selectedLessonCodes.length === 1) {
        const l = allCourseLessons.find(les => les.lesson_code === selectedLessonCodes[0]);
        setTitle(`اختبار تقويمي مؤتمت: ${l?.lesson_name || selectedLessonCodes[0]}`);
      } else {
        setTitle(`اختبار دوري مؤتمت: ${scopeSummary}`);
      }
    } else if (selectedLesson) {
      setTitle(`اختبار تقويمي مؤتمت: ${selectedLesson.lesson_name}`);
    } else if (selectedUnit) {
      setTitle(`اختبار الوحدة الشامل: ${selectedUnit.unit_name}`);
    } else if (selectedCourse) {
      setTitle(`اختبار شامل في مادة ${selectedCourse.title || subject}`);
    } else {
      setTitle(`اختبار تقويمي وزاري في مادة ${subject}`);
    }
  };

  const handleAddQuestion = () => {
    setQuestions(prev => [
      ...prev,
      {
        question_text: '',
        question_type: 'multiple_choice',
        difficulty: 'medium',
        options: ['', '', '', ''],
        correct_answer: '',
        explanation: '',
        feedback: '',
        points: 2
      }
    ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    setQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateQuestion = (idx: number, field: keyof TeacherQuizQuestion, val: any) => {
    setQuestions(prev => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  const handleQuestionTypeChange = (idx: number, newType: 'multiple_choice' | 'true_false') => {
    setQuestions(prev => {
      const copy = [...prev];
      const q = { ...copy[idx] };
      q.question_type = newType;
      if (newType === 'true_false') {
        q.options = ['صح', 'خطأ'];
        if (q.correct_answer !== 'صح' && q.correct_answer !== 'خطأ') {
          q.correct_answer = 'صح';
        }
        if (!q.points || q.points > 2) q.points = 1;
      } else {
        if (!q.options || q.options.length !== 4 || (q.options[0] === 'صح' && q.options[1] === 'خطأ')) {
          q.options = ['', '', '', ''];
        }
        if (q.correct_answer === 'صح' || q.correct_answer === 'خطأ') {
          q.correct_answer = '';
        }
        if (!q.points || q.points < 2) q.points = 2;
      }
      copy[idx] = q;
      return copy;
    });
  };

  const handleQuestionDifficultyChange = (idx: number, diff: 'easy' | 'medium' | 'hard') => {
    setQuestions(prev => {
      const copy = [...prev];
      const q = { ...copy[idx] };
      q.difficulty = diff;
      q.points = diff === 'easy' ? 1 : diff === 'medium' ? 2 : 3;
      copy[idx] = q;
      return copy;
    });
  };

  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setQuestions(prev => {
      const copy = [...prev];
      const opts = [...copy[qIdx].options];
      const prevOptVal = opts[optIdx];
      opts[optIdx] = val;
      copy[qIdx].options = opts;
      if (copy[qIdx].correct_answer === prevOptVal && prevOptVal !== '') {
        copy[qIdx].correct_answer = val;
      }
      return copy;
    });
  };

  // OPEN IN-MEMORY TEST PREVIEW (WITHOUT ADDING OR SAVING TO DATABASE)
  const handleOpenDraftPreview = () => {
    if (questions.length === 0) {
      showBanner('error', 'يرجى إضافة سؤال واحد على الأقل لمعاينة ومراجعة الاختبار.');
      return;
    }

    const targetType = selectedLessonCodes.length === 1 || selectedLessonCode
      ? 'lesson'
      : selectedUnitCodes.length === 1 || selectedUnitCode
      ? 'unit'
      : selectedCourseSlug
      ? 'course'
      : 'general';

    const draftQuiz: TeacherQuiz = {
      id: 'draft-preview',
      teacher_id: teacherId,
      title: title.trim() || 'معاينة الاختبار المؤتمت (مسودة)',
      description: description.trim(),
      subject,
      grade,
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
      questions
    };

    setPreviewQuiz(draftQuiz);
    setPreviewQuestions(questions);
    setPreviewCurrentIdx(0);
    setPreviewAnswers({});
    setPreviewSubmitted(false);
    setPreviewMode('practice');
    setPreviewExamTimeLeft((timeLimit || 20) * 60);
    setCreateView('preview');
  };

  // OPEN PREVIEW FOR SAVED QUIZ
  const handleOpenSavedQuizPreview = (quiz: TeacherQuiz) => {
    setPreviewQuiz(quiz);
    setPreviewQuestions(quiz.questions || []);
    setPreviewCurrentIdx(0);
    setPreviewAnswers({});
    setPreviewSubmitted(false);
    setPreviewMode('practice');
    setPreviewExamTimeLeft((quiz.time_limit_minutes || 20) * 60);
    setIsPreviewOpen(true);
  };

  const handlePrintQuiz = (quiz: TeacherQuiz, qs?: TeacherQuizQuestion[]) => {
    setSelectedQuizForPrint({ quiz, questions: qs || quiz.questions || [] });
    document.body.classList.add('printing-moe-quiz');

    const handleAfterPrint = () => {
      document.body.classList.remove('printing-moe-quiz');
      setSelectedQuizForPrint(null);
      window.removeEventListener('afterprint', handleAfterPrint);
    };

    window.addEventListener('afterprint', handleAfterPrint);

    setTimeout(() => {
      window.print();
      // Fallback cleanup if afterprint is cancelled or not fired
      setTimeout(() => {
        document.body.classList.remove('printing-moe-quiz');
        setSelectedQuizForPrint(null);
      }, 3000);
    }, 400);
  };

  const handleSaveQuiz = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!title.trim()) {
      showBanner('error', 'يرجى إدخال عنوان الاختبار.');
      return;
    }
    if (questions.length === 0) {
      showBanner('error', 'يرجى إضافة سؤال واحد على الأقل.');
      return;
    }

    // Verify all questions have text and a chosen correct answer
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        showBanner('error', `يرجى كتابة نص السؤال رقم ${i + 1}.`);
        return;
      }
      if (!q.correct_answer.trim()) {
        showBanner('error', `يرجى تحديد الإجابة النموذجية الصحيحة للسؤال رقم ${i + 1}.`);
        return;
      }
      if (q.question_type === 'multiple_choice') {
        const emptyOpt = q.options.some(opt => !opt.trim());
        if (emptyOpt) {
          showBanner('error', `يرجى كتابة جميع الخيارات الأربعة للسؤال رقم ${i + 1}.`);
          return;
        }
      }
    }

    const targetType = selectedLessonCodes.length === 1 || selectedLessonCode
      ? 'lesson'
      : selectedUnitCodes.length === 1 || selectedUnitCode
      ? 'unit'
      : selectedCourseSlug
      ? 'course'
      : 'general';

    setSaving(true);
    try {
      await teacherService.createQuiz(teacherId, {
        title: title.trim(),
        description: description.trim(),
        subject,
        grade,
        target_type: targetType,
        target_id: selectedLessonCode || (selectedLessonCodes.length === 1 ? selectedLessonCodes[0] : undefined) || selectedUnitCode || (selectedUnitCodes.length === 1 ? selectedUnitCodes[0] : undefined) || selectedCourseSlug || undefined,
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
        questions
      });

      showBanner('success', 'تم حفظ ونشر الاختبار بنجاح!');
      setIsCreating(false);
      setCreateView('form');
      onCloseCreate?.();
      try {
        localStorage.removeItem('lms_teacher_quiz_draft');
        setHasDraftToRestore(false);
      } catch (e) {}
      onRefresh();
      // Reset form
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
        queue.push({
          teacherId,
          payload: {
            title: title.trim(),
            description: description.trim(),
            subject,
            grade,
            target_type: targetType,
            target_id: selectedLessonCode || (selectedLessonCodes.length === 1 ? selectedLessonCodes[0] : undefined) || selectedUnitCode || (selectedUnitCodes.length === 1 ? selectedUnitCodes[0] : undefined) || selectedCourseSlug || undefined,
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
            questions
          },
          savedAt: Date.now()
        });
        localStorage.setItem('lms_pending_quiz_queue', JSON.stringify(queue));
        showBanner('info', 'تم حفظ الاختبار محلياً في طابور المزامنة، وسيتم رفعه تلقائياً فور عودة الاتصال 📶');
        setIsCreating(false);
        setCreateView('form');
        onCloseCreate?.();
      } catch (queueErr) {
        showBanner('error', 'حدث خطأ أثناء الحفظ.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (confirm('هل أنت متأكد من رغبتك في حذف هذا الاختبار؟')) {
      await teacherService.deleteQuiz(teacherId, id);
      onRefresh();
    }
  };

  const getQuizShareUrl = (quizId: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    // Public quiz runner: stores the attempt for registered students AND guests.
    return `${origin}/quiz/${quizId}`;
  };

  const handleCopyLink = async (quiz: TeacherQuiz) => {
    const url = getQuizShareUrl(quiz.id);
    const copied = await copyTextToClipboard(url);
    if (!copied) {
      showBanner('error', 'تعذر نسخ رابط الاختبار تلقائياً، يرجى نسخه يدوياً');
      return;
    }
    setCopiedQuizId(quiz.id);
    showBanner('success', 'تم نسخ رابط الاختبار ✅ يمكنك إرساله الآن لطلابك على واتساب أو تيليجرام');
    setTimeout(() => {
      setCopiedQuizId((prev) => (prev === quiz.id ? null : prev));
    }, 2500);
  };

  const handleWhatsAppShare = (quiz: TeacherQuiz) => {
    const url = getQuizShareUrl(quiz.id);
    const message = `✨ اختبار تجريبي تفاعلي مؤتمت في مادة ${quiz.subject} (الصف ${quiz.grade}):\n"${quiz.title}"\nأجب عن الأسئلة واحصل على درجتك والتفسير النموذجي فوراً عبر منصة مدرستي الذكية:\n${url}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const mcqLetters = ['أ', 'ب', 'ج', 'د'];

  // Calculate score in preview mode
  const previewScore = useMemo(() => {
    let earned = 0;
    previewQuestions.forEach((q, idx) => {
      if (previewAnswers[idx] && previewAnswers[idx] === q.correct_answer) {
        earned += (q.points || 1);
      }
    });
    return earned;
  }, [previewQuestions, previewAnswers]);

  const previewTotalPossible = useMemo(() => {
    return previewQuestions.reduce((sum, q) => sum + (q.points || 1), 0);
  }, [previewQuestions]);

  const previewPercentage = previewTotalPossible > 0 ? Math.round((previewScore / previewTotalPossible) * 100) : 0;
  const previewPassed = previewPercentage >= (previewQuiz?.passing_score || 70);

  const renderPreviewContent = (onClose: () => void, isDraft: boolean) => {
    if (!previewQuiz) return null;
    return (
      <div className="space-y-4 text-right flex flex-col justify-between overflow-hidden min-h-[400px]">
        {/* Preview Header */}
        <div className="pb-3 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 sm:px-3 sm:py-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 min-h-[40px]"
              title={isDraft ? 'العودة إلى محرر الأسئلة' : 'إغلاق المعاينة'}
            >
              {isDraft ? (
                <>
                  <ChevronRight className="w-4 h-4" />
                  <span className="text-xs font-bold hidden sm:inline">العودة للتعديل</span>
                </>
              ) : (
                <X className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handlePrintQuiz(previewQuiz, previewQuestions)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-blue-300 hover:text-white rounded-xl transition-colors cursor-pointer flex items-center gap-1 min-h-[40px]"
              title="طباعة نموذج الاختبار A4"
            >
              <Printer className="w-4 h-4" />
              <span className="text-xs font-bold hidden sm:inline">طباعة A4</span>
            </button>
            {isDraft && (
              <button
                type="button"
                onClick={() => handleSaveQuiz()}
                disabled={saving}
                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[40px]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر الاختبار الآن ✓'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-right">
            <div>
              <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5 justify-end">
                <span>{isDraft ? 'مراجعة ومعاينة الاختبار كطالب' : 'معاينة الاختبار كطالب'}</span>
                <span className="text-xs bg-purple-500/20 text-purple-200 border border-purple-500/30 px-2 py-0.5 rounded-full font-bold">
                  {isDraft ? 'مسودة قيد الإعداد 🛡️' : 'اختبار محفوظ 📄'}
                </span>
              </h3>
              <p className="text-xs text-slate-300 font-medium">
                {previewQuiz.subject} • الصف {previewQuiz.grade} • زمن الاختبار: {previewQuiz.time_limit_minutes || 20} دقيقة
              </p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
              <Eye className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* In-Memory Test Preview Guidance Banner (Does NOT add to database) */}
        <div className="bg-purple-950/40 border border-purple-500/30 rounded-2xl p-2.5 sm:p-3 text-xs text-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
            <span className="font-semibold">
              {isDraft
                ? 'معاينة تجريبية تفاعلية للمسودة — اختبر الأسئلة وتأكد من صحة الإجابات. الاختبار غير مضاف لقاعدة البيانات حتى تنقر على "حفظ ونشر الاختبار الآن".'
                : 'معاينة تجريبية تفاعلية للاختبار كطالب — تمكنك من تجربة الأسئلة والمؤقت دون تسجيل أي نتيجة في سجل الدرجات.'}
            </span>
          </div>
          {isDraft && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 bg-purple-600/40 hover:bg-purple-600/60 text-purple-200 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 min-h-[36px]"
            >
              العودة للتعديل ✏️
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="py-2.5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setPreviewMode('practice');
                setPreviewSubmitted(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer min-h-[36px] ${
                previewMode === 'practice'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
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
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer min-h-[36px] ${
                previewMode === 'exam'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              محاكاة وزارية مؤتمتة ⏱️
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {previewMode === 'exam' && !previewSubmitted && (
              <div 
                className={`px-2.5 py-1 rounded-xl border text-xs font-mono font-black flex items-center gap-1.5 transition-colors ${
                  previewExamTimeLeft < 300 
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse' 
                    : 'bg-slate-950 text-purple-300 border-purple-500/30'
                }`}
                title="الزمن المتبقي للاختبار"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatExamTimer(previewExamTimeLeft)}</span>
              </div>
            )}
            <div className="text-xs font-bold text-slate-300">
              السؤال {previewCurrentIdx + 1} من {previewQuestions.length}
            </div>
          </div>
        </div>

        {/* Question Body / Exam Result */}
        <div className="flex-1 overflow-y-auto py-3 space-y-4 pr-1 max-h-[55vh]">
          {previewMode === 'exam' && previewSubmitted ? (
            <div className="space-y-4">
              <div className="p-6 bg-slate-950 rounded-3xl border border-purple-500/40 space-y-4 text-center">
                <div className="w-14 h-14 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-2xl mx-auto">
                  {previewPassed ? <GraduationCap size={28} className="text-amber-400" /> : <BookOpen size={28} className="text-sky-400" />}
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-white">نتيجة الاختبار التجريبي المؤتمت</h4>
                  <p className="text-xs text-slate-300 mt-1 font-medium">محاكاة وزارية تجريبية غير مسجلة في سجل الدرجات</p>
                </div>

                <div className="flex items-center justify-center gap-6 py-3 border-y border-slate-800">
                  <div>
                    <div className="text-3xl font-black text-emerald-400">{previewPercentage}%</div>
                    <div className="text-xs text-slate-300 font-medium">النسبة المئوية</div>
                  </div>
                  <div className="border-r border-slate-800 pr-6">
                    <div className="text-3xl font-black text-white">{previewScore} / {previewTotalPossible}</div>
                    <div className="text-xs text-slate-300 font-medium">الدرجة المحققة</div>
                  </div>
                </div>

                <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-black ${
                  previewPassed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}>
                  {previewPassed ? 'ناجح بتفوق ومستوفٍ لنسبة الاجتياز' : 'بحاجة إلى مراجعة إضافية للمفاهيم'}
                </span>
              </div>

              {/* Question breakdown review list */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold text-slate-300">مراجعة إجاباتك على الأسئلة:</h5>
                {previewQuestions.map((q, qIdx) => {
                  const userAns = previewAnswers[qIdx];
                  const isAnsCorrect = userAns === q.correct_answer;
                  return (
                    <div key={qIdx} className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                      isAnsCorrect ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-rose-950/20 border-rose-500/30'
                    }`}>
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-white">س {qIdx + 1}: {q.question_text}</span>
                        <span className={isAnsCorrect ? 'text-emerald-400' : 'text-rose-400'}>
                          {isAnsCorrect ? `+${q.points || 1}` : '0'} درجات
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-300">إجابتك: <strong className={isAnsCorrect ? 'text-emerald-300' : 'text-rose-300'}>{userAns || 'لم تتم الإجابة'}</strong></span>
                        {!isAnsCorrect && (
                          <span className="text-slate-300">الإجابة الصحيحة: <strong className="text-emerald-300">{q.correct_answer}</strong></span>
                        )}
                      </div>
                      {q.explanation && (
                        <p className="text-xs text-slate-300 border-t border-slate-800 pt-1">
                          <span className="text-amber-300 font-bold ml-1">تفسير الحل:</span>
                          {q.explanation}
                        </p>
                      )}
                      {(q.lesson_name || q.unit_name) && (
                        <div className="text-[10px] text-blue-300 flex items-center gap-1 font-semibold pt-0.5">
                          <BookOpen className="w-3 h-3 text-blue-400" />
                          <span>المرجع المنهاجي: {q.lesson_name ? `درس ${q.lesson_name}` : `وحدة ${q.unit_name}`}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            previewQuestions.length > 0 && (() => {
            const q = previewQuestions[previewCurrentIdx];
            const chosenAnswer = previewAnswers[previewCurrentIdx];
            const hasAnswered = !!chosenAnswer;
            const isCorrect = chosenAnswer === q.correct_answer;

            return (
              <div className="space-y-4">
                {/* Question Text Box */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl">
                  <div className="flex items-start justify-between gap-2 mb-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/20 dark:border-purple-500/30">
                        سؤال ({previewCurrentIdx + 1}) • {q.points || 1} درجات
                      </span>
                      {(q.lesson_name || q.unit_name) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/20 dark:border-blue-500/30 flex items-center gap-1">
                          📖 {q.lesson_name ? `الدرس: ${q.lesson_name}` : `الوحدة: ${q.unit_name}`}
                        </span>
                      )}
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      q.difficulty === 'easy' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : q.difficulty === 'hard' ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20' : 'bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/20'
                    }`}>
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
                      {['صح', 'خطأ'].map(opt => {
                        const isSelected = chosenAnswer === opt;
                        const isOptCorrect = opt === q.correct_answer;
                        let borderClass = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';

                        if (previewMode === 'practice' && hasAnswered) {
                          if (isOptCorrect) borderClass = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30';
                          else if (isSelected && !isOptCorrect) borderClass = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/30';
                        } else if (isSelected) {
                          borderClass = 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 ring-2 ring-purple-500/30';
                        }

                        return (
                          <button
                            type="button"
                            key={opt}
                            onClick={() => {
                              setPreviewAnswers(prev => ({ ...prev, [previewCurrentIdx]: opt }));
                            }}
                            className={`p-4 rounded-2xl border-2 font-black text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${borderClass}`}
                          >
                            <span>{opt}</span>
                            {previewMode === 'practice' && hasAnswered && isOptCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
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
                        let borderClass = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';

                        if (previewMode === 'practice' && hasAnswered) {
                          if (isOptCorrect) borderClass = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30';
                          else if (isSelected && !isOptCorrect) borderClass = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/30';
                        } else if (isSelected) {
                          borderClass = 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 ring-2 ring-purple-500/30';
                        }

                        return (
                          <button
                            type="button"
                            key={oIdx}
                            onClick={() => {
                              setPreviewAnswers(prev => ({ ...prev, [previewCurrentIdx]: opt }));
                            }}
                            className={`p-3 rounded-2xl border text-right transition-all flex items-center gap-2.5 cursor-pointer shadow-xs ${borderClass}`}
                          >
                            <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-black shrink-0">
                              {letter}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold flex-1 leading-snug">{opt}</span>
                            {previewMode === 'practice' && hasAnswered && isOptCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Instant Practice Feedback Reveal */}
                {previewMode === 'practice' && hasAnswered && (
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isCorrect ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200' : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                  }`}>
                    <div className="flex items-center gap-2 font-black text-xs sm:text-sm">
                      {isCorrect ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-emerald-400" />
                          <span>إجابة صحيحة وممتازة! (+{q.points || 1} درجات)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-400" />
                          <span>إجابة غير صحيحة، الإجابة النموذجية هي: ({q.correct_answer})</span>
                        </>
                      )}
                    </div>

                    {q.explanation && (
                      <p className="text-[11px] text-slate-300 pt-1 leading-relaxed border-t border-white/10">
                        <strong className="text-amber-300 ml-1">تفسير الحل:</strong>
                        {q.explanation}
                      </p>
                    )}

                    {q.feedback && (
                      <p className="text-[11px] text-purple-300 pt-0.5 leading-relaxed">
                        <strong className="text-purple-400 ml-1">توجيه وزاري:</strong>
                        {q.feedback}
                      </p>
                    )}

                    {q.lesson_name && !isCorrect && (
                      <div className="p-2.5 bg-blue-950/40 border border-blue-500/30 rounded-xl text-[11px] text-blue-300 flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>توجيه تحسين المستوى: يُنصح بمراجعة درس <strong>{q.lesson_name}</strong> في المقرر المدرسي.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()
        )}
        </div>

        {/* Preview Footer / Navigation Dots */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0 gap-2">
          {previewMode === 'exam' && previewSubmitted ? (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => {
                  setPreviewAnswers({});
                  setPreviewCurrentIdx(0);
                  setPreviewSubmitted(false);
                }}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة الاختبار التجريبي 🔄</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  {isDraft ? 'العودة للتعديل ✏️' : 'إنهاء المعاينة'}
                </button>
                {isDraft && (
                  <button
                    type="button"
                    onClick={() => handleSaveQuiz()}
                    disabled={saving}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all cursor-pointer disabled:opacity-50"
                  >
                    حفظ ونشر الاختبار الآن ✓
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={previewCurrentIdx === 0}
                onClick={() => setPreviewCurrentIdx(prev => Math.max(0, prev - 1))}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </button>

              {/* Progress Indicators */}
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-[200px] sm:max-w-xs scrollbar-none px-1">
                {previewQuestions.map((_, dotIdx) => {
                  const isAnswered = !!previewAnswers[dotIdx];
                  const isCurrent = dotIdx === previewCurrentIdx;
                  return (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => setPreviewCurrentIdx(dotIdx)}
                      className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-purple-600 text-white ring-2 ring-purple-400'
                          : isAnswered
                          ? 'bg-emerald-600/40 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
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
                  onClick={() => setPreviewCurrentIdx(prev => Math.min(previewQuestions.length - 1, prev + 1))}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              ) : previewMode === 'exam' && !previewSubmitted ? (
                <button
                  type="button"
                  onClick={() => setPreviewSubmitted(true)}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-colors cursor-pointer"
                >
                  تسليم الاختبار 🏁
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  {isDraft ? 'العودة للتعديل ✏️' : 'إنهاء المعاينة'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-4 sm:space-y-6 ${isMobileApp() ? 'pb-6 md:pb-12' : 'pb-28 md:pb-12'}`} dir="rtl">
      {/* Official MoE Quiz Paper Printable Portal */}
      <PrintableQuizPaper quiz={selectedQuizForPrint?.quiz || null} questions={selectedQuizForPrint?.questions} />

      {/* Course Range Selector Modal (Hierarchical Multi-Select) */}
      <CourseRangeSelector
        isOpen={isRangeModalOpen}
        onClose={() => setIsRangeModalOpen(false)}
        courses={courses}
        initialCourseSlug={selectedCourseSlug}
        initialSelectedUnitCodes={selectedUnitCodes}
        initialSelectedLessonCodes={selectedLessonCodes}
        onApplyRange={handleRangeApplied}
        teacherProfile={profile}
      />

      {/* Top Banner & Action */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-row items-center justify-between gap-2.5 sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
            <Sparkles className="w-5 h-5 text-purple-500 dark:text-purple-400 shrink-0" />
            <span>استوديو الاختبارات والأتمتة</span>
          </h2>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-3.5 sm:px-5 py-2 sm:py-3 min-h-[40px] sm:min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl sm:rounded-2xl text-xs md:text-sm font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer shrink-0 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>+ اختبار جديد</span>
        </button>
      </div>

      {/* Saved Draft Alert Badge on main tab */}
      {hasDraftToRestore && !isCreating && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-300 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">لديك مسودة اختبار قيد الإعداد غير منشورة</div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300/80">يمكنك استكمال تحريرها والربط بالمنهاج أو حذفها نهائياً.</div>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="flex-1 sm:flex-initial px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استكمال المسودة</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300 font-bold rounded-xl text-xs transition-colors cursor-pointer min-h-[40px] border border-slate-200 dark:border-slate-700"
              title="حذف المسودة"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top Status Banner */}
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
              className="p-1 hover:bg-black/20 rounded-lg text-current cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* QUIZZES FILTER & SEARCH BAR */}
      {quizzes.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quizListSearch}
              onChange={(e) => setQuizListSearch(e.target.value)}
              placeholder="ابحث بعنوان الاختبار، المادة، اسم الوحدة، أو الدرس المنهاجي..."
              className="w-full pl-9 pr-9 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/30"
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
            {/* Course Filter Dropdown */}
            {distinctQuizCourses.length > 0 && (
              <select
                value={quizCourseFilter}
                onChange={(e) => setQuizCourseFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/30 cursor-pointer min-h-[38px]"
              >
                <option value="all">جميع المقررات ({quizzes.length})</option>
                {distinctQuizCourses.map(c => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            )}

            {/* Scope Filter Pills */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                onClick={() => setQuizTypeFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${quizTypeFilter === 'all' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                الكل ({quizzes.length})
              </button>
              <button
                type="button"
                onClick={() => setQuizTypeFilter('ministerial')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${quizTypeFilter === 'ministerial' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                أتمتة وزارية
              </button>
              <button
                type="button"
                onClick={() => setQuizTypeFilter('unit_lesson')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${quizTypeFilter === 'unit_lesson' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                وحدات ودروس
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUIZZES LIST */}
      {quizzes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 md:p-14 text-center space-y-3 shadow-sm">
          <BookOpen className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm md:text-base">لا توجد اختبارات منشورة بعد</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            ابدأ بإنشاء أول اختبار مؤتمت واربطه بدرس أو وحدة من المنهج وشاركه مع طلابك لكسب تقييمات ومتابعين.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-5 py-2.5 bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-500 transition-colors shadow-md"
          >
            إنشاء أول اختبار الآن
          </button>
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-3 shadow-sm">
          <Search className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm md:text-base">لا توجد اختبارات مطابقة لبحثك</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            لم نجد اختبارات مطابقة لشروط التصفية الحالية. جرب تغيير كلمات البحث أو إعادة ضبط خيارات التصفية.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuizListSearch('');
              setQuizCourseFilter('all');
              setQuizTypeFilter('all');
            }}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-purple-600 dark:text-purple-400 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط خيارات البحث والتصفية ↺
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {filteredQuizzes.map(quiz => {
            const totalPoints = quiz.questions?.reduce((sum, q) => sum + (q.points || 1), 0) || (quiz.questions?.length || 0) * 2;

            return (
              <div
                key={quiz.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-sm transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                        {quiz.subject} • الصف {quiz.grade}
                      </span>

                      {quiz.is_ministerial_style && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 flex items-center gap-1">
                          🇾🇪 أتمتة وزارية
                        </span>
                      )}

                      {quiz.scope_summary ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 flex items-center gap-1" title={quiz.scope_summary}>
                          نطاق: {quiz.scope_summary}
                        </span>
                      ) : quiz.lesson_name ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20 flex items-center gap-1">
                          درس: {quiz.lesson_name}
                        </span>
                      ) : quiz.unit_name ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border border-cyan-500/20 flex items-center gap-1">
                          وحدة: {quiz.unit_name}
                        </span>
                      ) : null}
                    </div>

                    <button
                      onClick={() => handleDeleteQuiz(quiz.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      title="حذف الاختبار"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1 leading-snug">{quiz.title}</h3>

                  {/* Compact stats */}
                  <div className="grid grid-cols-2 gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl my-2 text-center text-xs border border-slate-200 dark:border-slate-800/50">
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">الأسئلة</div>
                      <div className="text-xs font-black text-slate-900 dark:text-white">{quiz.questions?.length || 0}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">مجموع الدرجات</div>
                      <div className="text-xs font-black text-purple-600 dark:text-purple-400">{totalPoints}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">محاولات الحل</div>
                      <div className="text-xs font-black text-blue-600 dark:text-blue-400">{quiz.attempts_count || 0}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">متوسط الدرجة</div>
                      <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">{quiz.average_score ?? 0}%</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-3 mt-2">
                  <div className="flex items-center gap-1.5">
                    {/* IN-MEMORY TEST PREVIEW BUTTON */}
                    <button
                      type="button"
                      onClick={() => handleOpenSavedQuizPreview(quiz)}
                      className="flex-1 min-h-[42px] sm:min-h-[44px] py-2 bg-purple-600/15 hover:bg-purple-600 text-purple-700 dark:text-purple-300 hover:text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-purple-500/30"
                      title="معاينة تفاعلية للاختبار دون أي تسجيل"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="sm:hidden">معاينة</span>
                      <span className="hidden sm:inline">معاينة الاختبار</span>
                    </button>

                    {/* ANSWERS ANALYTICS — registered students + guests */}
                    <button
                      type="button"
                      onClick={() => setAnalyticsQuiz(quiz)}
                      className="flex-1 min-h-[42px] sm:min-h-[44px] py-2 bg-cyan-600/15 hover:bg-cyan-600 text-cyan-700 dark:text-cyan-300 hover:text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-cyan-500/30"
                      title="تحليلات إجابات الطلاب والزوار"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span className="sm:hidden">التحليلات</span>
                      <span className="hidden sm:inline">تحليلات الإجابات</span>
                      {(quiz.attempts_count ?? 0) > 0 && (
                        <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
                          {quiz.attempts_count}
                        </span>
                      )}
                    </button>

                    {/* PRINT EXAM BUTTON (Desktop prominent) */}
                    <button
                      type="button"
                      onClick={() => handlePrintQuiz(quiz)}
                      className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                      title="طباعة ورقة الاختبار A4"
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleWhatsAppShare(quiz)}
                      className="flex-1 min-h-[40px] py-1.5 bg-emerald-600/15 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border border-emerald-500/30"
                    >
                      <WhatsAppIcon className="w-3 h-3 shrink-0" />
                      واتساب
                    </button>

                    <button
                      onClick={() => handleCopyLink(quiz)}
                      className="min-h-[40px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer border border-slate-200 dark:border-slate-700"
                      title="نسخ الرابط المباشر"
                    >
                      {copiedQuizId === quiz.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span className="sm:hidden text-[11px]">{copiedQuizId === quiz.id ? 'تم النسخ ✓' : 'الرابط'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePrintQuiz(quiz)}
                      className="sm:hidden min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                      title="معاينة وطباعة ورقة الاختبار A4"
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE QUIZ MODAL */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isCreating && (
            <div 
              onClick={(e) => {
                if (e.target === e.currentTarget) handleSafelyCloseCreate();
              }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 pb-24 sm:pb-8 shadow-2xl text-right my-4 sm:my-8 max-h-[92vh] overflow-y-auto text-slate-900 dark:text-white"
              >
              {createView === 'range_selector' ? (
                <CourseRangeSelector
                  courses={courses}
                  initialCourseSlug={selectedCourseSlug}
                  initialSelectedUnitCodes={selectedUnitCodes}
                  initialSelectedLessonCodes={selectedLessonCodes}
                  onApplyRange={(selection) => {
                    handleRangeApplied(selection);
                    setCreateView('form');
                  }}
                  onClose={() => setCreateView('form')}
                  embedded={true}
                  teacherProfile={profile}
                />
              ) : createView === 'preview' && previewQuiz ? (
                renderPreviewContent(() => setCreateView('form'), true)
              ) : (
                <>
                  {/* Top Modal Bar */}
                  <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800 mb-4 sm:mb-5 sticky -top-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm z-10 pt-1">
                    <button
                      type="button"
                      onClick={handleSafelyCloseCreate}
                      className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
                      title="إغلاق النافذة"
                    >
                      <X className="w-5 h-5" />
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleOpenDraftPreview}
                        className="px-2.5 sm:px-3 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border border-purple-500/30 cursor-pointer shadow-sm min-h-[36px]"
                      >
                        <Eye className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400 shrink-0" />
                        <span className="hidden sm:inline">مراجعة ومعاينة المسودة ({questions.length} أسئلة) 👁️</span>
                        <span className="sm:hidden">معاينة ({questions.length}) 👁️</span>
                      </button>
                      <h3 className="text-xs sm:text-base font-black text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-none">
                        إنشاء اختبار جديد
                      </h3>
                    </div>
                  </div>

                  {/* In-Form Draft Recovery Banner */}
                  {hasDraftToRestore && (
                    <div className="mb-4 p-3 sm:p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                        <span>
                          تم العثور على مسودة سابقة محفوظة تلقائياً
                          {draftSavedAt ? ` (${new Date(draftSavedAt).toLocaleTimeString('ar-YE')})` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          type="button"
                          onClick={handleRestoreDraft}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>استعادة المسودة</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDiscardDraft}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-bold rounded-xl text-xs transition-colors cursor-pointer border border-slate-200 dark:border-transparent"
                        >
                          تجاهل وحذف
                        </button>
                      </div>
                    </div>
                  )}

              {/* Modal Status Banner */}
              <AnimatePresence>
                {statusBanner && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className={`mb-4 p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 shadow-sm ${
                      statusBanner.type === 'success'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : statusBanner.type === 'error'
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                        : 'bg-blue-500/15 border-blue-500/40 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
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

              <form onSubmit={handleSaveQuiz} className="space-y-6">
                {/* 0. GUIDED 2-STEP EXPRESS QUIZ BANNER FOR NON-TECH TEACHERS */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-l from-purple-50 to-emerald-50 dark:from-purple-950/30 dark:to-emerald-950/30 border border-purple-200 dark:border-purple-500/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                      خطوتين فقط لإنشاء اختبار جاهز بالحل ⚡
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      ١. اختر الكتاب والدرس ← ٢. اضغط جلب الأسئلة
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCreateView('range_selector')}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-purple-300 dark:border-purple-500/40 text-purple-800 dark:text-purple-200 font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs hover:bg-purple-50 dark:hover:bg-slate-700 transition-colors"
                    >
                      <FolderTree className="w-4 h-4 shrink-0" />
                      <span>
                        {selectedLessonCodes.length > 0
                          ? `١. الدروس المختارة (${selectedLessonCodes.length}) — تعديل`
                          : '١. اختر الكتاب والدرس أولاً'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={importingQuestions}
                      onClick={() => {
                        if (selectedLessonCodes.length > 0) {
                          handleImportCurriculumQuestions();
                        } else {
                          setCreateView('range_selector');
                        }
                      }}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 disabled:opacity-50 transition-all active:scale-95"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{importingQuestions ? 'جاري جلب الأسئلة...' : '٢. اجلب أسئلة جاهزة ✨'}</span>
                    </button>
                  </div>
                </div>

                {/* 1. CURRICULUM, UNIT & LESSON LINKAGE SECTION */}
                <div className="bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200 dark:border-purple-500/20 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-purple-600/15 dark:bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-400">
                        <FolderTree className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                          نطاق الاختبار المنهاجي (Course Range Selection)
                        </h4>
                        <p className="text-[10px] text-slate-600 dark:text-slate-300 font-medium">
                          حدد المقررات والوحدات والدروس المشمولة في الاختبار بدقة متناهية.
                        </p>
                      </div>
                    </div>

                    {/* Primary Course Range Selector Trigger Button */}
                    <button
                      type="button"
                      onClick={() => setCreateView('range_selector')}
                      className="w-full sm:w-auto px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <FolderTree className="w-3.5 h-3.5" />
                      <span>{selectedLessonCodes.length > 0 ? 'تعديل النطاق المنهاجي' : 'تحديد نطاق المقرر والدروس (محدد النطاق)'}</span>
                    </button>
                  </div>

                  {/* ACTIVE MULTI-SELECT RANGE DISPLAY */}
                  {selectedLessonCodes.length > 0 ? (
                    <div className="p-3.5 bg-white dark:bg-slate-900/90 rounded-2xl border border-purple-200 dark:border-purple-500/30 space-y-3 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/80 pb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-bold">
                            {selectedCourse?.title || selectedCourseSlug}
                          </span>
                          <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1">
                            <span>النطاق المعتمد:</span>
                            <span className="text-purple-700 dark:text-purple-300 font-bold">{scopeSummary || `${selectedLessonCodes.length} دروس`}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Import Questions Button */}
                          <button
                            type="button"
                            onClick={handleImportCurriculumQuestions}
                            disabled={importingQuestions}
                            className="px-3 py-1 bg-emerald-500/10 dark:bg-emerald-600/20 hover:bg-emerald-500/20 dark:hover:bg-emerald-600/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            title="استيراد الأسئلة الرسمية للدروس المختارة من المنهاج مباشرة"
                          >
                            <Download className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>{importingQuestions ? 'جاري الاستيراد...' : 'استيراد أسئلة المنهاج 📥'}</span>
                          </button>

                          {/* Reset Scope */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLessonCodes([]);
                              setSelectedUnitCodes([]);
                              setScopeSummary('');
                              setSelectedLessonsDetails([]);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer text-[10px]"
                            title="إلغاء النطاق المخصص"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Selected Lessons Chips with Quick Remove */}
                      <div className="space-y-1.5">
                        <div className="text-[10px] text-slate-600 dark:text-slate-300 font-bold flex items-center justify-between">
                          <span>الدروس المشمولة ({selectedLessonCodes.length} دروس):</span>
                          <span className="text-slate-500 dark:text-slate-400 font-mono">انقر على (✕) لاستبعاد درس مفرد</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                          {selectedLessonsDetails.length > 0 ? (
                            selectedLessonsDetails.map(item => (
                              <span
                                key={item.lesson_code}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-[11px] font-medium transition-colors"
                              >
                                <span className="font-bold text-slate-900 dark:text-white">{item.lesson_name}</span>
                                <span className="text-[9px] text-slate-500 dark:text-slate-300">({item.unit_name})</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLessonFromRange(item.lesson_code)}
                                  className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
                                  title="استبعاد من الاختبار"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          ) : (
                            selectedLessonCodes.map(code => (
                              <span
                                key={code}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px]"
                              >
                                <span>{code}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLessonFromRange(code)}
                                  className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Fallback Single Select Dropdowns with Searchable Setting Filter */
                    <div className="space-y-3">
                      {/* Course Selection with Setting Filter */}
                      <CurriculumCoursePicker
                        courses={courses}
                        selectedCourseSlug={selectedCourseSlug}
                        onSelectCourse={(val, matchedCourse) => {
                          setSelectedCourseSlug(val);
                          setSelectedUnitCode('');
                          setSelectedLessonCode('');
                          setSelectedUnitCodes([]);
                          setSelectedLessonCodes([]);
                          setScopeSummary('');
                          if (matchedCourse) {
                            if (matchedCourse.subject) setSubject(matchedCourse.subject);
                            if (matchedCourse.grade) setGrade(String(matchedCourse.grade));
                          }
                        }}
                        teacherProfile={profile}
                        label="المقرر الدراسي المنهاجي *"
                        required
                        showQuickFilters={true}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/60">
                        {/* Unit Selection */}
                        <div>
                          <SearchableDropdown
                            label={`الوحدة الدراسية ${loadingStructure ? '...جاري التحميل' : ''}`}
                            options={unitDropdownOptions}
                            value={selectedUnitCode}
                            onChange={(val) => {
                              setSelectedUnitCode(val);
                              setSelectedLessonCode('');
                              if (val) {
                                setSelectedUnitCodes([val]);
                                const targetU = availableUnits.find(u => u.unit_code === val);
                                const uLessons = (targetU?.lessons || []).map(l => l.lesson_code);
                                setSelectedLessonCodes(uLessons);
                                setScopeSummary(`الوحدة: ${targetU?.unit_name || val} (${uLessons.length} دروس)`);
                              } else {
                                setSelectedUnitCodes([]);
                                setSelectedLessonCodes([]);
                                setScopeSummary('');
                              }
                            }}
                            disabled={loadingStructure || availableUnits.length === 0}
                            placeholder="اختر الوحدة الدراسية..."
                            searchPlaceholder="ابحث برقم أو اسم الوحدة..."
                            size="sm"
                            allowClear={true}
                          />
                        </div>

                        {/* Lesson Selection */}
                        <div>
                          <SearchableDropdown
                            label="الدرس المنهاجي"
                            options={lessonDropdownOptions}
                            value={selectedLessonCode}
                            onChange={(val) => {
                              setSelectedLessonCode(val);
                              if (val) {
                                setSelectedLessonCodes([val]);
                                const targetL = availableLessons.find(l => l.lesson_code === val);
                                setScopeSummary(`الدرس: ${targetL?.lesson_name || val}`);
                              } else {
                                setSelectedLessonCodes([]);
                                setScopeSummary('');
                              }
                            }}
                            disabled={loadingStructure || availableLessons.length === 0}
                            placeholder="اختر الدرس المنهاجي..."
                            searchPlaceholder="ابحث باسم الدرس..."
                            size="sm"
                            allowClear={true}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Suggest contextual title */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={handleAutoSuggestTitle}
                      className="text-[11px] text-purple-700 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-200 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      اقتراح عنوان ذكي وفق النطاق المنهاجي المحدد
                    </button>
                    {(scopeSummary || selectedLessonCode || selectedUnitCode) && (
                      <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">
                        {scopeSummary ? `النطاق: ${scopeSummary}` : selectedLesson ? `الدرس: ${selectedLesson.lesson_name}` : `الوحدة: ${selectedUnit?.unit_name}`}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. BASIC QUIZ DETAILS (TITLE + COLLAPSED ADVANCED OPTIONS) */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">عنوان الاختبار *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: اختبار الفصل الأول أو اتركه ليُكتب تلقائياً عند جلب الأسئلة"
                      className="w-full min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold focus:ring-2 focus:ring-purple-500/30 outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedQuiz(v => !v)}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                      <span>إعدادات إضافية (النجاح {passingScore}% • المدة {timeLimit} د • المستوى)</span>
                    </span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedQuiz ? 'rotate-180' : ''}`} />
                  </button>

                  <div className={showAdvancedQuiz ? 'space-y-4' : 'hidden'}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">المادة الدراسية</label>
                        <input
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                        />
                      </div>

                      <div>
                        <SearchableDropdown
                          label="الصف الدراسي"
                          options={gradeDropdownOptions}
                          value={grade}
                          onChange={(val) => setGrade(val)}
                          placeholder="اختر الصف الدراسي..."
                          searchPlaceholder="ابحث عن الصف..."
                          allowClear={false}
                          size="sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">مستوى صعوبة الاختبار</label>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                          {(['easy', 'medium', 'hard'] as const).map(diff => (
                            <button
                              key={diff}
                              type="button"
                              onClick={() => setDifficulty(diff)}
                              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                difficulty === diff
                                  ? diff === 'easy'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : diff === 'hard'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-amber-600 text-white shadow-sm'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {diff === 'easy' ? '🟢 سهل' : diff === 'hard' ? '🔴 صعب' : '🟡 متوسط'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">نسبة النجاح (%)</label>
                        <input
                          type="number"
                          min={40}
                          max={100}
                          value={passingScore}
                          onChange={(e) => setPassingScore(Number(e.target.value))}
                          className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">مدة الاختبار (بالدقائق)</label>
                        <input
                          type="number"
                          min={5}
                          max={180}
                          value={timeLimit}
                          onChange={(e) => setTimeLimit(Number(e.target.value))}
                          className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2 md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">وصف الاختبار أو إرشادات للطلاب</label>
                        <input
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="تعليمات الاختبار، الفصول المشمولة، وأهم التوجيهات الوزارية..."
                          className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-medium outline-none"
                        />
                      </div>
                    </div>

                    {/* Toggles */}
                    <div className="flex flex-wrap items-center gap-4 sm:gap-6 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={isMinisterial}
                          onChange={(e) => setIsMinisterial(e.target.checked)}
                          className="w-4 h-4 rounded text-purple-600 bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600 focus:ring-purple-500"
                        />
                        <span>نمط الأتمتة الوزارية اليمني (تصحيح فوري وعرض خطوات الحل)</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={isPublic}
                          onChange={(e) => setIsPublic(e.target.checked)}
                          className="w-4 h-4 rounded text-purple-600 bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600 focus:ring-purple-500"
                        />
                        <span>نشر عام (يظهر في ملفك الترويجي لجميع الطلاب)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 3. QUESTIONS SECTION */}
                <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-purple-700 dark:text-purple-300 font-bold bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                      {questions.length} أسئلة مضافة • مجموع الدرجات: {questions.reduce((acc, q) => acc + (q.points || 1), 0)}
                    </span>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      بنك الأسئلة والخيارات التفاعلية
                    </h4>
                  </div>

                  {questions.map((q, qIdx) => (
                    <div
                      key={q.id || `quiz-q-${qIdx}-${q.question_text?.slice(0, 10) || ''}`}
                      className="p-4 sm:p-5 bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-4 shadow-sm"
                    >
                      {/* Top Row: Number, Type Toggle, Difficulty, Points, Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-700/60">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center text-xs font-black shadow-md shadow-purple-600/30 shrink-0">
                            {qIdx + 1}
                          </span>

                          <div className="flex items-center bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIdx, 'multiple_choice')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                q.question_type === 'multiple_choice'
                                    ? 'bg-purple-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              اختيار من متعدد
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIdx, 'true_false')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                q.question_type === 'true_false'
                                  ? 'bg-purple-600 text-white shadow-sm'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              صح أو خطأ
                            </button>
                          </div>

                          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/80 px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            {(['easy', 'medium', 'hard'] as const).map(diff => (
                              <button
                                key={diff}
                                type="button"
                                onClick={() => handleQuestionDifficultyChange(qIdx, diff)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                  (q.difficulty || 'medium') === diff
                                    ? diff === 'easy'
                                      ? 'bg-emerald-600 text-white shadow-sm'
                                      : diff === 'hard'
                                      ? 'bg-rose-600 text-white shadow-sm'
                                      : 'bg-amber-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                {diff === 'easy' ? 'سهل' : diff === 'hard' ? 'صعب' : 'متوسط'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-bold text-[11px]">الدرجات:</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={q.points || 1}
                              onChange={(e) => handleUpdateQuestion(qIdx, 'points', Number(e.target.value))}
                              className="w-12 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-center text-xs font-black text-amber-600 dark:text-amber-400 outline-none"
                            />
                          </div>

                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(qIdx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg text-xs transition-colors cursor-pointer"
                              title="حذف السؤال"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Question Text */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">نص السؤال *</label>
                        <textarea
                          required
                          rows={2}
                          value={q.question_text}
                          onChange={(e) => handleUpdateQuestion(qIdx, 'question_text', e.target.value)}
                          placeholder="اكتب نص السؤال بدقة وصيغة واضحة وفق معايير الأتمتة الوزارية..."
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-medium focus:ring-2 focus:ring-purple-500/30 outline-none transition-all resize-none"
                        />
                      </div>

                      {/* Per-Question Curriculum Linker with SearchableDropdown */}
                      {allLessonsDropdownOptions.length > 0 && (
                        <div className="p-3 bg-slate-50 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                              <span>ربط السؤال بدرس منهجي محدد (توجيه الطلاب والتقارير الوزارية)</span>
                            </span>
                            {q.lesson_name && (
                              <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/20 font-bold truncate max-w-[240px]">
                                📖 {q.lesson_name}
                              </span>
                            )}
                          </div>
                          <SearchableDropdown
                            options={allLessonsDropdownOptions}
                            value={q.lesson_code || ''}
                            onChange={(val, opt) => {
                              handleUpdateQuestion(qIdx, 'lesson_code', val || '');
                              handleUpdateQuestion(qIdx, 'lesson_name', opt?.label || '');
                              if (val) {
                                const parentU = availableUnits.find(u => (u.lessons || []).some(l => l.lesson_code === val));
                                handleUpdateQuestion(qIdx, 'unit_code', parentU?.unit_code || '');
                                handleUpdateQuestion(qIdx, 'unit_name', parentU?.unit_name || '');
                              } else {
                                handleUpdateQuestion(qIdx, 'unit_code', '');
                                handleUpdateQuestion(qIdx, 'unit_name', '');
                              }
                            }}
                            placeholder="(اختياري) اختر أو ابحث عن الدرس المنهاجي المرتبط بهذا السؤال..."
                            searchPlaceholder="ابحث باسم الدرس المنهاجي..."
                            size="sm"
                            allowClear={true}
                          />
                        </div>
                      )}

                      {/* Options */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center justify-between">
                          <span>
                            {q.question_type === 'true_false' 
                              ? 'حدد الإجابة النموذجية:' 
                              : 'الخيارات الأربعة (حدد الإجابة الصحيحة بالنقر عليها):'}
                          </span>
                          {q.correct_answer && (
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" />
                              تم الاختيار: ({q.correct_answer})
                            </span>
                          )}
                        </label>

                        {q.question_type === 'true_false' ? (
                          <div className="grid grid-cols-2 gap-3">
                            {[
                              { label: 'صح', sub: 'العبارة صحيحة صائبة', icon: CheckCircle },
                              { label: 'خطأ', sub: 'العبارة خاطئة غير صحيحة', icon: XCircle }
                            ].map((tf) => {
                              const isSelected = q.correct_answer === tf.label;
                              const Icon = tf.icon;
                              return (
                                <button
                                  type="button"
                                  key={tf.label}
                                  onClick={() => handleUpdateQuestion(qIdx, 'correct_answer', tf.label)}
                                  className={`p-3 sm:p-4 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                                      : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                                    <span className="text-sm sm:text-base font-black">{tf.label}</span>
                                  </div>
                                  <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-300">{tf.sub}</span>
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
                                  className={`flex items-center gap-2 px-3 py-2 rounded-2xl border transition-all ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20 ring-1 ring-emerald-500/40'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (opt.trim()) {
                                        handleUpdateQuestion(qIdx, 'correct_answer', opt);
                                      } else {
                                        showBanner('error', 'يرجى كتابة نص الخيار أولاً قبل تحديده كإجابة صحيحة.', 3500);
                                      }
                                    }}
                                    className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition-all cursor-pointer ${
                                      isSelected
                                        ? 'bg-emerald-600 text-white font-black shadow-md shadow-emerald-500/30'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                    title="تحديد كإجابة صحيحة"
                                  >
                                    {isSelected ? '✓' : letter}
                                  </button>

                                  <input
                                    type="text"
                                    required
                                    value={opt}
                                    onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                    placeholder={`نص الخيار (${letter})...`}
                                    className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none font-medium"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Explanation & Feedback */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                            <span>خطوات الحل والتفسير النموذجي</span>
                          </label>
                          <textarea
                            rows={2}
                            value={q.explanation || ''}
                            onChange={(e) => handleUpdateQuestion(qIdx, 'explanation', e.target.value)}
                            placeholder="تفسير الإجابة وخطوات الحل العلمي..."
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-[11px] outline-none resize-none focus:border-purple-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                            <span>التغذية الراجعة والتوجيه الوزاري</span>
                          </label>
                          <textarea
                            rows={2}
                            value={q.feedback || ''}
                            onChange={(e) => handleUpdateQuestion(qIdx, 'feedback', e.target.value)}
                            placeholder="توجيه أو نصيحة للطالب لتجنب الوقوع في فخاخ الأسئلة..."
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-[11px] outline-none resize-none focus:border-purple-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="w-full py-3.5 border border-dashed border-purple-300 dark:border-purple-500/40 hover:border-purple-500 text-purple-700 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-200 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer bg-purple-50/50 dark:bg-purple-500/5 hover:bg-purple-100/50 dark:hover:bg-purple-500/10 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة سؤال جديد إلى الاختبار
                  </button>
                </div>

                {/* Bottom Actions Toolbar */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleOpenDraftPreview}
                    className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-purple-500/30 min-h-[44px]"
                  >
                    <Eye className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>مراجعة ومعاينة المسودة ({questions.length} أسئلة) 👁️</span>
                  </button>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={handleSafelyCloseCreate}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 sm:flex-initial px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 min-h-[44px]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {saving ? 'جاري الحفظ...' : 'حفظ ونشر الاختبار'}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* ========================================================================= */}
      {/* IN-MEMORY TEST PREVIEW MODAL (DOES NOT ADD TO DATABASE OR ALTER RECORDS)  */}
      {/* ========================================================================= */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isPreviewOpen && previewQuiz && (
            <div 
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsPreviewOpen(false);
              }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md overflow-y-auto"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-purple-500/30 rounded-3xl p-4 sm:p-6 pb-24 sm:pb-6 shadow-2xl text-right my-4 sm:my-8 max-h-[94vh] flex flex-col justify-between overflow-hidden text-slate-900 dark:text-white"
              >
                {renderPreviewContent(() => setIsPreviewOpen(false), false)}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ANSWERS ANALYTICS DASHBOARD — every student and guest submission */}
      {analyticsQuiz && (
        <QuizAnalyticsPanel quiz={analyticsQuiz} onClose={() => setAnalyticsQuiz(null)} />
      )}
    </div>
  );
};
