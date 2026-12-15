import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Plus,
  Trash2,
  Printer,
  Sparkles,
  CheckCircle2,
  Clock,
  X,
  BookOpen,
  Download,
  MoreVertical,
  ChevronRight,
  ChevronLeft,
  Monitor,
  Building2,
  RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { LessonPlan, TeacherProfile, teacherService } from '../../services/teacherService';
import {
  bulkGenerateCourseLessonPlans,
  generateSmartLessonPlanWithAI,
} from '../../services/lessonPlanGenerator';
import { PrintableLessonPlan } from './PrintableLessonPlan';
import { CourseData } from '../CourseCard';
import { WhatsAppIcon } from '../ui';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import {
  fetchCourseStructure,
  CourseStructureData,
  UnitStructureSummary,
  LessonStructureSummary,
} from '../../services/courseApi';
import { CurriculumCoursePicker } from './CurriculumCoursePicker';
import { SearchableDropdown, DropdownOption } from '../common/SearchableDropdown';
import { TeacherItemActionSheet } from './TeacherItemActionSheet';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../../utils/curriculumTaxonomy';
import { isMobileApp } from '../../lib/mobileBridge';
import { printMoeDocument } from '../../lib/printHelper';
import { useAutoHideHeader } from '../../hooks/useAutoHideHeader';
import { useModalBackHandler } from '../../lib/modalBackStack';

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

type PlanWizardStep = 1 | 2 | 3;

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
  onCloseCreate,
}) => {
  const { profile, memberships } = useAuth();
  const isSuperAdmin =
    profile?.role === 'super_admin' || memberships?.some((m) => m.role === 'super_admin');

  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);
  const [wizardStep, setWizardStep] = useState<PlanWizardStep>(1);

  useEffect(() => {
    if (isCreateOpenInitial) {
      setIsCreating(true);
      setWizardStep(1);
    }
  }, [isCreateOpenInitial]);

  const [selectedPlanForPrint, setSelectedPlanForPrint] = useState<LessonPlan | null>(null);
  const [activePlanSheet, setActivePlanSheet] = useState<LessonPlan | null>(null);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(
    null
  );

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // Smart Mobile Autohide Bar Hook (collapses sub-header/action strip when scrolling down)
  const {
    isHeaderVisible: isWizardBarVisible,
    handleScroll: handlePlannerScroll,
    resetHeader: resetPlannerBar,
  } = useAutoHideHeader(true, false);

  // Curriculum Linkage State
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(initialCourseSlug || '');
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>(initialUnitCode || '');
  const [selectedLessonCode, setSelectedLessonCode] = useState<string>(initialLessonCode || '');

  useEffect(() => {
    if (initialCourseSlug) setSelectedCourseSlug(initialCourseSlug);
    if (initialUnitCode) setSelectedUnitCode(initialUnitCode);
    if (initialLessonCode) setSelectedLessonCode(initialLessonCode);
  }, [initialCourseSlug, initialUnitCode, initialLessonCode]);

  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [loadingStructure, setLoadingStructure] = useState(false);

  // Bulk Generation State (SuperAdmin Only)
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkCourseSlug, setBulkCourseSlug] = useState('ph10p1');
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);
  const [bulkGenerating, setBulkGenerating] = useState(false);
  const [bulkResult, setBulkResult] = useState<string | null>(null);

  const defaultProfileSchool = (teacherProfile?.school_name || '').trim();
  const [schoolName, setSchoolName] = useState<string>(defaultProfileSchool);
  const [teachingMode, setTeachingMode] = useState<'lms_yemen' | 'traditional'>('lms_yemen');

  useEffect(() => {
    if (!schoolName && teacherProfile?.school_name) {
      setSchoolName(teacherProfile.school_name);
    }
  }, [teacherProfile?.school_name]);

  // Store school_name inside metadata ONLY when teacher customizes it away from profile default
  const customSchoolName =
    schoolName.trim() && schoolName.trim() !== defaultProfileSchool ? schoolName.trim() : undefined;
  const resolvedSchoolName = schoolName.trim() || defaultProfileSchool || undefined;

  const [title, setTitle] = useState(initialLessonTitle || '');
  const [subject, setSubject] = useState(teacherProfile?.specialization || 'الفيزياء');
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [duration, setDuration] = useState(45);
  const [objectives, setObjectives] = useState<string[]>([
    'أن يستنتج الطالب المفهوم الأساسي للدرس وتطبيقاته.',
    'أن يحل الطالب التمارين المنهجية بدقة.',
  ]);
  const [strategies, setStrategies] = useState<string[]>([
    'التعلم النشط',
    'العصف الذهني',
    'الحوار والمناقشة',
  ]);
  const [aids, setAids] = useState<string[]>([
    'الكتاب المدرسي المقرر',
    'السبورة والأقلام الملونة',
  ]);
  const [intro, setIntro] = useState('');
  const [activities, setActivities] = useState('');
  const [summary, setSummary] = useState('');
  const [evaluation, setEvaluation] = useState('');
  const [homework, setHomework] = useState('');

  // Draft & Dirty Tracking (prevent false isDirty on contextual open)
  const DRAFT_STORAGE_KEY = 'lms_teacher_lesson_plan_draft';
  const [hasDraft, setHasDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const userEditedRef = useRef(false);

  const markUserEdited = () => {
    userEditedRef.current = true;
    setIsDirty(true);
  };

  // All Yemeni Grades 1-12 Options
  const gradeDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: '12', label: 'الصف الثاني عشر (الثالث ثانوي)', badge: 'ثانوي', badgeColor: 'rose' as const },
      { value: '11', label: 'الصف الحادي عشر (الثاني ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
      { value: '10', label: 'الصف العاشر (الأول ثانوي)', badge: 'ثانوي', badgeColor: 'purple' as const },
      { value: '9', label: 'الصف التاسع الأساسي', badge: 'أساسي', badgeColor: 'amber' as const },
      { value: '8', label: 'الصف الثامن', badge: 'أساسي', badgeColor: 'emerald' as const },
      { value: '7', label: 'الصف السابع', badge: 'أساسي', badgeColor: 'blue' as const },
      { value: '6', label: 'الصف السادس الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '5', label: 'الصف الخامس الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '4', label: 'الصف الرابع الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '3', label: 'الصف الثالث الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '2', label: 'الصف الثاني الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
      { value: '1', label: 'الصف الأول الابتدائي', badge: 'ابتدائي', badgeColor: 'blue' as const },
    ],
    []
  );

  const resolveDefaultCourseSlug = (availableCourses: CourseData[]) => {
    if (initialCourseSlug) return initialCourseSlug;
    if (teacherProfile?.specialization && availableCourses.length > 0) {
      const stage =
        teacherProfile.stage_tier ||
        (teacherProfile.grades_taught?.length
          ? detectStageFromGrades(teacherProfile.grades_taught)
          : 'secondary');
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

  useEffect(() => {
    if (teacherProfile?.specialization && !selectedCourseSlug) {
      setSubject(teacherProfile.specialization);
    }
  }, [teacherProfile?.specialization, selectedCourseSlug]);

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
        }
      } catch (err) {
        console.warn('Could not load course structure in LessonPlannerTab:', err);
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
    const u = availableUnits.find((unit) => unit.unit_code === selectedUnitCode);
    return u?.lessons || [];
  }, [availableUnits, selectedUnitCode]);

  const selectedLesson = useMemo(
    () => availableLessons.find((l) => l.lesson_code === selectedLessonCode || l.id === selectedLessonCode),
    [availableLessons, selectedLessonCode]
  );

  // Check draft on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.title || parsed.intro || parsed.activities)) {
          setHasDraft(true);
          if (parsed.timestamp) setDraftSavedAt(parsed.timestamp);
        }
      }
    } catch {}
  }, []);

  // Auto-save draft strictly after actual user edit
  useEffect(() => {
    if (!isCreating || !userEditedRef.current) return;
    const timer = setTimeout(() => {
      try {
        const draftData = {
          title,
          subject,
          grade,
          term,
          duration,
          schoolName,
          teachingMode,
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
          timestamp: Date.now(),
        };
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
        setHasDraft(true);
        setDraftSavedAt(draftData.timestamp);
      } catch {}
    }, 500);
    return () => clearTimeout(timer);
  }, [
    isCreating,
    title,
    subject,
    grade,
    term,
    duration,
    schoolName,
    teachingMode,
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
  ]);

  const handleCloseCreateModal = () => {
    if (isDirty) {
      const confirmExit = window.confirm(
        'لديك تغييرات غير محفوظة في خطة الدرس. هل أنت متأكد من الإغلاق؟'
      );
      if (!confirmExit) return;
    }
    setIsCreating(false);
    setWizardStep(1);
    setIsDirty(false);
    userEditedRef.current = false;
    onCloseCreate?.();
  };

  useModalBackHandler(isCreating, handleCloseCreateModal, 'lesson-planner-create');
  useModalBackHandler(
    isBulkOpen,
    () => {
      if (!bulkGenerating) setIsBulkOpen(false);
    },
    'lesson-planner-bulk'
  );
  useModalBackHandler(Boolean(planToDelete), () => setPlanToDelete(null), 'lesson-planner-delete');

  useEffect(() => {
    if (!isCreating && !planToDelete && !isBulkOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (planToDelete) setPlanToDelete(null);
        else if (isBulkOpen) setIsBulkOpen(false);
        else if (isCreating) handleCloseCreateModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreating, isDirty, planToDelete, isBulkOpen]);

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
      if (d.schoolName !== undefined) setSchoolName(d.schoolName);
      if (d.teachingMode) setTeachingMode(d.teachingMode);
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

      userEditedRef.current = true;
      setIsDirty(true);
      setIsCreating(true);
      setWizardStep(1);
      showToast('تمت استعادة مسودة التحضير بنجاح!', 'success');
    } catch {
      showToast('تعذر استعادة المسودة.', 'error');
    }
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasDraft(false);
      setDraftSavedAt(null);
      showToast('تم تجاهل وحذف المسودة.', 'info');
    } catch {}
  };

  const unitDropdownOptions: DropdownOption[] = useMemo(
    () =>
      availableUnits.map((u, idx) => ({
        value: u.unit_code,
        label: u.unit_name,
        badge: u.lessons ? `${u.lessons.length} دروس` : undefined,
        badgeColor: 'blue' as const,
        description: `الوحدة ${idx + 1}`,
      })),
    [availableUnits]
  );

  const lessonDropdownOptions: DropdownOption[] = useMemo(
    () =>
      availableLessons.map((l, idx) => ({
        value: l.lesson_code || l.id || '',
        label: l.lesson_name,
        badge: l.order_index ? `الدرس ${l.order_index}` : undefined,
        badgeColor: 'emerald' as const,
        description: `الدرس ${l.order_index || idx + 1}`,
      })),
    [availableLessons]
  );

  // Smart AI / Curriculum Plan Generation (honors teachingMode)
  const handleSmartAIGenerate = async () => {
    const lessonName = title.trim() || selectedLesson?.lesson_name || 'الدرس المنهجي';
    setGeneratingAI(true);
    try {
      const { plan: generated, usedAI } = await generateSmartLessonPlanWithAI({
        lessonName,
        subject,
        grade,
        durationMinutes: duration,
        teachingMode,
        schoolName: customSchoolName,
        courseSlug: selectedCourseSlug || undefined,
        unitCode: selectedUnitCode || undefined,
        lessonCode: selectedLessonCode || undefined,
        startPage: selectedLesson?.start_page,
        endPage: selectedLesson?.end_page,
        teacherId,
      });

      setTitle(generated.title);
      setObjectives(generated.learning_objectives);
      setStrategies(generated.teaching_strategies);
      setAids(generated.teaching_aids);
      setIntro(generated.lesson_flow.intro || '');
      setActivities(generated.lesson_flow.activities || '');
      setSummary(generated.lesson_flow.summary || '');
      setEvaluation(generated.evaluation || '');
      setHomework(generated.homework || '');
      markUserEdited();

      showToast(
        usedAI
          ? 'تم توليد التحضير الذكي بالذكاء الاصطناعي بنجاح ✨'
          : teachingMode === 'traditional'
          ? 'تم إعداد تحضير صف تقليدي متكامل (بدون المنصة) ✨'
          : 'تم إعداد التحضير الرقمي المتكامل مع منصة المدرسة الرقمية ✨',
        'success'
      );
      setWizardStep(2);
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleSavePlan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const effectiveTitle = title.trim() || selectedLesson?.lesson_name || 'خطة درس بدون عنوان';
    if (!title.trim()) setTitle(effectiveTitle);

    setSaving(true);
    try {
      await teacherService.saveLessonPlan({
        teacher_id: teacherId,
        title: effectiveTitle,
        subject,
        grade,
        term,
        duration_minutes: duration,
        teaching_mode: teachingMode,
        ...(customSchoolName ? { school_name: customSchoolName } : {}),
        course_slug: selectedCourseSlug || undefined,
        unit_code: selectedUnitCode || undefined,
        lesson_code: selectedLessonCode || undefined,
        lesson_id: selectedLessonCode || undefined,
        learning_objectives: objectives.filter((o) => o.trim()),
        teaching_strategies: strategies.filter((s) => s.trim()),
        teaching_aids: aids.filter((a) => a.trim()),
        lesson_flow: { intro, activities, summary },
        evaluation,
        homework,
        is_public: true,
      });

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        setHasDraft(false);
        setDraftSavedAt(null);
      } catch {}
      setIsDirty(false);
      userEditedRef.current = false;
      showToast('تم حفظ خطة الدرس في دفتر التحضير بنجاح!', 'success');
      setIsCreating(false);
      setWizardStep(1);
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
    const objs = (plan.learning_objectives || [])
      .slice(0, 3)
      .map((obj, i) => `${i + 1}. ${obj}`)
      .join('\n');
    const teacherHeader = teacherProfile?.full_name ? `👨‍🏫 *المعلم:* ${teacherProfile.full_name}\n` : '';
    const isTraditional = plan.teaching_mode === 'traditional';
    const text = `🇾🇪 *خطة تحضير درس: ${plan.title}*\n${teacherHeader}📚 *المادة:* ${plan.subject} • الصف ${plan.grade}\n⏱️ *الزمن:* ${plan.duration_minutes || 45} دقيقة\n🎯 *الأهداف:*\n${objs}${isTraditional ? '' : '\n🔗 تم الإعداد عبر LMS Yemen'}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = async (plan: LessonPlan) => {
    const resolvedPlan: LessonPlan = {
      ...plan,
      school_name: plan.school_name || resolvedSchoolName,
      teaching_mode: plan.teaching_mode || teachingMode,
    };
    setSelectedPlanForPrint(resolvedPlan);
    try {
      const ok = await printMoeDocument({
        elementId: 'moe-printable-lesson-plan',
        title: resolvedPlan.title || 'خطة تحضير درس A4',
        bodyClass: 'printing-moe-plan',
        onAfterPrint: () => setSelectedPlanForPrint(null),
      });
      if (!ok) {
        setSelectedPlanForPrint(null);
        showToast('تعذر تحضير خطة الدرس للطباعة.', 'error');
      }
    } catch {
      setSelectedPlanForPrint(null);
      showToast('حدث خطأ أثناء تحضير خطة الدرس للطباعة.', 'error');
    }
  };

  const draftPreviewPlan: LessonPlan = {
    id: 'draft-preview-plan',
    teacher_id: teacherId,
    title: title.trim() || selectedLesson?.lesson_name || 'خطة درس جديدة',
    subject,
    grade,
    term,
    duration_minutes: duration,
    school_name: resolvedSchoolName,
    teaching_mode: teachingMode,
    learning_objectives: objectives.filter((o) => o.trim()),
    teaching_strategies: strategies.filter((s) => s.trim()),
    teaching_aids: aids.filter((a) => a.trim()),
    lesson_flow: { intro, activities, summary },
    evaluation,
    homework,
    is_public: true,
  };

  return (
    <div
      className={`space-y-4 sm:space-y-6 ${isMobileApp() ? 'pb-6 md:pb-12' : 'pb-28 md:pb-12'}`}
      dir="rtl"
      onScroll={handlePlannerScroll}
    >
      {/* MoE Official Printable Portal */}
      <PrintableLessonPlan plan={selectedPlanForPrint} />

      {/* ========================================================================= */}
      {/* SMART 3-STEP LESSON PLAN WIZARD (WEB & MOBILE)                           */}
      {/* ========================================================================= */}
      {isCreating ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5 text-slate-900 dark:text-white">
          {/* Smart Mobile Autohide Header / Stepper Bar */}
          <div
            className={`transition-all duration-200 overflow-hidden ${
              !isWizardBarVisible ? 'sm:max-h-40 max-h-0 opacity-0 sm:opacity-100 pointer-events-none sm:pointer-events-auto' : 'max-h-60 opacity-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  aria-label="العودة لقائمة الخطط"
                  className="p-2 min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white truncate">
                    معالج تحضير الدرس الذكي
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {teachingMode === 'traditional' ? 'صف تقليدي (بدون المنصة)' : 'منصة المدرسة الرقمية'} • {duration} دقيقة
                  </p>
                </div>
              </div>

              {/* 3-Step Horizontal Wizard Progress Pills */}
              <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { step: 1 as PlanWizardStep, label: '١. الدرس والمنهاج' },
                  { step: 2 as PlanWizardStep, label: '٢. الأهداف وسير الحصة' },
                  { step: 3 as PlanWizardStep, label: '٣. المراجعة والحفظ' },
                ].map((tab) => {
                  const isActive = wizardStep === tab.step;
                  const isPassed = wizardStep > tab.step;
                  return (
                    <button
                      key={tab.step}
                      type="button"
                      onClick={() => setWizardStep(tab.step)}
                      className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-black whitespace-nowrap border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20'
                          : isPassed
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {isPassed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mobile Reveal Pill when Wizard Bar is Autohidden */}
          {!isWizardBarVisible && (
            <button
              type="button"
              onClick={resetPlannerBar}
              className="sm:hidden w-full py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-black border border-blue-200 dark:border-blue-500/30"
            >
              إظهار شريط الخطوات (خطوة {wizardStep} من ٣) ↑
            </button>
          )}

          {/* STEP 1: الدرس والمنهاج */}
          {wizardStep === 1 && (
            <div className="space-y-5">
              {/* Teaching Mode Selector Cards */}
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-800 dark:text-slate-200">
                  نمط التدريس وإعداد التحضير
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTeachingMode('lms_yemen');
                      markUserEdited();
                    }}
                    className={`p-4 min-h-[76px] rounded-2xl border-2 text-right flex items-start gap-3 transition-all cursor-pointer ${
                      teachingMode === 'lms_yemen'
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/35 text-slate-900 dark:text-white ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-xs font-black">منصة المدرسة الرقمية (LMS Yemen)</div>
                      <p className="text-[11px] opacity-80 leading-relaxed">
                        يدمج الأنشطة الرقمية ومحاكاة PhET وبنك الأسئلة المؤتمت
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTeachingMode('traditional');
                      markUserEdited();
                    }}
                    className={`p-4 min-h-[76px] rounded-2xl border-2 text-right flex items-start gap-3 transition-all cursor-pointer ${
                      teachingMode === 'traditional'
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/35 text-slate-900 dark:text-white ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-xs font-black">صف تقليدي (بدون المنصة)</div>
                      <p className="text-[11px] opacity-80 leading-relaxed">
                        كتاب مدرسي وسبورة ودفاتر وأنشطة صفية تقليدية خالصة
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Curriculum Picker */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <CurriculumCoursePicker
                  courses={courses}
                  selectedCourseSlug={selectedCourseSlug}
                  onSelectCourse={(val, matchedCourse) => {
                    setSelectedCourseSlug(val);
                    setSelectedUnitCode('');
                    setSelectedLessonCode('');
                    if (matchedCourse?.subject) setSubject(matchedCourse.subject);
                    if (matchedCourse?.grade) setGrade(String(matchedCourse.grade));
                  }}
                  teacherProfile={teacherProfile}
                  label="المقرر الدراسي المنهاجي"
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
                    onChange={(val, opt) => {
                      setSelectedLessonCode(val);
                      if (opt && !title.trim()) {
                        setTitle(opt.label);
                      }
                    }}
                    disabled={loadingStructure || availableLessons.length === 0}
                    placeholder="اختر الدرس..."
                    searchPlaceholder="ابحث باسم الدرس..."
                    size="sm"
                    allowClear={true}
                  />
                </div>

                {/* AI Smart Generation CTA */}
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSmartAIGenerate}
                    disabled={generatingAI}
                    className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-l from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20 disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {generatingAI ? 'جاري التوليد الذكي...' : 'توليد ذكي بالذكاء الاصطناعي ✨'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Lesson Title, School Name, Grade 1-12, Subject, Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5">
                    عنوان الدرس *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      markUserEdited();
                    }}
                    placeholder="مثال: قوانين نيوتن للحركة"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-500" />
                    <span>اسم المدرسة (افتراضياً من ملفك الشخصي — عدّله عند التخصيص)</span>
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => {
                      setSchoolName(e.target.value);
                      markUserEdited();
                    }}
                    placeholder={defaultProfileSchool || 'المدرسة (اختياري)'}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المادة</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  />
                </div>

                <div>
                  <SearchableDropdown
                    label="الصف (١–١٢)"
                    options={gradeDropdownOptions}
                    value={grade}
                    onChange={(val) => {
                      setGrade(val || '10');
                      markUserEdited();
                    }}
                    placeholder="الصف..."
                    size="sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الفصل</label>
                  <select
                    value={term}
                    onChange={(e) => {
                      setTerm(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="1">الأول</option>
                    <option value="2">الثاني</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المدة (د)</label>
                  <select
                    value={duration}
                    onChange={(e) => {
                      setDuration(Number(e.target.value));
                      markUserEdited();
                    }}
                    className="w-full min-h-[44px] px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value={45}>45 دقيقة (حصة)</option>
                    <option value={90}>90 دقيقة (حصتان)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="px-6 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer"
                >
                  <span>التالي: الأهداف وسير الحصة</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: الأهداف وسير الحصة (with all restored pedagogy fields) */}
          {wizardStep === 2 && (
            <div className="space-y-5">
              {/* Objectives Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-900 dark:text-white">
                    الأهداف السلوكية الإجرائية
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setObjectives((prev) => [...prev, '']);
                      markUserEdited();
                    }}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 min-h-[36px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة هدف</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {objectives.map((obj, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-blue-600/15 text-blue-700 dark:text-blue-300 text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={obj}
                        onChange={(e) => {
                          const val = e.target.value;
                          setObjectives((prev) => prev.map((item, i) => (i === idx ? val : item)));
                          markUserEdited();
                        }}
                        className="flex-1 min-h-[44px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                      />
                      {objectives.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setObjectives((prev) => prev.filter((_, i) => i !== idx));
                            markUserEdited();
                          }}
                          className="p-2 min-h-[44px] min-w-[44px] text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Strategies & Aids */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5">
                    استراتيجيات التدريس (افصل بفاصلة ،)
                  </label>
                  <textarea
                    rows={2}
                    value={strategies.join('، ')}
                    onChange={(e) => {
                      setStrategies(e.target.value.split('،').map((s) => s.trim()));
                      markUserEdited();
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1.5">
                    الوسائل التعليمية (افصل بفاصلة ،)
                  </label>
                  <textarea
                    rows={2}
                    value={aids.join('، ')}
                    onChange={(e) => {
                      setAids(e.target.value.split('،').map((s) => s.trim()));
                      markUserEdited();
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Flow: Intro, Activities, Summary */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1">
                    ١. التهيئة والتمهيد
                  </label>
                  <textarea
                    rows={2}
                    value={intro}
                    onChange={(e) => {
                      setIntro(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1">
                    ٢. العرض والأنشطة الصفية
                  </label>
                  <textarea
                    rows={3}
                    value={activities}
                    onChange={(e) => {
                      setActivities(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1">
                    ٣. الملخص وغلق الدرس
                  </label>
                  <textarea
                    rows={2}
                    value={summary}
                    onChange={(e) => {
                      setSummary(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Evaluation & Homework */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1">
                    التقويم التكويني والختامي
                  </label>
                  <input
                    type="text"
                    value={evaluation}
                    onChange={(e) => {
                      setEvaluation(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full min-h-[44px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-1">
                    الواجب المنزلي
                  </label>
                  <input
                    type="text"
                    value={homework}
                    onChange={(e) => {
                      setHomework(e.target.value);
                      markUserEdited();
                    }}
                    className="w-full min-h-[44px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="px-6 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer"
                >
                  <span>التالي: المراجعة والحفظ</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: المراجعة والحفظ */}
          {wizardStep === 3 && (
            <div className="space-y-5">
              <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {draftPreviewPlan.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {subject} • الصف {grade} • {duration} دقيقة
                      {resolvedSchoolName ? ` • ${resolvedSchoolName}` : ''}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      teachingMode === 'traditional'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
                    }`}
                  >
                    {teachingMode === 'traditional' ? 'صف تقليدي' : 'منصة المدرسة الرقمية'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <span className="font-black text-blue-600 dark:text-blue-400 block">الأهداف السلوكية</span>
                    <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                      {draftPreviewPlan.learning_objectives.map((o, i) => (
                        <li key={i}>{o}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div>
                      <span className="font-black text-emerald-600 dark:text-emerald-400 block">الاستراتيجيات والوسائل</span>
                      <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                        {draftPreviewPlan.teaching_strategies.join('، ')} — {draftPreviewPlan.teaching_aids.join('، ')}
                      </p>
                    </div>
                    {homework && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-black text-amber-600 dark:text-amber-400 block">الواجب المنزلي</span>
                        <p className="text-slate-700 dark:text-slate-300 mt-0.5">{homework}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>

                <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <button
                    type="button"
                    onClick={() => handlePrint(draftPreviewPlan)}
                    className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>طباعة A4</span>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePlan()}
                    className="px-6 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{saving ? 'جاري الحفظ...' : 'حفظ الخطة'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Top Smart Autohide Header Banner */}
          <div
            className={`transition-all duration-200 overflow-hidden ${
              !isWizardBarVisible ? 'sm:max-h-40 max-h-0 opacity-0 sm:opacity-100' : 'max-h-40 opacity-100'
            }`}
          >
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-row items-center justify-between gap-2.5 sm:gap-4">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
                  <FileText className="w-5 h-5 text-blue-500 dark:text-blue-400 shrink-0" />
                  <span>دفتر التحضير الإلكتروني</span>
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0 justify-end">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsBulkOpen(true)}
                    className="px-3 sm:px-4 py-2 min-h-[44px] bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span className="hidden sm:inline">توليد خطط مقرر بالكامل</span>
                    <span className="sm:hidden">توليد</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setWizardStep(1);
                    setIsCreating(true);
                  }}
                  className="px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs md:text-sm font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">تحضير درس جديد</span>
                  <span className="sm:hidden">درس جديد</span>
                </button>
              </div>
            </div>
          </div>

          {/* Draft Restoration Banner */}
          {hasDraft && (
            <div className="bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">
                    مسودة تحضير غير محفوظة{draftSavedAt ? ` (${new Date(draftSavedAt).toLocaleTimeString('ar-YE')})` : ''}
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">يمكنك استكمالها أو حذفها.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="px-4 py-2 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استكمال</span>
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  حذف
                </button>
              </div>
            </div>
          )}

          {/* Clean Lesson Plans Grid */}
          {plans.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-3">
              <FileText className="w-12 h-12 text-slate-400 mx-auto" />
              <h3 className="font-black text-slate-900 dark:text-white text-sm">لا توجد خطط تحضير مسجلة بعد</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                أنشئ خطة تحضير ذكية متوافقة مع المعايير الوزارية بـ 3 خطوات واضحة.
              </p>
              <button
                type="button"
                onClick={() => {
                  setWizardStep(1);
                  setIsCreating(true);
                }}
                className="px-5 py-2.5 min-h-[44px] bg-blue-600 text-white rounded-xl text-xs font-black cursor-pointer"
              >
                تحضير أول درس الآن
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePlanSheet(plan)}
                      className="min-w-0 flex-1 text-right space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                          {plan.subject} • الصف {plan.grade}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            plan.teaching_mode === 'traditional'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                              : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                          }`}
                        >
                          {plan.teaching_mode === 'traditional' ? 'صف تقليدي' : 'منصة ذكية'}
                        </span>
                      </div>

                      <h3 className="font-black text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">
                        {plan.title}
                      </h3>

                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {plan.duration_minutes || 45} دقيقة • {plan.learning_objectives?.length || 0} أهداف سلوكية
                      </p>
                    </button>

                    <button
                      type="button"
                      aria-label="خيارات خطة التحضير"
                      onClick={() => setActivePlanSheet(plan)}
                      className="md:hidden min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Desktop Hover-Reveal Strip */}
                  <div className="hidden md:flex items-center justify-between gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handlePrint(plan)}
                        title="طباعة A4"
                        className="p-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWhatsAppSharePlan(plan)}
                        title="مشاركة واتساب"
                        className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                      >
                        <WhatsAppIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(plan.title);
                          setSubject(plan.subject);
                          setGrade(plan.grade);
                          setDuration(plan.duration_minutes || 45);
                          setSchoolName(plan.school_name || defaultProfileSchool);
                          setTeachingMode(plan.teaching_mode || 'lms_yemen');
                          setObjectives(plan.learning_objectives || []);
                          setStrategies(plan.teaching_strategies || []);
                          setAids(plan.teaching_aids || []);
                          setIntro(plan.lesson_flow?.intro || '');
                          setActivities(plan.lesson_flow?.activities || '');
                          setSummary(plan.lesson_flow?.summary || '');
                          setEvaluation(plan.evaluation || '');
                          setHomework(plan.homework || '');
                          setWizardStep(2);
                          setIsCreating(true);
                        }}
                        title="تحرير في المعالج"
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlanToDelete(plan.id)}
                      title="حذف الخطة"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TeacherItemActionSheet for Clean Mobile Plan Actions */}
      <TeacherItemActionSheet
        isOpen={Boolean(activePlanSheet)}
        onClose={() => setActivePlanSheet(null)}
        title={activePlanSheet?.title || ''}
        subtitle={
          activePlanSheet
            ? `${activePlanSheet.subject} • الصف ${activePlanSheet.grade}`
            : undefined
        }
        badges={
          activePlanSheet
            ? [
                {
                  label: activePlanSheet.teaching_mode === 'traditional' ? 'صف تقليدي' : 'منصة المدرسة الرقمية',
                  tone: activePlanSheet.teaching_mode === 'traditional' ? 'emerald' : 'sky',
                },
              ]
            : undefined
        }
        metadata={
          activePlanSheet
            ? [
                { label: 'المدة', value: `${activePlanSheet.duration_minutes || 45} دقيقة` },
                { label: 'الأهداف', value: `${activePlanSheet.learning_objectives?.length || 0}` },
                ...(activePlanSheet.school_name ? [{ label: 'المدرسة', value: activePlanSheet.school_name }] : []),
              ]
            : undefined
        }
        actions={
          activePlanSheet
            ? [
                {
                  id: 'print',
                  label: 'طباعة خطة التحضير A4',
                  icon: <Printer className="w-4 h-4" />,
                  variant: 'primary',
                  onClick: () => handlePrint(activePlanSheet),
                },
                {
                  id: 'whatsapp',
                  label: 'مشاركة الخطة عبر واتساب',
                  icon: <WhatsAppIcon className="w-4 h-4" />,
                  variant: 'emerald',
                  onClick: () => handleWhatsAppSharePlan(activePlanSheet),
                },
                {
                  id: 'edit',
                  label: 'فتح وتعديل في المعالج',
                  icon: <FileText className="w-4 h-4" />,
                  onClick: () => {
                    setTitle(activePlanSheet.title);
                    setSubject(activePlanSheet.subject);
                    setGrade(activePlanSheet.grade);
                    setDuration(activePlanSheet.duration_minutes || 45);
                    setSchoolName(activePlanSheet.school_name || defaultProfileSchool);
                    setTeachingMode(activePlanSheet.teaching_mode || 'lms_yemen');
                    setObjectives(activePlanSheet.learning_objectives || []);
                    setStrategies(activePlanSheet.teaching_strategies || []);
                    setAids(activePlanSheet.teaching_aids || []);
                    setIntro(activePlanSheet.lesson_flow?.intro || '');
                    setActivities(activePlanSheet.lesson_flow?.activities || '');
                    setSummary(activePlanSheet.lesson_flow?.summary || '');
                    setEvaluation(activePlanSheet.evaluation || '');
                    setHomework(activePlanSheet.homework || '');
                    setWizardStep(2);
                    setIsCreating(true);
                  },
                },
                {
                  id: 'delete',
                  label: 'حذف خطة الدرس',
                  icon: <Trash2 className="w-4 h-4" />,
                  variant: 'danger',
                  onClick: () => setPlanToDelete(activePlanSheet.id),
                },
              ]
            : []
        }
      />

      {/* Bulk Generate Modal (SuperAdmin Only) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isBulkOpen && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget && !bulkGenerating) setIsBulkOpen(false);
                }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4 text-right"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      توليد خطط مقرر بالكامل
                    </h3>
                    <button
                      type="button"
                      disabled={bulkGenerating}
                      onClick={() => setIsBulkOpen(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={bulkCourseSlug}
                    onChange={(e) => setBulkCourseSlug(e.target.value)}
                    placeholder="ph10p1"
                    className="w-full min-h-[44px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                    dir="ltr"
                  />
                  {bulkProgress && (
                    <p className="text-xs font-bold text-blue-600">
                      {bulkProgress.current} / {bulkProgress.total}
                    </p>
                  )}
                  {bulkResult && <p className="text-xs font-bold text-emerald-600">{bulkResult}</p>}
                  <button
                    type="button"
                    disabled={bulkGenerating}
                    onClick={async () => {
                      setBulkGenerating(true);
                      setBulkResult(null);
                      try {
                        const res = await bulkGenerateCourseLessonPlans(
                          teacherId,
                          bulkCourseSlug.trim(),
                          (current, total) => setBulkProgress({ current, total })
                        );
                        setBulkResult(`تم توليد ${res.created} خطة درس بنجاح ✓`);
                        onRefresh();
                      } catch {
                        setBulkResult('تعذر توليد الخطط لهذا المقرر.');
                      } finally {
                        setBulkGenerating(false);
                      }
                    }}
                    className="w-full min-h-[44px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer"
                  >
                    {bulkGenerating ? 'جاري التوليد...' : 'بدء التوليد'}
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Confirm Delete Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {planToDelete && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget) setPlanToDelete(null);
                }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4 text-right"
                >
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    تأكيد حذف خطة الدرس
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    هل أنت متأكد من رغبتك في حذف هذه الخطة؟ لا يمكن التراجع عن هذا الإجراء.
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPlanToDelete(null)}
                      className="px-4 py-2 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={confirmDeletePlan}
                      className="px-4 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                    >
                      حذف نهائي
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Floating Toast Above Modals (z-[10001]) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-[10001] pointer-events-none flex justify-center sm:justify-start"
          >
            <div
              className={`px-4 py-3 rounded-2xl shadow-xl border text-xs font-black pointer-events-auto flex items-center gap-2 ${
                toast.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-500'
                  : toast.type === 'info'
                  ? 'bg-slate-800 text-white border-slate-700'
                  : 'bg-emerald-600 text-white border-emerald-500'
              }`}
            >
              <span>{toast.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
