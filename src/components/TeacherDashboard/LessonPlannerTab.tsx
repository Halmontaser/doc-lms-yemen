import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Printer, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  X, 
  Eye, 
  BookOpen, 
  Layers, 
  Check, 
  Download,
  Share2,
  GraduationCap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { LessonPlan, TeacherProfile, teacherService } from '../../services/teacherService';
import { bulkGenerateCourseLessonPlans } from '../../services/lessonPlanGenerator';
import { PrintableLessonPlan } from './PrintableLessonPlan';
import { CourseData } from '../CourseCard';
import { WhatsAppIcon } from '../ui';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { fetchCourseStructure, CourseStructureData, UnitStructureSummary, LessonStructureSummary } from '../../services/courseApi';
import { CurriculumCoursePicker } from './CurriculumCoursePicker';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';
import { isMobileApp } from '../../lib/mobileBridge';

interface LessonPlannerTabProps {
  teacherId: string;
  plans: LessonPlan[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
  teacherProfile?: TeacherProfile | null;
  initialCourseSlug?: string;
  initialUnitCode?: string;
  initialLessonCode?: string;
  initialLessonTitle?: string;
  onCloseCreate?: () => void;
}

export const LessonPlannerTab: React.FC<LessonPlannerTabProps> = ({
  teacherId,
  plans,
  onRefresh,
  isCreateOpenInitial = false,
  teacherProfile,
  initialCourseSlug,
  initialUnitCode,
  initialLessonCode,
  initialLessonTitle,
  onCloseCreate
}) => {
  const { profile, memberships } = useAuth();
  const isSuperAdmin = profile?.role === 'super_admin' || memberships?.some(m => m.role === 'super_admin');

  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);

  // Synchronize dynamic open trigger from parent or quick actions
  useEffect(() => {
    if (isCreateOpenInitial) {
      setIsCreating(true);
    }
  }, [isCreateOpenInitial]);

  const [selectedPlanForPrint, setSelectedPlanForPrint] = useState<LessonPlan | null>(null);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // Curriculum Linkage State
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(initialCourseSlug || '');
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>(initialUnitCode || '');
  const [selectedLessonCode, setSelectedLessonCode] = useState<string>(initialLessonCode || '');

  // Synchronize initial linkages if updated by parent or context
  useEffect(() => {
    if (initialCourseSlug) setSelectedCourseSlug(initialCourseSlug);
    if (initialUnitCode) setSelectedUnitCode(initialUnitCode);
    if (initialLessonCode) setSelectedLessonCode(initialLessonCode);
  }, [initialCourseSlug, initialUnitCode, initialLessonCode]);
  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(false);

  // Bulk Course Generation State (SuperAdmin Only)
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkCourseSlug, setBulkCourseSlug] = useState('ph10p1');
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);
  const [bulkGenerating, setBulkGenerating] = useState(false);
  const [bulkResult, setBulkResult] = useState<string | null>(null);

  // Helper to determine the best default course matching teacher's specialization
  const resolveDefaultCourseSlug = (availableCourses: CourseData[]) => {
    if (initialCourseSlug) return initialCourseSlug;
    if (teacherProfile?.specialization && availableCourses.length > 0) {
      const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        availableCourses,
        teacherProfile.specialization,
        stage
      );
      if (assigned.length > 0 && (assigned[0].subject_code || assigned[0].filename)) {
        return assigned[0].subject_code || assigned[0].filename || '';
      }
    }
    return availableCourses[0]?.subject_code || availableCourses[0]?.filename || '';
  };

  // Load Courses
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
        console.warn('Courses cache load error in LessonPlannerTab:', e);
      }
    }
    initCourses();
  }, [teacherProfile]);

  // Keep course selection aligned with teacher's specialization when not overridden by initialCourseSlug
  useEffect(() => {
    if (!initialCourseSlug && teacherProfile?.specialization && courses.length > 0) {
      const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
      const assigned = filterCoursesByStageAndSpecialization(
        courses,
        teacherProfile.specialization,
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
  }, [teacherProfile, courses, initialCourseSlug]);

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
        }
      } catch (err) {
        console.warn('Could not load course structure in LessonPlannerTab:', err);
      } finally {
        if (isMounted) setLoadingStructure(false);
      }
    }
    loadStructure();
    return () => { isMounted = false; };
  }, [selectedCourseSlug, courses]);

  const availableUnits: UnitStructureSummary[] = useMemo(() => {
    return courseStructure?.units || [];
  }, [courseStructure]);

  const availableLessons: LessonStructureSummary[] = useMemo(() => {
    if (!selectedUnitCode) {
      return availableUnits.flatMap(u => u.lessons || []);
    }
    const targetUnit = availableUnits.find(u => u.unit_code === selectedUnitCode);
    return targetUnit?.lessons || [];
  }, [availableUnits, selectedUnitCode]);

  const selectedLesson = useMemo(() => {
    return availableLessons.find(l => l.lesson_code === selectedLessonCode || l.id === selectedLessonCode);
  }, [availableLessons, selectedLessonCode]);

  const handleBulkGenerate = async () => {
    if (!isSuperAdmin) {
      showToast('عذراً، ميزة توليد خطط الدروس بالجملة مخصصة لمدراء النظام العام فقط.', 'error');
      return;
    }
    if (!bulkCourseSlug.trim()) {
      showToast('يرجى اختيار أو إدخال معرف المقرر.', 'error');
      return;
    }
    setBulkGenerating(true);
    setBulkResult(null);
    try {
      const res = await bulkGenerateCourseLessonPlans(teacherId, bulkCourseSlug, (curr, tot) => {
        setBulkProgress({ current: curr, total: tot });
      });
      setBulkResult(`تم توليد ${res.created} خطة درس بنجاح لمقرر "${bulkCourseSlug}"!`);
      showToast(`تم توليد ${res.created} خطة درس بنجاح!`, 'success');
      onRefresh();
      setTimeout(() => {
        setIsBulkOpen(false);
        setBulkProgress(null);
      }, 1800);
    } catch (err: any) {
      console.error('Bulk generate error:', err);
      showToast(`تعذر توليد خطط المقرر: ${err.message || 'خطأ غير متوقع'}`, 'error');
    } finally {
      setBulkGenerating(false);
    }
  };

  // Form State
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [duration, setDuration] = useState(45);
  const [objectives, setObjectives] = useState<string[]>([
    'أن يستنتج الطالب نص القانون وتطبيقاته.',
    'أن يستخدم المحاكاة التفاعلية لحساب المتغيرات.',
    'أن يحل الطالب المسائل الوزارية بدقة.'
  ]);
  const [strategies, setStrategies] = useState<string[]>([
    'التعلم بالاكتشاف',
    'العصف الذهني',
    'المحاكاة الرقمية'
  ]);
  const [aids, setAids] = useState<string[]>([
    'منصة مدرستي الذكية',
    'شاشة العرض التفاعلية',
    'محاكاة PhET'
  ]);
  const [intro, setIntro] = useState('');
  const [activities, setActivities] = useState('');
  const [summary, setSummary] = useState('');
  const [evaluation, setEvaluation] = useState('');
  const [homework, setHomework] = useState('');

  // Offline Draft Persistence (R4)
  const DRAFT_STORAGE_KEY = 'lms_teacher_lesson_plan_draft';
  const [hasDraft, setHasDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Check for saved draft on initial mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          (parsed.title ||
            parsed.selectedCourseSlug ||
            parsed.selectedUnitCode ||
            parsed.selectedLessonCode ||
            parsed.intro ||
            parsed.activities ||
            parsed.summary ||
            (Array.isArray(parsed.objectives) && parsed.objectives.some((o: string) => o && o.trim())))
        ) {
          setHasDraft(true);
          if (parsed.timestamp) setDraftSavedAt(parsed.timestamp);
        }
      }
    } catch (e) {
      console.warn('Error reading lesson plan draft:', e);
    }
  }, []);

  // Debounced auto-save effect (500ms)
  useEffect(() => {
    if (!isCreating) return;

    const hasContent = Boolean(
      title.trim() ||
      intro.trim() ||
      activities.trim() ||
      summary.trim() ||
      evaluation.trim() ||
      homework.trim() ||
      selectedUnitCode ||
      selectedLessonCode
    );

    if (!hasContent) return;

    setIsDirty(true);

    const timer = setTimeout(() => {
      try {
        const draftData = {
          title,
          subject,
          grade,
          term,
          duration,
          selectedCourseSlug,
          selectedUnitCode,
          selectedLessonCode,
          objectives,
          strategies,
          aids,
          intro,
          activities,
          summary,
          evaluation,
          homework,
          timestamp: Date.now()
        };
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
        setHasDraft(true);
        setDraftSavedAt(draftData.timestamp);
      } catch (e) {
        console.warn('Error saving lesson plan draft:', e);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [
    isCreating,
    title,
    subject,
    grade,
    term,
    duration,
    selectedCourseSlug,
    selectedUnitCode,
    selectedLessonCode,
    objectives,
    strategies,
    aids,
    intro,
    activities,
    summary,
    evaluation,
    homework
  ]);

  // Dirty exit guard beforeunload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isCreating && isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isCreating, isDirty]);

  const handleCloseCreateModal = () => {
    if (isDirty) {
      const confirmExit = window.confirm(
        'لديك تغييرات غير محفوظة في خطة الدرس. هل أنت متأكد من رغبتك في الإغلاق؟ سيتم الاحتفاظ بالمسودة في جهازك تلقائياً.'
      );
      if (!confirmExit) return;
    }
    setIsCreating(false);
    onCloseCreate?.();
  };

  const handleRestoreDraft = () => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!saved) return;
      const d = JSON.parse(saved);
      if (d.title !== undefined) setTitle(d.title);
      if (d.subject) setSubject(d.subject);
      if (d.grade) setGrade(d.grade);
      if (d.term) setTerm(d.term);
      if (d.duration) setDuration(d.duration);
      if (d.selectedCourseSlug) setSelectedCourseSlug(d.selectedCourseSlug);
      if (d.selectedUnitCode) setSelectedUnitCode(d.selectedUnitCode);
      if (d.selectedLessonCode) setSelectedLessonCode(d.selectedLessonCode);
      if (Array.isArray(d.objectives) && d.objectives.length > 0) setObjectives(d.objectives);
      if (Array.isArray(d.strategies) && d.strategies.length > 0) setStrategies(d.strategies);
      if (Array.isArray(d.aids) && d.aids.length > 0) setAids(d.aids);
      if (d.intro !== undefined) setIntro(d.intro);
      if (d.activities !== undefined) setActivities(d.activities);
      if (d.summary !== undefined) setSummary(d.summary);
      if (d.evaluation !== undefined) setEvaluation(d.evaluation);
      if (d.homework !== undefined) setHomework(d.homework);

      setIsCreating(true);
      setIsDirty(true);
      showToast('تمت استعادة مسودة الخطة غير المحفوظة بنجاح!', 'success');
    } catch (e) {
      console.error('Failed to restore draft:', e);
      showToast('تعذر استعادة مسودة الخطة.', 'error');
    }
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasDraft(false);
      setDraftSavedAt(null);
      showToast('تم تجاهل وحذف مسودة الخطة.', 'info');
    } catch (e) {
      console.error('Failed to discard draft:', e);
    }
  };

  // SearchableDropdown options for Unit and Lesson
  const unitDropdownOptions: DropdownOption[] = useMemo(() => {
    return availableUnits.map(u => ({
      value: u.unit_code,
      label: u.unit_name,
      badge: u.lessons ? `${u.lessons.length} دروس` : undefined,
      badgeColor: 'blue' as const,
      description: u.unit_code ? `رمز الوحدة: ${u.unit_code}` : undefined
    }));
  }, [availableUnits]);

  const lessonDropdownOptions: DropdownOption[] = useMemo(() => {
    return availableLessons.map(l => ({
      value: l.lesson_code || l.id || '',
      label: l.lesson_name,
      badge: l.order_index ? `الدرس ${l.order_index}` : undefined,
      badgeColor: 'emerald' as const,
      description: l.lesson_code ? `رمز الدرس: ${l.lesson_code}` : undefined
    }));
  }, [availableLessons]);

  const handleAddObjective = () => {
    setObjectives(prev => [...prev, '']);
  };

  // Smart prefill from syllabus or AI
  const handleSmartPrefill = () => {
    const lessonName = selectedLesson?.lesson_name || title || 'الدرس المنهجي';
    setTitle(lessonName);
    setObjectives([
      `أن يوضح الطالب المفاهيم والمصطلحات الأساسية الخاصة بـ (${lessonName}) بدقة.`,
      `أن يستنتج الطالب العلاقات والقوانين والربط العملي والتطبيقي لعناصر الدرس.`,
      `أن يحل الطالب أسئلة وتطبيقات الأتمتة الوزارية النموذجية بثقة وإتقان.`
    ]);
    setStrategies(['الاستقصاء الموجه والتعلم النشط', 'العصف الذهني والنمذجة الرياضية', 'المحاكاة الحاسوبية والأنشطة الرقمية']);
    setAids(['منصة مدرستي الذكية التفاعلية', 'الكتاب المدرسي الإلكتروني', 'شاشة العرض الذكية ومحاكاة PhET']);
    setIntro(`تهيئة استكشافية مشوقة لربط موضوع (${lessonName}) بالحياة العملية وتوجيه سؤال تحفيزي ذكي.`);
    setActivities(`أنشطة تفاعلية فردية ومجموعات عمل صفية لاستيعاب مفاهيم الدرس ومناقشة التمارين المنهجية.`);
    setSummary(`تلخيص القواعد والقوانين الرئيسية لـ (${lessonName}) وتدوين الخلاصات في دفاتر الطلاب.`);
    setEvaluation(`تطبيق أتمتة إلكتروني فوري عبر المنصة وتقييم مدى تحقق الأهداف السلوكية.`);
    setHomework(`حل تدريبات نهاية الدرس في كراسة الأنشطة والتطبيقات المنزلية.`);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('يرجى إدخال عنوان الدرس.', 'error');
      return;
    }

    setSaving(true);
    try {
      await teacherService.saveLessonPlan({
        teacher_id: teacherId,
        title: title.trim(),
        subject,
        grade,
        term,
        duration_minutes: duration,
        course_slug: selectedCourseSlug || undefined,
        unit_code: selectedUnitCode || undefined,
        lesson_code: selectedLessonCode || undefined,
        lesson_id: selectedLessonCode || undefined,
        learning_objectives: objectives.filter(o => o.trim()),
        teaching_strategies: strategies.filter(s => s.trim()),
        teaching_aids: aids.filter(a => a.trim()),
        lesson_flow: {
          intro,
          activities,
          summary
        },
        evaluation,
        homework,
        is_public: true
      });

      // Clear draft upon successful save
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        setHasDraft(false);
        setDraftSavedAt(null);
        setIsDirty(false);
      } catch (e) {}

      showToast('تم حفظ خطة الدرس في دفتر التحضير بنجاح!', 'success');
      setIsCreating(false);
      onCloseCreate?.();
      onRefresh();
    } catch (err) {
      console.error('Save lesson plan error:', err);
      showToast('حدث خطأ أثناء حفظ الخطة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!planToDelete) return;
    try {
      await teacherService.deleteLessonPlan(teacherId, planToDelete);
      showToast('تم حذف خطة الدرس بنجاح', 'info');
      onRefresh();
    } catch (err) {
      console.error('Delete lesson plan error:', err);
      showToast('تعذر حذف خطة الدرس', 'error');
    } finally {
      setPlanToDelete(null);
    }
  };

  const handleWhatsAppSharePlan = (plan: LessonPlan) => {
    const objectives = (plan.learning_objectives || []).slice(0, 3).map((obj, i) => `${i + 1}. ${obj}`).join('\n');
    const teacherHeader = teacherProfile?.full_name ? `👨‍🏫 *المعلم:* ${teacherProfile.full_name}\n` : '';
    const text = `🇾🇪 *خطة تحضير درس: ${plan.title}*\n${teacherHeader}
📚 *المادة:* ${plan.subject || 'الفيزياء والعلوم'}
🏫 *الصف:* ${plan.grade || 'العام'}
⏱️ *الزمن:* ${plan.duration_minutes || 45} دقيقة
🎯 *أبرز الأهداف التعليمية:*
${objectives || '- استيعاب المفاهيم الأساسية'}
${plan.teaching_strategies?.length ? `💡 *طرق التدريس:* ${plan.teaching_strategies.join('، ')}` : ''}

🔗 تم الإعداد عبر منصة LMS Yemen التعليمية`;

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = (plan: LessonPlan) => {
    setSelectedPlanForPrint(plan);
    document.body.classList.add('printing-moe-plan');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-moe-plan');
        setSelectedPlanForPrint(null);
      }, 1000);
    }, 400);
  };

  return (
    <div className={`space-y-4 sm:space-y-6 ${isMobileApp() ? 'pb-6 md:pb-12' : 'pb-28 md:pb-12'}`} dir="rtl">
      {/* MoE Official Printable Portal */}
      <PrintableLessonPlan plan={selectedPlanForPrint} />

      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-row items-center justify-between gap-2.5 sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
            <FileText className="w-5 h-5 text-blue-500 dark:text-blue-400 shrink-0" />
            <span>دفتر التحضير الإلكتروني</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0 justify-end">
          {/* BULK GENERATE BUTTON: RESTRICTED STRICTLY TO SUPERADMIN */}
          {isSuperAdmin && (
            <button
              onClick={() => setIsBulkOpen(true)}
              className="px-3 sm:px-4 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[44px] bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
              title="خاص بمدير النظام Super Admin فقط"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">توليد خطط مقرر بالكامل (مدير النظام)</span>
              <span className="sm:hidden">توليد</span>
            </button>
          )}

          <button
            onClick={() => setIsCreating(true)}
            className="px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs md:text-sm font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">تحضير درس جديد</span>
            <span className="sm:hidden">درس جديد</span>
          </button>
        </div>
      </div>

      {/* Draft Restoration Banner (R4) */}
      {hasDraft && !isCreating && (
        <div className="bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                تم العثور على مسودة خطة غير محفوظة - استعادة / تجاهل
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                توجد مسودة خطة درس سابقة تم حفظها تلقائياً على هذا الجهاز {draftSavedAt ? `(${new Date(draftSavedAt).toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })})` : ''}. يمكنك استعادتها بضغطة واحدة لمتابعة إعدادها.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="px-4 py-2 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>استعادة الخطة</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="px-3.5 py-2 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-300 dark:border-slate-700"
            >
              تجاهل
            </button>
          </div>
        </div>
      )}

      {/* Plans Grid */}
      {plans.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-3 shadow-sm">
          <FileText className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">دفتر التحضير فارغ حالياً</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto font-medium">
            ابدأ بتحضير درسك القادم، واربطه بالمنهاج والوحدة والدرس بضغطة واحدة باستخدام المنهاج الوزاري.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {isSuperAdmin && (
              <button
                onClick={() => setIsBulkOpen(true)}
                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer min-h-[44px]"
              >
                <Sparkles className="w-4 h-4" />
                توليد خطط مقرر كامل (مدير النظام)
              </button>
            )}
            <button
              onClick={() => setIsCreating(true)}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors shadow-md min-h-[44px]"
            >
              تحضير درس فردي
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5">
          {plans.map(plan => (
            <div
              key={plan.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                      {plan.subject} • الصف {plan.grade} • {plan.duration_minutes} دقيقة
                    </span>
                    {plan.lesson_code && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border border-cyan-500/20">
                        كود: {plan.lesson_code}
                      </span>
                    )}
                    {plan.is_master && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                        ✨ نموذج وزاري
                      </span>
                    )}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      plan.is_public ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/5'
                    }`}>
                      {plan.is_public ? 'عامة' : 'خاصة'}
                    </span>
                  </div>

                  <button
                    onClick={() => setPlanToDelete(plan.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                    title="حذف الخطة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2 leading-snug">{plan.title}</h3>
              </div>

              <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-3">
                <button
                  onClick={() => handlePrint(plan)}
                  title="معاينة وطباعة A4"
                  className="order-2 sm:order-1 w-11 sm:w-auto sm:flex-1 px-0 sm:px-3 py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">معاينة وطباعة A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleWhatsAppSharePlan(plan)}
                  className="order-1 sm:order-2 flex-1 sm:flex-initial py-2.5 px-3 min-h-[40px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-500/20"
                  title="مشاركة الخطة مع الموجه التربوي عبر واتساب"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>واتساب</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE LESSON PLAN MODAL */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isCreating && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 pb-20 sm:pb-6 shadow-2xl text-right my-6 max-h-[92vh] overflow-y-auto text-slate-900 dark:text-white"
              >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-5 gap-2">
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  className="px-2.5 sm:px-3 py-2 min-h-[44px] flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer text-xs font-bold shrink-0"
                  title="إغلاق نافذة التحضير والعودة للقائمة"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="hidden sm:inline">عودة</span>
                </button>
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={handleSmartPrefill}
                    className="px-3 sm:px-4 py-2 min-h-[44px] bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-blue-500/30 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                    <span className="hidden sm:inline">توليد الخطة الذكية من المنهاج ✨</span>
                    <span className="sm:hidden">تعبئة ذكية ✨</span>
                  </button>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">تحضير درس جديد</h3>
                </div>
              </div>

              {/* Draft Restoration Banner inside Modal */}
              {hasDraft && (
                <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/30 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      تم العثور على مسودة خطة غير محفوظة (الحفظ التلقائي مفعّل ✓)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleRestoreDraft}
                      className="px-3.5 py-1.5 min-h-[36px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                    >
                      استعادة
                    </button>
                    <button
                      type="button"
                      onClick={handleDiscardDraft}
                      className="px-3 py-1.5 min-h-[36px] bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer"
                    >
                      تجاهل
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSavePlan} className="space-y-5">
                {/* 1. CURRICULUM LINKAGE (Course -> Unit -> Lesson Dropdowns) */}
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-blue-500/20 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-blue-700 dark:text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20 font-bold">
                      ربط منهاجي
                    </span>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                      ربط خطة الدرس بالمنهاج والوحدة والدرس
                    </h4>
                  </div>

                  <CurriculumCoursePicker
                    courses={courses}
                    selectedCourseSlug={selectedCourseSlug}
                    onSelectCourse={(slug, matchedCourse) => {
                      setSelectedCourseSlug(slug);
                      setSelectedUnitCode('');
                      setSelectedLessonCode('');
                      if (matchedCourse) {
                        if (matchedCourse.subject) setSubject(matchedCourse.subject);
                        if (matchedCourse.grade) setGrade(String(matchedCourse.grade));
                      }
                    }}
                    teacherProfile={teacherProfile}
                    label="المقرر الدراسي المنهاجي *"
                    required
                    showQuickFilters={true}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/60">
                    <div>
                      <SearchableDropdown
                        label={`الوحدة الدراسية ${loadingStructure ? '(جاري التحميل...)' : ''}`}
                        options={unitDropdownOptions}
                        value={selectedUnitCode}
                        onChange={(code) => {
                          setSelectedUnitCode(code);
                          setSelectedLessonCode('');
                        }}
                        placeholder={
                          loadingStructure
                            ? 'جاري تحميل الوحدات...'
                            : availableUnits.length === 0
                            ? 'لا توجد وحدات متاحة لهذا المقرر'
                            : 'اختر أو ابحث عن الوحدة الدراسية...'
                        }
                        searchPlaceholder="ابحث باسم الوحدة أو الرمز..."
                        disabled={loadingStructure || availableUnits.length === 0}
                        allowClear={true}
                        size="sm"
                      />
                    </div>

                    <div>
                      <SearchableDropdown
                        label="الدرس المنهاجي"
                        options={lessonDropdownOptions}
                        value={selectedLessonCode}
                        onChange={(code) => {
                          setSelectedLessonCode(code);
                          const l = availableLessons.find(item => item.lesson_code === code || item.id === code);
                          if (l) setTitle(l.lesson_name);
                        }}
                        placeholder={
                          loadingStructure
                            ? 'جاري التحميل...'
                            : availableLessons.length === 0
                            ? selectedUnitCode ? 'لا توجد دروس في هذه الوحدة' : 'اختر الوحدة أولاً'
                            : 'اختر أو ابحث عن الدرس المنهاجي...'
                        }
                        searchPlaceholder="ابحث باسم الدرس..."
                        disabled={loadingStructure || availableLessons.length === 0}
                        allowClear={true}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان الدرس *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: قوانين نيوتن للحركة والجاذبية"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-blue-500/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المادة</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الصف</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر</option>
                      <option value="11">الصف الحادي عشر</option>
                      <option value="10">الصف العاشر</option>
                      <option value="9">الصف التاسع</option>
                      <option value="8">الصف الثامن</option>
                      <option value="7">الصف السابع</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">زمن الحصة</label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                    >
                      <option value="45">45 دقيقة</option>
                      <option value="90">90 دقيقة (حصتان)</option>
                    </select>
                  </div>
                </div>

                {/* Objectives */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleAddObjective}
                      className="text-xs text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300 font-bold cursor-pointer"
                    >
                      + إضافة هدف سلوكي
                    </button>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">الأهداف السلوكية (أن يكون الطالب قادراً على...)</label>
                  </div>

                  {objectives.map((obj, i) => (
                    <input
                      key={i}
                      type="text"
                      value={obj}
                      onChange={(e) => {
                        const copy = [...objectives];
                        copy[i] = e.target.value;
                        setObjectives(copy);
                      }}
                      placeholder={`الهدف السلوكي ${i + 1}`}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  ))}
                </div>

                {/* Lesson Flow */}
                <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">سير الحصة وإجراءات التدريس</h4>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">التهيئة والمقدمة</label>
                    <textarea
                      rows={2}
                      value={intro}
                      onChange={(e) => setIntro(e.target.value)}
                      placeholder="سؤال استكشافي أو فيديو قصير..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الأنشطة والتعلم النشط</label>
                    <textarea
                      rows={2}
                      value={activities}
                      onChange={(e) => setActivities(e.target.value)}
                      placeholder="إجراءات المعلم وأنشطة الطلاب..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">التقويم والواجب المنزلي</label>
                    <textarea
                      rows={2}
                      value={evaluation}
                      onChange={(e) => setEvaluation(e.target.value)}
                      placeholder="التقويم الختامي والتطبيقات..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleCloseCreateModal}
                    className="px-5 py-2.5 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-7 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الحفظ...' : 'حفظ الخطة في دفتر التحضير'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* BULK GENERATION MODAL (SUPERADMIN ONLY) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isBulkOpen && isSuperAdmin && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-500/40 rounded-3xl p-6 pb-20 sm:pb-6 shadow-2xl text-right space-y-5 text-slate-900 dark:text-white"
              >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => setIsBulkOpen(false)}
                  disabled={bulkGenerating}
                  className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white">توليد خطط مقرر كامل (مدير النظام)</h3>
                  <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-400" />
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                  هذه الأداة مخصصة لمدير النظام العام لتوليد خطط الدروس لجميع دروس المقرر دفعة واحدة وفق المنهاج الوزاري اليمني.
                </p>

                <div>
                  <CurriculumCoursePicker
                    courses={courses}
                    selectedCourseSlug={bulkCourseSlug}
                    onSelectCourse={(slug) => setBulkCourseSlug(slug)}
                    teacherProfile={teacherProfile}
                    label="اختر المقرر الدراسي المراد توليد خططه بالكامل:"
                    disabled={bulkGenerating}
                    showQuickFilters={true}
                  />
                </div>

                {bulkProgress && (
                  <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1 text-center">
                    <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      جاري التوليد: درس {bulkProgress.current} من {bulkProgress.total}...
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-amber-500 h-full transition-all duration-200"
                        style={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {bulkResult && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 rounded-xl text-xs font-bold text-emerald-800 dark:text-emerald-300 text-center">
                    {bulkResult}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsBulkOpen(false)}
                    disabled={bulkGenerating}
                    className="px-4 py-2 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkGenerate}
                    disabled={bulkGenerating}
                    className="px-6 py-2 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-all disabled:opacity-50"
                  >
                    {bulkGenerating ? 'جاري التوليد...' : 'بدء التوليد الآن 🚀'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* Delete Confirmation Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {planToDelete && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl text-slate-900 dark:text-white"
              >
                <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 dark:text-rose-400 mx-auto flex items-center justify-center border border-rose-500/20">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">تأكيد حذف الخطة</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                  هل أنت متأكد من رغبتك في حذف خطة هذا الدرس من دفتر التحضير؟ لا يمكن التراجع عن هذا الإجراء.
                </p>
                <div className="flex gap-2 justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setPlanToDelete(null)}
                    className="px-4 py-2 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeletePlan}
                    className="px-4 py-2 min-h-[40px] bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20 cursor-pointer"
                  >
                    تأكيد الحذف
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold backdrop-blur-md border ${
              toast.type === 'error'
                ? 'bg-rose-950/90 text-rose-200 border-rose-500/40'
                : toast.type === 'info'
                  ? 'bg-slate-900/90 text-cyan-200 border-cyan-500/40'
                  : 'bg-slate-900/90 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {toast.type === 'error' ? (
              <X className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
