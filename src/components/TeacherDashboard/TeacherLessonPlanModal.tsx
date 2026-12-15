import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  FileText,
  Layers,
  HelpCircle,
  Video,
  Printer,
  Save,
  Plus,
  Trash2,
  Globe2,
  Lock,
  Sparkles,
  Award,
  Clock,
  Share2,
  Building2,
  Monitor,
  BookOpen,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  LessonPlan,
  CustomFlashcard,
  CustomQuestion,
  CustomYoutubeResource,
  CustomActivityAssets,
} from '../../services/teacherService';
import { extractYouTubeVideoId, sanitizeCustomAssets } from '../../services/lessonPlanGenerator';
import { useModalBackHandler } from '../../lib/modalBackStack';

interface TeacherLessonPlanModalProps {
  plan: LessonPlan;
  isMaster: boolean;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedPlan: Partial<LessonPlan>) => Promise<any>;
  onPrint: (plan: LessonPlan) => void;
}

type TabType = 'pedagogy' | 'flashcards' | 'questions' | 'youtube' | 'privacy';

export const TeacherLessonPlanModal: React.FC<TeacherLessonPlanModalProps> = ({
  plan,
  isMaster,
  isOpen,
  onClose,
  onSave,
  onPrint,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('pedagogy');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Editable Pedagogy State
  const [title, setTitle] = useState(plan.title);
  const [subject, setSubject] = useState(plan.subject);
  const [grade, setGrade] = useState(plan.grade);
  const [term, setTerm] = useState(plan.term || '1');
  const [duration, setDuration] = useState(plan.duration_minutes || 45);
  const [schoolName, setSchoolName] = useState(plan.school_name || '');
  const [teachingMode, setTeachingMode] = useState<'lms_yemen' | 'traditional'>(plan.teaching_mode || 'lms_yemen');
  const [objectives, setObjectives] = useState<string[]>(plan.learning_objectives || []);
  const [strategies, setStrategies] = useState<string[]>(plan.teaching_strategies || []);
  const [aids, setAids] = useState<string[]>(plan.teaching_aids || []);
  const [intro, setIntro] = useState(plan.lesson_flow?.intro || '');
  const [activities, setActivities] = useState(plan.lesson_flow?.activities || '');
  const [summary, setSummary] = useState(plan.lesson_flow?.summary || '');
  const [evaluation, setEvaluation] = useState(plan.evaluation || '');
  const [homework, setHomework] = useState(plan.homework || '');
  const [isPublic, setIsPublic] = useState(plan.is_public ?? true);

  // Custom Activities State
  const [flashcards, setFlashcards] = useState<CustomFlashcard[]>(plan.custom_activities?.flashcards || []);
  const [questions, setQuestions] = useState<CustomQuestion[]>(plan.custom_activities?.questions || []);
  const [youtubeResources, setYoutubeResources] = useState<CustomYoutubeResource[]>(
    plan.custom_activities?.youtube_resources || []
  );

  // New Flashcard Form
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  // New Question Form
  const [newQText, setNewQText] = useState('');
  const [newQType, setNewQType] = useState<'multiple_choice' | 'true_false'>('multiple_choice');
  const [newQOpt0, setNewQOpt0] = useState('');
  const [newQOpt1, setNewQOpt1] = useState('');
  const [newQOpt2, setNewQOpt2] = useState('');
  const [newQOpt3, setNewQOpt3] = useState('');
  const [newQCorrect, setNewQCorrect] = useState(0);
  const [newQExplanation, setNewQExplanation] = useState('');

  // New YouTube Form
  const [newYtTitle, setNewYtTitle] = useState('');
  const [newYtUrl, setNewYtUrl] = useState('');
  const [newYtDesc, setNewYtDesc] = useState('');

  // Sync state cleanly whenever plan prop changes
  useEffect(() => {
    setTitle(plan.title || '');
    setSubject(plan.subject || '');
    setGrade(plan.grade || '10');
    setTerm(plan.term || '1');
    setDuration(plan.duration_minutes || 45);
    setSchoolName(plan.school_name || '');
    setTeachingMode(plan.teaching_mode || 'lms_yemen');
    setObjectives(plan.learning_objectives || []);
    setStrategies(plan.teaching_strategies || []);
    setAids(plan.teaching_aids || []);
    setIntro(plan.lesson_flow?.intro || '');
    setActivities(plan.lesson_flow?.activities || '');
    setSummary(plan.lesson_flow?.summary || '');
    setEvaluation(plan.evaluation || '');
    setHomework(plan.homework || '');
    setIsPublic(plan.is_public ?? true);
    setFlashcards(plan.custom_activities?.flashcards || []);
    setQuestions(plan.custom_activities?.questions || []);
    setYoutubeResources(plan.custom_activities?.youtube_resources || []);
    setIsDirty(false);
  }, [plan?.id, isOpen]);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  const handleCloseModal = useCallback(() => {
    if (isDirty) {
      const confirmClose = window.confirm(
        'لديك تعديلات غير محفوظة في خطة الدرس والأنشطة المخصصة. هل تريد بالتأكيد الخروج دون حفظ؟'
      );
      if (!confirmClose) return;
    }
    onClose();
  }, [isDirty, onClose]);

  useModalBackHandler(isOpen, handleCloseModal, 'teacher-lesson-plan-modal');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleCloseModal]);

  if (!isOpen) return null;

  // Handlers for Objectives
  const handleAddObjective = () => {
    setObjectives((prev) => [...prev, '']);
    setIsDirty(true);
  };
  const handleRemoveObjective = (idx: number) => {
    setObjectives((prev) => prev.filter((_, i) => i !== idx));
    setIsDirty(true);
  };
  const handleObjectiveChange = (idx: number, val: string) => {
    setObjectives((prev) => prev.map((item, i) => (i === idx ? val : item)));
    setIsDirty(true);
  };

  // Handlers for Custom Flashcards
  const handleAddFlashcard = () => {
    if (!newCardFront.trim() || !newCardBack.trim()) {
      showToast('يرجى كتابة نص الوجه الأمامي والخلفي للبطاقة.', 'error');
      return;
    }
    const newCard: CustomFlashcard = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `fc-${Date.now()}`,
      front: newCardFront.trim(),
      back: newCardBack.trim(),
      is_custom: true,
      created_at: new Date().toISOString(),
    };
    setFlashcards((prev) => [...prev, newCard]);
    setNewCardFront('');
    setNewCardBack('');
    setIsDirty(true);
    showToast('تمت إضافة البطاقة التعليمية بنجاح!');
  };

  const handleRemoveFlashcard = (id?: string) => {
    setFlashcards((prev) => prev.filter((c) => c.id !== id));
    setIsDirty(true);
  };

  // Handlers for Custom Questions (Unified ['صح', 'خطأ'])
  const handleAddQuestion = () => {
    if (!newQText.trim()) {
      showToast('يرجى كتابة نص السؤال.', 'error');
      return;
    }

    const options =
      newQType === 'true_false'
        ? ['صح', 'خطأ']
        : [newQOpt0.trim(), newQOpt1.trim(), newQOpt2.trim(), newQOpt3.trim()].filter(Boolean);

    if (newQType === 'multiple_choice' && options.length < 2) {
      showToast('يرجى إدخال خيارين على الأقل للسؤال.', 'error');
      return;
    }

    const newQuestion: CustomQuestion = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `q-${Date.now()}`,
      question: newQText.trim(),
      question_text: newQText.trim(),
      question_type: newQType,
      options,
      correct_option: newQCorrect < options.length ? newQCorrect : 0,
      correct_answer: options[newQCorrect] || options[0],
      explanation: newQExplanation.trim(),
      is_custom: true,
      created_at: new Date().toISOString(),
    };

    setQuestions((prev) => [...prev, newQuestion]);
    setNewQText('');
    setNewQOpt0('');
    setNewQOpt1('');
    setNewQOpt2('');
    setNewQOpt3('');
    setNewQExplanation('');
    setIsDirty(true);
    showToast('تمت إضافة السؤال التقويمي بنجاح!');
  };

  const handleRemoveQuestion = (id?: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setIsDirty(true);
  };

  // Handlers for Custom YouTube Videos
  const handleAddYoutube = () => {
    if (!newYtUrl.trim()) {
      showToast('يرجى إدخال رابط فيديو يوتيوب أو معرف الفيديو.', 'error');
      return;
    }
    const cleanId = extractYouTubeVideoId(newYtUrl);
    if (!cleanId) {
      showToast('رابط يوتيوب غير صالح.', 'error');
      return;
    }

    const newVideo: CustomYoutubeResource = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `yt-${Date.now()}`,
      video_id: cleanId,
      url: newYtUrl.trim(),
      title: newYtTitle.trim() || 'شرح فيديو إضافي',
      description: newYtDesc.trim(),
      is_custom: true,
      created_at: new Date().toISOString(),
    };

    setYoutubeResources((prev) => [...prev, newVideo]);
    setNewYtTitle('');
    setNewYtUrl('');
    setNewYtDesc('');
    setIsDirty(true);
    showToast('تمت إضافة فيديو الشرح بنجاح!');
  };

  const handleRemoveYoutube = (id?: string) => {
    setYoutubeResources((prev) => prev.filter((y) => y.id !== id));
    setIsDirty(true);
  };

  // Save changes
  const handleSaveAll = async () => {
    if (!title.trim()) {
      showToast('يرجى إدخال عنوان خطة الدرس.', 'error');
      return;
    }
    setSaving(true);
    try {
      const sanitizedAssets: CustomActivityAssets = sanitizeCustomAssets({
        flashcards,
        questions,
        youtube_resources: youtubeResources,
      });

      const updatedPayload: Partial<LessonPlan> = {
        title: title.trim(),
        subject,
        grade,
        term,
        duration_minutes: duration,
        teaching_mode: teachingMode,
        ...(schoolName.trim() ? { school_name: schoolName.trim() } : {}),
        learning_objectives: objectives.filter((o) => o.trim()),
        teaching_strategies: strategies.filter((s) => s.trim()),
        teaching_aids: aids.filter((a) => a.trim()),
        lesson_flow: { intro, activities, summary },
        evaluation,
        homework,
        is_public: isPublic,
        is_master: false,
        custom_activities: sanitizedAssets,
      };

      await onSave(updatedPayload);
      setIsDirty(false);
      showToast('تم حفظ خطة الدرس والأنشطة المخصصة بنجاح!');
      setTimeout(() => onClose(), 900);
    } catch (err) {
      console.error('Failed to save lesson plan:', err);
      showToast('حدث خطأ أثناء حفظ الخطة. يرجى المحاولة ثانية.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const modalMarkup = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-md overflow-y-auto cursor-pointer"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleCloseModal();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto cursor-default text-slate-900 dark:text-white"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/15 dark:bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <FileText size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">{title}</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-400/30">
                  {subject} • الصف {grade}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isMaster ? 'خطة نموذجية معتمدة من المنهاج الوزاري' : 'نسختك المخصصة في دفتر التحضير'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onPrint({
                  ...plan,
                  title,
                  subject,
                  grade,
                  term,
                  duration_minutes: duration,
                  school_name: schoolName.trim() || plan.school_name,
                  teaching_mode: teachingMode,
                  learning_objectives: objectives,
                  teaching_strategies: strategies,
                  teaching_aids: aids,
                  lesson_flow: { intro, activities, summary },
                  evaluation,
                  homework,
                })
              }
              className="px-3 py-2 min-h-[44px] rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="طباعة نموذج التحضير الوزاري A4"
            >
              <Printer size={15} className="text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">طباعة A4</span>
            </button>

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="إغلاق"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-rose-500/20 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition-all cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 bg-slate-100/80 dark:bg-slate-900/90 border-b border-slate-200 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs font-bold shrink-0">
          {[
            { id: 'pedagogy' as TabType, label: 'خطة وسير الدرس', icon: <FileText size={15} />, activeCls: 'bg-blue-600 text-white shadow-sm' },
            {
              id: 'flashcards' as TabType,
              label: 'البطاقات التعليمية',
              count: flashcards.length,
              icon: <Layers size={15} />,
              activeCls: 'bg-amber-600 text-white shadow-sm',
            },
            {
              id: 'questions' as TabType,
              label: 'الأسئلة التكوينية',
              count: questions.length,
              icon: <HelpCircle size={15} />,
              activeCls: 'bg-sky-600 text-white shadow-sm',
            },
            {
              id: 'youtube' as TabType,
              label: 'فيديو يوتيوب',
              count: youtubeResources.length,
              icon: <Video size={15} />,
              activeCls: 'bg-rose-600 text-white shadow-sm',
            },
            {
              id: 'privacy' as TabType,
              label: 'الخصوصية والنشر',
              icon: isPublic ? <Globe2 size={15} /> : <Lock size={15} />,
              activeCls: 'bg-emerald-600 text-white shadow-sm',
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? t.activeCls
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/60'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined && t.count > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 bg-white/20 rounded-full font-black">{t.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-right">
          {activeTab === 'pedagogy' && (
            <div className="space-y-5">
              {/* Teaching Mode & School Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                    عنوان الدرس *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Building2 size={13} className="text-blue-500" />
                    <span>اسم المدرسة (للطباعة A4)</span>
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => {
                      setSchoolName(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="اختياري — افتراضياً من ملفك الشخصي"
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Teaching Mode Switch */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTeachingMode('lms_yemen');
                    setIsDirty(true);
                  }}
                  className={`p-3 min-h-[44px] rounded-2xl border text-right flex items-center gap-2.5 transition-all cursor-pointer ${
                    teachingMode === 'lms_yemen'
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Monitor size={18} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="text-xs font-black">منصة المدرسة الرقمية</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTeachingMode('traditional');
                    setIsDirty(true);
                  }}
                  className={`p-3 min-h-[44px] rounded-2xl border text-right flex items-center gap-2.5 transition-all cursor-pointer ${
                    teachingMode === 'traditional'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <BookOpen size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-black">صف تقليدي (بدون المنصة)</span>
                </button>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-950/70 p-4 rounded-2xl border border-slate-200 dark:border-white/5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">المادة</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">الصف</label>
                  <input
                    type="text"
                    value={grade}
                    onChange={(e) => {
                      setGrade(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">الفصل</label>
                  <input
                    type="text"
                    value={term}
                    onChange={(e) => {
                      setTerm(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">الزمن (دقيقة)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => {
                      setDuration(Number(e.target.value));
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Behavioral Objectives */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500" />
                    الأهداف السلوكية الإجرائية
                  </label>
                  <button
                    type="button"
                    onClick={handleAddObjective}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 min-h-[36px] cursor-pointer"
                  >
                    <Plus size={14} /> إضافة هدف
                  </button>
                </div>

                <div className="space-y-2">
                  {objectives.map((obj, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-black flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <input
                        type="text"
                        value={obj}
                        onChange={(e) => handleObjectiveChange(i, e.target.value)}
                        className="flex-1 min-h-[44px] bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:border-blue-500 outline-none"
                      />
                      {objectives.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveObjective(i)}
                          className="p-2 min-h-[44px] min-w-[44px] text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Strategies & Aids */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-900 dark:text-white">استراتيجيات التدريس</label>
                  <textarea
                    rows={3}
                    value={strategies.join('، ')}
                    onChange={(e) => {
                      setStrategies(e.target.value.split('،').map((s) => s.trim()));
                      setIsDirty(true);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-slate-200"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-900 dark:text-white">الوسائل والمصادر التعليمية</label>
                  <textarea
                    rows={3}
                    value={aids.join('، ')}
                    onChange={(e) => {
                      setAids(e.target.value.split('،').map((s) => s.trim()));
                      setIsDirty(true);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Lesson Flow */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock size={14} className="text-cyan-600 dark:text-cyan-400" />
                  سير الحصة والأنشطة الصفية
                </label>

                <div className="space-y-3">
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200 dark:border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-amber-700 dark:text-amber-400">1. التهيئة والتمهيد</span>
                    <textarea
                      rows={2}
                      value={intro}
                      onChange={(e) => {
                        setIntro(e.target.value);
                        setIsDirty(true);
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-200"
                    />
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200 dark:border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-blue-700 dark:text-blue-400">2. العرض والأنشطة</span>
                    <textarea
                      rows={3}
                      value={activities}
                      onChange={(e) => {
                        setActivities(e.target.value);
                        setIsDirty(true);
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-200"
                    />
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200 dark:border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">3. الملخص وغلق الدرس</span>
                    <textarea
                      rows={2}
                      value={summary}
                      onChange={(e) => {
                        setSummary(e.target.value);
                        setIsDirty(true);
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-200"
                    />
                  </div>
                </div>
              </div>

              {/* Evaluation & Homework */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-900 dark:text-white">التقويم التكويني والختامي</label>
                  <input
                    type="text"
                    value={evaluation}
                    onChange={(e) => {
                      setEvaluation(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-900 dark:text-white">الواجب والأنشطة المنزلية</label>
                  <input
                    type="text"
                    value={homework}
                    onChange={(e) => {
                      setHomework(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOM FLASHCARDS */}
          {activeTab === 'flashcards' && (
            <div className="space-y-5">
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/20 p-4 rounded-2xl text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                أضف بطاقات مفاهيم ومصطلحات لهذا الدرس لترسيخها لدى طلابك.
              </div>

              <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-white/10 p-4 rounded-2xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      الوجه الأمامي (المفهوم)
                    </label>
                    <textarea
                      rows={2}
                      value={newCardFront}
                      onChange={(e) => setNewCardFront(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      الوجه الخلفي (الشرح)
                    </label>
                    <textarea
                      rows={2}
                      value={newCardBack}
                      onChange={(e) => setNewCardBack(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddFlashcard}
                    className="px-4 py-2 min-h-[44px] bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة البطاقة
                  </button>
                </div>
              </div>

              {flashcards.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">لا توجد بطاقات مضافة بعد.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {flashcards.map((card, i) => (
                    <div
                      key={card.id || i}
                      className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-white/5 relative"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveFlashcard(card.id)}
                        className="absolute top-2.5 left-2.5 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-full">
                        بطاقة {i + 1}
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-1.5">{card.front}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 border-t border-slate-200 dark:border-white/5 pt-1.5">
                        {card.back}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM QUESTIONS */}
          {activeTab === 'questions' && (
            <div className="space-y-5">
              <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-white/10 p-4 rounded-2xl space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Plus size={14} className="text-sky-600 dark:text-sky-400" />
                    إضافة سؤال تقويمي جديد
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewQType('multiple_choice')}
                      className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
                        newQType === 'multiple_choice'
                          ? 'bg-sky-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      اختيار من متعدد
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewQType('true_false')}
                      className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
                        newQType === 'true_false'
                          ? 'bg-sky-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      صح أو خطأ
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={newQText}
                  onChange={(e) => setNewQText(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white"
                  placeholder="اكتب نص السؤال هنا..."
                />

                {newQType === 'multiple_choice' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { val: newQOpt0, set: setNewQOpt0, idx: 0, label: 'أ' },
                      { val: newQOpt1, set: setNewQOpt1, idx: 1, label: 'ب' },
                      { val: newQOpt2, set: setNewQOpt2, idx: 2, label: 'ج' },
                      { val: newQOpt3, set: setNewQOpt3, idx: 3, label: 'د' },
                    ].map((opt) => (
                      <div
                        key={opt.idx}
                        className={`flex items-center gap-2 p-2 rounded-xl border ${
                          newQCorrect === opt.idx
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setNewQCorrect(opt.idx)}
                          className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center cursor-pointer ${
                            newQCorrect === opt.idx
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                        <input
                          type="text"
                          value={opt.val}
                          onChange={(e) => opt.set(e.target.value)}
                          placeholder={`الخيار (${opt.label})`}
                          className="flex-1 bg-transparent text-xs outline-none"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setNewQCorrect(0)}
                      className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                        newQCorrect === 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      صح
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewQCorrect(1)}
                      className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                        newQCorrect === 1
                          ? 'bg-rose-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      خطأ
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  value={newQExplanation}
                  onChange={(e) => setNewQExplanation(e.target.value)}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                  placeholder="التوضيح وشرح الحل (اختياري)..."
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="px-4 py-2 min-h-[44px] bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة السؤال
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {questions.map((q, i) => (
                  <div
                    key={q.id || i}
                    className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-white/5 space-y-2 relative"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(q.id)}
                      className="absolute top-3 left-3 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-400 text-[10px] font-black flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {q.question_text || q.question}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] pr-7">
                      {q.options.map((opt, idx) => (
                        <div
                          key={idx}
                          className={`p-1.5 rounded-lg border ${
                            idx === q.correct_option
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/5'
                          }`}
                        >
                          {opt} {idx === q.correct_option && '✓'}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: YOUTUBE */}
          {activeTab === 'youtube' && (
            <div className="space-y-5">
              <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-white/10 p-4 rounded-2xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newYtTitle}
                    onChange={(e) => setNewYtTitle(e.target.value)}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                    placeholder="عنوان الفيديو"
                  />
                  <input
                    type="text"
                    value={newYtUrl}
                    onChange={(e) => setNewYtUrl(e.target.value)}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-left"
                    placeholder="https://youtu.be/..."
                    dir="ltr"
                  />
                </div>
                <input
                  type="text"
                  value={newYtDesc}
                  onChange={(e) => setNewYtDesc(e.target.value)}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                  placeholder="توجيه للطلاب (اختياري)..."
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddYoutube}
                    className="px-4 py-2 min-h-[44px] bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة الفيديو
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {youtubeResources.map((yt, i) => (
                  <div
                    key={yt.id || i}
                    className="bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-white/5 flex gap-3 items-center relative"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveYoutube(yt.id)}
                      className="absolute top-2 left-2 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="min-w-0 flex-1 pr-1">
                      <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">{yt.title}</h5>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {yt.description || 'فيديو شرح'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: PRIVACY */}
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsPublic(false);
                    setIsDirty(true);
                  }}
                  className={`p-4 min-h-[84px] rounded-2xl border text-right cursor-pointer transition-all ${
                    !isPublic
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 ring-2 ring-amber-500/20'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <Lock size={15} className="text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-black">خاص بي فقط</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    متاح لك ولفصولك الدراسية المرتبطة.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPublic(true);
                    setIsDirty(true);
                  }}
                  className={`p-4 min-h-[84px] rounded-2xl border text-right cursor-pointer transition-all ${
                    isPublic
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <Globe2 size={15} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-black">مشاركة عامة مع معلمي اليمن</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    يظهر في مكتبة التحضير المشتركة لتبادل الخبرات.
                  </p>
                </button>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-500/20 p-4 rounded-2xl flex items-start gap-3">
                <Award size={20} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    متوافق مع التوجيه التربوي بوزارة التربية والتعليم
                  </span>
                  <p className="leading-relaxed">
                    تلتزم الخطة بعناصر دفتر التحضير المعتمد: الأهداف السلوكية، الاستراتيجيات، الوسائل، سير الحصة، والتقويم.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer with Inline Toast & pb-safe */}
        <div className="p-4 pb-safe bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs min-h-[28px]">
            {toast && (
              <span
                className={`font-bold px-3 py-1 rounded-full border ${
                  toast.type === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/30'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                }`}
              >
                {toast.message}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="px-6 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التخصيص والأنشطة'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalMarkup, document.body);
  }
  return modalMarkup;
};
