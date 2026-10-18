import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText,
  Sparkles,
  Printer,
  Radio,
  Layers,
  HelpCircle,
  Video,
  Globe2,
  Lock,
  Eye,
  Check,
  Plus,
  Trash2,
  Edit3,
  BookOpen,
  MonitorPlay,
  Presentation,
  Cpu,
  Trophy,
  Users,
  Compass,
  Gamepad2,
  Rocket,
  Clock,
  MessageSquare,
  Save,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sliders,
  Send,
  Sparkle
} from 'lucide-react';
import type { 
  LessonPlan, 
  CustomFlashcard, 
  CustomQuestion, 
  CustomYoutubeResource,
  CustomActivityAssets,
  TeacherQuiz,
  TeacherQuizQuestion
} from '../../services/teacherService';
import { extractYouTubeVideoId, sanitizeCustomAssets } from '../../services/lessonPlanGenerator';
import { PrintableQuizPaper } from './PrintableQuizPaper';
import type { LessonActivityData } from '../LessonActivityViewer';

interface TeacherLessonStudioProps {
  data: LessonActivityData;
  plan: LessonPlan;
  isMaster: boolean;
  effectiveFlashcards: any[];
  effectiveQuestions: any[];
  effectiveYoutube: any[];
  customCounts: { flashcards: number; questions: number; youtube: number };
  activityVisibility: Record<string, boolean>;
  teacherAnnouncement: string;
  recommendedActivity: string | null;
  onPreviewAsStudent: () => void;
  onLaunchActivity: (activityId: string) => void;
  onPrintPlan: () => void;
  onStartLiveSession?: () => void;
  onSavePlan: (updates: Partial<LessonPlan>) => Promise<any>;
}

type StudioTab = 'overview' | 'pathway' | 'flashcards' | 'questions' | 'youtube' | 'moe_plan';

export const TeacherLessonStudio: React.FC<TeacherLessonStudioProps> = ({
  data,
  plan,
  isMaster,
  effectiveFlashcards,
  effectiveQuestions,
  effectiveYoutube,
  customCounts,
  activityVisibility,
  teacherAnnouncement,
  recommendedActivity,
  onPreviewAsStudent,
  onLaunchActivity,
  onPrintPlan,
  onStartLiveSession,
  onSavePlan
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('overview');
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);

  // Editable Teacher Guidance / Announcement
  const [announcementText, setAnnouncementText] = useState(teacherAnnouncement || '');
  const [isAnnouncementDirty, setIsAnnouncementDirty] = useState(false);

  // Editable Pedagogy / MoE state
  const [title, setTitle] = useState(plan.title);
  const [subject, setSubject] = useState(plan.subject);
  const [grade, setGrade] = useState(plan.grade);
  const [term, setTerm] = useState(plan.term || '1');
  const [duration, setDuration] = useState(plan.duration_minutes || 45);
  const [objectives, setObjectives] = useState<string[]>(plan.learning_objectives || []);
  const [strategies, setStrategies] = useState<string[]>(plan.teaching_strategies || []);
  const [aids, setAids] = useState<string[]>(plan.teaching_aids || []);
  const [intro, setIntro] = useState(plan.lesson_flow?.intro || '');
  const [activities, setActivities] = useState(plan.lesson_flow?.activities || '');
  const [summary, setSummary] = useState(plan.lesson_flow?.summary || '');
  const [homework, setHomework] = useState(plan.homework || '');
  const [isPublic, setIsPublic] = useState(plan.is_public ?? true);

  // Editable Custom Assets State
  const [flashcards, setFlashcards] = useState<CustomFlashcard[]>(
    plan.custom_activities?.flashcards || []
  );
  const [questions, setQuestions] = useState<CustomQuestion[]>(
    plan.custom_activities?.questions || []
  );
  const [youtubeResources, setYoutubeResources] = useState<CustomYoutubeResource[]>(
    plan.custom_activities?.youtube_resources || []
  );

  // Local visibility overrides
  const [visibility, setVisibility] = useState<Record<string, boolean>>(activityVisibility || {});
  const [currentRecommended, setCurrentRecommended] = useState<string | null>(recommendedActivity);

  // Form states for adding items
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  const [newQText, setNewQText] = useState('');
  const [newQType, setNewQType] = useState<'multiple_choice' | 'true_false'>('multiple_choice');
  const [newQOpt0, setNewQOpt0] = useState('');
  const [newQOpt1, setNewQOpt1] = useState('');
  const [newQOpt2, setNewQOpt2] = useState('');
  const [newQOpt3, setNewQOpt3] = useState('');
  const [newQCorrect, setNewQCorrect] = useState(0);
  const [newQExplanation, setNewQExplanation] = useState('');

  const [newYtTitle, setNewYtTitle] = useState('');
  const [newYtUrl, setNewYtUrl] = useState('');
  const [newYtDesc, setNewYtDesc] = useState('');

  // Tab 1: Phase Filter state
  const [activityPhaseFilter, setActivityPhaseFilter] = useState<'all' | 'explore' | 'practice' | 'apply'>('all');

  // Tab 2: Editable Phase Durations state
  const initialPhaseDurations = plan.custom_activities?.phase_durations || {
    explore: 15,
    practice: 20,
    apply: 10
  };
  const [exploreDuration, setExploreDuration] = useState(initialPhaseDurations.explore ?? 15);
  const [practiceDuration, setPracticeDuration] = useState(initialPhaseDurations.practice ?? 20);
  const [applyDuration, setApplyDuration] = useState(initialPhaseDurations.apply ?? 10);
  const [isPhaseDirty, setIsPhaseDirty] = useState(false);

  const calculatedTotalDuration = (Number(exploreDuration) || 0) + (Number(practiceDuration) || 0) + (Number(applyDuration) || 0);

  // Tab 4: Printable Quiz Paper state
  const [isPrintingQuiz, setIsPrintingQuiz] = useState(false);

  const triggerToast = (msg: string, type: 'success' | 'warning' = 'success') => {
    setSaveToast({ message: msg, type });
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleSavePhaseDurations = async () => {
    setSaving(true);
    try {
      const customActs = {
        ...(plan.custom_activities || {}),
        phase_durations: {
          explore: Number(exploreDuration) || 15,
          practice: Number(practiceDuration) || 20,
          apply: Number(applyDuration) || 10
        }
      };
      await onSavePlan({
        duration_minutes: calculatedTotalDuration,
        custom_activities: customActs
      });
      setDuration(calculatedTotalDuration);
      setIsPhaseDirty(false);
      triggerToast('تم حفظ أزمنة مراحل الحصة وتحديث زمن الدرس بنجاح ✨');
    } catch (err) {
      triggerToast('فشل حفظ أزمنة المراحل', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintQuizPaper = () => {
    if (effectiveQuestions.length === 0) {
      triggerToast('لا توجد أسئلة متاحة لطباعتها في هذا الدرس. أضف أسئلة أولاً.', 'warning');
      return;
    }
    setIsPrintingQuiz(true);
    document.body.classList.add('printing-moe-quiz');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-moe-quiz');
        setIsPrintingQuiz(false);
      }, 1000);
    }, 300);
  };

  // Activity definition list with readiness flags
  const isEnglishCourse = data.subject_name === 'English' || (data.subject_code || '').toLowerCase().startsWith('en') || (data.course_slug || '').toLowerCase().startsWith('en');
  const gradeMatch = (data.course_slug || data.subject_code || '').match(/(\d+)/);
  const courseGrade = gradeMatch ? parseInt(gradeMatch[1], 10) : 0;
  const isPrimaryGrade = courseGrade >= 1 && courseGrade <= 6;
  const hasHtml = !isPrimaryGrade && !isEnglishCourse && !!(data?.lesson_html || data?.htmlfolder || data?.html_file_enabled || data?.html_view_enabled || (data?.subject_code && data?.unit_code && data?.lesson_code));
  const hasPrinted = !!((data?.start_page && data?.end_page) || (data?.subject_code && data?.unit_code && data?.lesson_code));
  const hasVideos = !!(effectiveYoutube && effectiveYoutube.length > 0);
  const hasClassrooms = !!((data?.classrooms && data.classrooms.length > 0) || (data?.classroomsid && data.classroomsid.length > 0) || data?.classroom_id || data?.classroom);
  const hasFlashcards = !!(effectiveFlashcards && effectiveFlashcards.length > 0);
  const hasQuestions = !!(effectiveQuestions && effectiveQuestions.length > 0);
  const hasSimulations = !!((data?.simulations && data.simulations.length > 0) || data?.simulation);

  const activityCatalog = [
    {
      id: 'printed',
      title: 'الكتاب المدرسي المطبوع',
      icon: BookOpen,
      available: hasPrinted,
      category: 'learn',
      badge: (data.start_page && data.end_page) ? `صفحة ${data.start_page} إلى ${data.end_page}` : 'الكتاب المعتمد',
      color: 'emerald',
      description: 'عرض صفحات الكتاب الوزاري بدقة عالية عبر مشغل Cloudflare المعتمد'
    },
    {
      id: 'html_file',
      title: 'الدرس التفاعلي HTML',
      icon: MonitorPlay,
      available: hasHtml,
      category: 'learn',
      badge: hasHtml ? 'درس تفاعلي جاهز' : 'غير متوفر',
      color: 'sky',
      description: 'محتوى تفاعلي بالرسوم والأنشطة الرقمية الذكية'
    },
    {
      id: 'videos',
      title: 'شروحات الفيديو المنتقاة',
      icon: Video,
      available: hasVideos,
      category: 'learn',
      badge: `${effectiveYoutube.length} فيديوهات متاحة`,
      color: 'rose',
      description: 'شروحات توضيحية مرئية مع إمكانية إضافة روابط خارجية جديدة'
    },
    {
      id: 'classrooms',
      title: 'استوديو محاكاة الدرس OpenMAIC',
      icon: MonitorPlay,
      available: hasClassrooms,
      category: 'learn',
      badge: hasClassrooms ? 'محاكاة OpenMAIC' : 'متاح بالطلب',
      color: 'purple',
      description: 'محاكاة تفاعلية ذكية للدرس مع سبورة توضيحية وشروحات صوتية متزامنة'
    },
    {
      id: 'flashcards',
      title: 'البطاقات التعليمية والمفاهيم',
      icon: Layers,
      available: hasFlashcards,
      category: 'practice',
      badge: `${effectiveFlashcards.length} بطاقات`,
      color: 'amber',
      description: 'بطاقات ثلاثية الأبعاد تفاعلية لترسيخ المفاهيم والمصطلحات'
    },
    {
      id: 'simulations',
      title: 'المحاكاة والتجارب المعملية',
      icon: Cpu,
      available: hasSimulations,
      category: 'practice',
      badge: hasSimulations ? 'مختبر تفاعلي' : 'غير متاح',
      color: 'cyan',
      description: 'تجارب علمية معملية ومحاكاة PhET الرقمية للفيزياء والكيمياء'
    },
    {
      id: 'questions',
      title: 'بنك الأسئلة والتقويم التكويني',
      icon: HelpCircle,
      available: hasQuestions,
      category: 'apply',
      badge: `${effectiveQuestions.length} سؤالاً`,
      color: 'blue',
      description: 'تمارين مع تصحيح فوري وشرح توضيحي لإجابات الطلاب'
    },
    {
      id: 'almotahib',
      title: 'اختبار المتأهب الوزاري المؤتمت',
      icon: Trophy,
      available: true,
      category: 'apply',
      badge: 'نموذج وزاري مؤتمت',
      color: 'rose',
      description: 'محاكاة الاختبارات الوزارية بنظام الأتمتة لقياس مستوى الإتقان'
    },
  ];

  // Toggle activity visibility for students
  const handleToggleVisibility = async (actId: string) => {
    const current = visibility[actId] ?? true;
    const nextVal = !current;
    const nextVis = { ...visibility, [actId]: nextVal };
    setVisibility(nextVis);
    
    // Save to custom plan
    try {
      await onSavePlan({
        custom_activities: {
          flashcards,
          questions,
          youtube_resources: youtubeResources,
          activity_visibility: nextVis,
          teacher_announcement: announcementText,
          recommended_activity: currentRecommended || undefined
        }
      });
      triggerToast(nextVal ? `تم تفعيل النشاط لطلابك` : `تم إخفاء النشاط عن الطلاب مؤقتاً`);
    } catch (err) {
      console.error('Failed to toggle visibility:', err);
    }
  };

  // Set recommended activity
  const handleSetRecommended = async (actId: string) => {
    const nextRec = currentRecommended === actId ? null : actId;
    setCurrentRecommended(nextRec);
    try {
      await onSavePlan({
        custom_activities: {
          flashcards,
          questions,
          youtube_resources: youtubeResources,
          activity_visibility: visibility,
          teacher_announcement: announcementText,
          recommended_activity: nextRec || undefined
        }
      });
      triggerToast(nextRec ? `تم تعيين النشاط كنقطة انطلاق موصى بها للطلاب` : `تم إلغاء التوصية`);
    } catch (err) {
      console.error('Failed to set recommended activity:', err);
    }
  };

  // Save Teacher Announcement
  const handleSaveAnnouncement = async () => {
    setSaving(true);
    try {
      await onSavePlan({
        custom_activities: {
          flashcards,
          questions,
          youtube_resources: youtubeResources,
          activity_visibility: visibility,
          teacher_announcement: announcementText.trim(),
          recommended_activity: currentRecommended || undefined
        }
      });
      setIsAnnouncementDirty(false);
      triggerToast('تم حفظ ونشر توجيهاتك لتظهر للطلاب عند فتح الدرس!');
    } catch (err) {
      console.error('Failed to save announcement:', err);
      triggerToast('حدث خطأ أثناء حفظ التوجيهات.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  // Add Flashcard
  const handleAddFlashcard = () => {
    if (!newCardFront.trim() || !newCardBack.trim()) {
      triggerToast('يرجى كتابة نص السؤال والجواب للبطاقة', 'warning');
      return;
    }
    const newCard: CustomFlashcard = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `fc-${Date.now()}`,
      front: newCardFront.trim(),
      back: newCardBack.trim(),
      is_custom: true,
      created_at: new Date().toISOString()
    };
    const nextList = [...flashcards, newCard];
    setFlashcards(nextList);
    setNewCardFront('');
    setNewCardBack('');
    onSavePlan({
      custom_activities: {
        flashcards: nextList,
        questions,
        youtube_resources: youtubeResources,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تمت إضافة البطاقة التعليمية بنجاح!');
  };

  const handleRemoveFlashcard = (id?: string) => {
    const nextList = flashcards.filter(c => c.id !== id);
    setFlashcards(nextList);
    onSavePlan({
      custom_activities: {
        flashcards: nextList,
        questions,
        youtube_resources: youtubeResources,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تم حذف البطاقة');
  };

  // Add Question
  const handleAddQuestion = () => {
    if (!newQText.trim()) {
      triggerToast('يرجى كتابة نص السؤال', 'warning');
      return;
    }
    const options = newQType === 'true_false' 
      ? ['صحيح (نعم)', 'خطأ (لا)']
      : [newQOpt0.trim(), newQOpt1.trim(), newQOpt2.trim(), newQOpt3.trim()].filter(Boolean);

    if (newQType === 'multiple_choice' && options.length < 2) {
      triggerToast('يرجى إدخال خيارين على الأقل للسؤال', 'warning');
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
      created_at: new Date().toISOString()
    };

    const nextList = [...questions, newQuestion];
    setQuestions(nextList);
    setNewQText('');
    setNewQOpt0('');
    setNewQOpt1('');
    setNewQOpt2('');
    setNewQOpt3('');
    setNewQExplanation('');
    onSavePlan({
      custom_activities: {
        flashcards,
        questions: nextList,
        youtube_resources: youtubeResources,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تمت إضافة السؤال التقويمي بنجاح!');
  };

  const handleRemoveQuestion = (id?: string) => {
    const nextList = questions.filter(q => q.id !== id);
    setQuestions(nextList);
    onSavePlan({
      custom_activities: {
        flashcards,
        questions: nextList,
        youtube_resources: youtubeResources,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تم حذف السؤال');
  };

  // Add YouTube Video
  const handleAddYoutube = () => {
    if (!newYtUrl.trim()) {
      triggerToast('يرجى إدخال رابط يوتيوب', 'warning');
      return;
    }
    const cleanId = extractYouTubeVideoId(newYtUrl);
    if (!cleanId) {
      triggerToast('رابط يوتيوب غير صالح', 'warning');
      return;
    }

    const newVideo: CustomYoutubeResource = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `yt-${Date.now()}`,
      video_id: cleanId,
      url: newYtUrl.trim(),
      title: newYtTitle.trim() || 'شرح فيديو تعليمي إضافي',
      description: newYtDesc.trim(),
      is_custom: true,
      created_at: new Date().toISOString()
    };

    const nextList = [...youtubeResources, newVideo];
    setYoutubeResources(nextList);
    setNewYtTitle('');
    setNewYtUrl('');
    setNewYtDesc('');
    onSavePlan({
      custom_activities: {
        flashcards,
        questions,
        youtube_resources: nextList,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تمت إضافة شرح الفيديو بنجاح!');
  };

  const handleRemoveYoutube = (id?: string) => {
    const nextList = youtubeResources.filter(y => y.id !== id);
    setYoutubeResources(nextList);
    onSavePlan({
      custom_activities: {
        flashcards,
        questions,
        youtube_resources: nextList,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      }
    });
    triggerToast('تم حذف الفيديو');
  };

  // Full MoE Plan Save
  const handleSaveMoEPlan = async () => {
    setSaving(true);
    try {
      const sanitizedAssets: CustomActivityAssets = sanitizeCustomAssets({
        flashcards,
        questions,
        youtube_resources: youtubeResources,
        activity_visibility: visibility,
        teacher_announcement: announcementText,
        recommended_activity: currentRecommended || undefined
      });

      await onSavePlan({
        title,
        subject,
        grade,
        term,
        duration_minutes: duration,
        learning_objectives: objectives.filter(o => o.trim()),
        teaching_strategies: strategies.filter(s => s.trim()),
        teaching_aids: aids.filter(a => a.trim()),
        lesson_flow: { intro, activities, summary },
        homework,
        is_public: isPublic,
        is_master: false,
        custom_activities: sanitizedAssets
      });
      triggerToast('تم حفظ خطة التحضير الوزاري وتخصيصات الدرس بنجاح!');
    } catch (err) {
      console.error('Failed to save MoE plan:', err);
      triggerToast('حدث خطأ أثناء حفظ الخطة.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  // Spotlight: the activity the teacher recommended — or the first available one —
  // surfaced as a one-click launch strip so starting the lesson's next step never
  // requires scrolling to the activity grid.
  const spotlightActivity =
    activityCatalog.find((act) => act.id === currentRecommended) ||
    activityCatalog.find((act) => act.available) ||
    null;
  const SpotlightIcon = spotlightActivity ? spotlightActivity.icon : null;

  return (
    <div className="w-full space-y-6 text-right font-sans" dir="rtl">
      {/* Toast Alert */}
      <AnimatePresence>
        {saveToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100005] ${
              saveToast.type === 'warning'
                ? 'bg-amber-500/95 border-amber-400/50'
                : 'bg-emerald-500/95 border-emerald-400/50'
            } text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center gap-2 max-w-[90vw]`}
          >
            {saveToast.type === 'warning' ? (
              <AlertCircle size={18} className="text-white shrink-0" />
            ) : (
              <CheckCircle2 size={18} className="text-white shrink-0" />
            )}
            <span>{saveToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Sticky teaching command bar + studio navigation (always reachable while scrolling) */}
      <div className="sticky top-0 sm:top-2 z-40 space-y-2">

      {/* 1b. Executive Top Header & Perspective Switcher */}
      <div className="rounded-2xl bg-slate-900/95 border border-indigo-500/25 px-3 py-2.5 sm:px-3.5 shadow-xl backdrop-blur-2xl">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5">
          {/* Right Info */}
          <div className="flex items-start sm:items-center gap-3 min-w-0 w-full lg:w-auto">
            <div className="hidden sm:flex w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white items-center justify-center font-black shadow-lg shadow-indigo-500/30 shrink-0">
              <Sparkles size={17} />
            </div>

            <div
              className="min-w-0 flex-1"
              title="تحكم في مسار الحصة، تخصيص البطاقات والأسئلة، وفحص الأنشطة ومعاينتها كما يراها الطالب"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-black text-white break-words line-clamp-1">
                  {data.lesson_name || title || 'عنوان الدرس'}
                </h1>
                {isMaster ? (
                  <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shrink-0">
                    <Check size={10} /> خطة وزارية
                  </span>
                ) : (
                  <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-500/30 flex items-center gap-1 shrink-0">
                    ⭐ نسختك المخصصة
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                <span className="font-black text-indigo-300">لوحة واستوديو المعلم 🎓</span>
                {' • '}
                {data.subject_name || 'المادة'} • الصف {grade}
                {data.lesson_code ? ` • كود: ${data.lesson_code}` : ''}
                {/* Duration stays visible on mobile, where the health-chip row is hidden */}
                {(calculatedTotalDuration || duration) ? ` • ${calculatedTotalDuration || duration} دقيقة` : ''}
              </p>
            </div>
          </div>

          {/* Actions stay on ONE row on phones: a wrapped stack would make the sticky
              block eat most of a mobile viewport. Scrolls horizontally if needed. */}
          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar sm:overflow-visible w-full lg:w-auto justify-end shrink-0 pt-0.5 sm:pt-0 -mx-0.5 px-0.5">
            {/* Live Session — the dominant classroom action */}
            {onStartLiveSession && (
              <button
                onClick={onStartLiveSession}
                className="flex-1 sm:flex-initial min-h-[44px] px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 cursor-pointer"
                title="بدء حصة تفاعلية مباشرة مع الطلاب"
              >
                <Radio size={15} />
                <span>حصة مباشرة</span>
              </button>
            )}

            {/* Direct Switch to Student Preview */}
            <button
              onClick={onPreviewAsStudent}
              className="min-h-[44px] px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 hover:text-white border border-white/10 text-xs font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shrink-0"
              title="معاينة الدرس تماماً كما يظهر للطالب"
            >
              <Eye size={15} />
              <span className="sm:hidden">معاينة كطالب</span>
              <span className="hidden sm:inline">معاينة كطالب (Student Preview)</span>
            </button>

            {/* Print Official MoE A4 */}
            <button
              onClick={onPrintPlan}
              className="min-h-[44px] px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 hover:text-white border border-white/10 text-xs font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shrink-0"
              title="طباعة دفتر التحضير الرسمي A4"
            >
              <Printer size={15} className="text-blue-400" />
              <span className="hidden sm:inline">طباعة التحضير A4</span>
            </button>
          </div>
        </div>

        {/* Quick Health Chips: beside the tabs on tablet+; hidden on phones because the
            tab row already carries the same counts and every pixel of sticky height costs
            the teacher screen space while teaching. */}
        <div className="hidden sm:flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 mt-2 pt-2 border-t border-white/10 text-[11px] sm:text-xs">
          <div className="bg-slate-950/70 px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/5 shrink-0 flex items-center gap-1.5">
            <span className="text-slate-400">البطاقات:</span>
            <span className="font-black text-amber-300">
              {effectiveFlashcards.length} {customCounts.flashcards > 0 ? `(+${customCounts.flashcards})` : ''}
            </span>
          </div>

          <div className="bg-slate-950/70 px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/5 shrink-0 flex items-center gap-1.5">
            <span className="text-slate-400">بنك الأسئلة:</span>
            <span className="font-black text-sky-300">
              {effectiveQuestions.length} {customCounts.questions > 0 ? `(+${customCounts.questions})` : ''}
            </span>
          </div>

          <div className="bg-slate-950/70 px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/5 shrink-0 flex items-center gap-1.5">
            <span className="text-slate-400">الفيديوهات:</span>
            <span className="font-black text-rose-300">
              {effectiveYoutube.length} {customCounts.youtube > 0 ? `(+${customCounts.youtube})` : ''}
            </span>
          </div>

          <div className="bg-slate-950/70 px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/5 shrink-0 flex items-center gap-1.5">
            <span className="text-slate-400">زمن الحصة:</span>
            <span className="font-black text-emerald-300">{calculatedTotalDuration || duration} دقيقة</span>
          </div>
        </div>
      </div>

      {/* 2. Studio Tabs Navigation */}
      <div className="flex overflow-x-auto gap-1 sm:gap-1.5 p-1 sm:p-1.5 bg-slate-900/90 border border-white/10 rounded-2xl no-scrollbar text-xs font-bold shadow-lg">
        <button
          onClick={() => setActiveTab('overview')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Sliders size={15} />
          <span className="sm:hidden">الأنشطة</span>
          <span className="hidden sm:inline">مركز فحص وتشغيل الأنشطة</span>
        </button>

        <button
          onClick={() => setActiveTab('pathway')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'pathway'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Compass size={15} />
          <span className="sm:hidden">مسار الحصة</span>
          <span className="hidden sm:inline">دمج وتنظيم مسار الحصة وتوجيهات الطلاب</span>
        </button>

        <button
          onClick={() => setActiveTab('flashcards')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'flashcards'
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers size={15} />
          <span className="sm:hidden">البطاقات</span>
          <span className="hidden sm:inline">تخصيص البطاقات التعليمية</span>
          {flashcards.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
              {flashcards.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('questions')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'questions'
              ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <HelpCircle size={15} />
          <span className="sm:hidden">بنك الأسئلة</span>
          <span className="hidden sm:inline">تخصيص بنك الأسئلة</span>
          {questions.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
              {questions.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('youtube')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'youtube'
              ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Video size={15} />
          <span className="sm:hidden">الفيديوهات</span>
          <span className="hidden sm:inline">إضافة شروحات فيديو</span>
          {youtubeResources.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
              {youtubeResources.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('moe_plan')}
          className={`min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
            activeTab === 'moe_plan'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FileText size={15} />
          <span className="sm:hidden">التحضير الوزاري</span>
          <span className="hidden sm:inline">التحضير الوزاري والأهداف A4</span>
        </button>
      </div>
      </div>

      {/* 2b. Spotlight: the recommended activity (or the first available one) — one click, no scrolling */}
      {spotlightActivity && SpotlightIcon && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 border border-amber-500/30 rounded-2xl p-3.5 sm:p-4 shadow-lg">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <SpotlightIcon size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <Sparkle size={10} /> موصى به
                </span>
                <span className="text-[10px] font-bold text-slate-400">ابدأ من هنا</span>
              </div>
              <h3 className="text-sm font-black text-white mt-1 truncate">{spotlightActivity.title}</h3>
            </div>
          </div>

          <button
            onClick={() => onLaunchActivity(spotlightActivity.id)}
            disabled={!spotlightActivity.available}
            aria-disabled={!spotlightActivity.available}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <ExternalLink size={15} />
            <span>تشغيل ومعاينة</span>
          </button>
        </div>
      )}

      {/* 3. TAB 1: OVERVIEW & ACTIVITY TESTING HUB */}
      {activeTab === 'overview' && (
        <div className="space-y-4 sm:space-y-6">
          {/* Activity phase header: heading and phase filters share ONE row instead of two */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-slate-900/60 p-3.5 rounded-2xl border border-white/10">
            <div className="shrink-0">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sliders size={18} className="text-cyan-400" />
                <span>مركز فحص وتشغيل الأنشطة وإتاحتها للطلاب</span>
              </h3>
              <p className="hidden sm:block text-xs text-slate-400 mt-0.5">
                يمكنك تجربة وتشغيل أي نشاط فورياً للتأكد من رندرته، والتحكم في إظهار أو إخفاء النشاط لطلابك
              </p>
            </div>

            {/* Activity Phase Filter Chips */}
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() => setActivityPhaseFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activityPhaseFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                الكل ({activityCatalog.length})
              </button>
              <button
                type="button"
                onClick={() => setActivityPhaseFilter('explore')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activityPhaseFilter === 'explore'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-900/80 text-slate-400 hover:text-emerald-300 border border-white/5'
                }`}
              >
                <Compass size={13} />
                <span>الاستكشاف والتعلم (4)</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityPhaseFilter('practice')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activityPhaseFilter === 'practice'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-slate-900/80 text-slate-400 hover:text-amber-300 border border-white/5'
                }`}
              >
                <Gamepad2 size={13} />
                <span>التدريب والتفاعل (2)</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityPhaseFilter('apply')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activityPhaseFilter === 'apply'
                    ? 'bg-rose-600 text-white shadow-md'
                    : 'bg-slate-900/80 text-slate-400 hover:text-rose-300 border border-white/5'
                }`}
              >
                <Rocket size={13} />
                <span>التطبيق والتقويم (2)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activityCatalog
              .filter(act => {
                if (activityPhaseFilter === 'all') return true;
                if (activityPhaseFilter === 'explore') return act.category === 'learn';
                if (activityPhaseFilter === 'practice') return act.category === 'practice';
                if (activityPhaseFilter === 'apply') return act.category === 'apply';
                return true;
              })
              .map((act) => {
              const ActIcon = act.icon;
              const isActVisible = visibility[act.id] !== false;
              const isRec = currentRecommended === act.id;

              return (
                <div
                  key={act.id}
                  className={`bg-slate-900/80 border p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between gap-3 transition-all duration-300 relative group ${
                    isActVisible ? 'border-white/10 hover:border-white/20 shadow-lg' : 'border-rose-500/20 bg-slate-950/60 opacity-75'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-cyan-400">
                        <ActIcon size={20} />
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isRec && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                            <Sparkle size={10} /> موصى به
                          </span>
                        )}

                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          act.available 
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' 
                            : 'bg-slate-800 text-slate-500 border-white/5'
                        }`}>
                          {act.available ? 'متاح للتشغيل' : 'غير متوفر'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-black text-white">{act.title}</h4>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {act.description}
                      </p>
                      <span className="inline-block mt-2 text-[10px] font-bold text-slate-300 bg-slate-950 px-2 py-0.5 rounded-md border border-white/5">
                        {act.badge}
                      </span>
                    </div>
                  </div>

                  {/* Actions on Activity Card */}
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    {/* Launch & Render */}
                    <button
                      onClick={() => onLaunchActivity(act.id)}
                      disabled={!act.available}
                      aria-disabled={!act.available}
                      className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ExternalLink size={13} />
                      <span>تشغيل ومعاينة</span>
                    </button>

                    {/* Quick Jump to Customizer */}
                    {act.id === 'flashcards' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('flashcards')}
                        aria-label="تخصيص وإدارة بطاقات الدرس"
                        className="p-2 rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-xs font-bold transition-all cursor-pointer"
                        title="إدارة وتخصيص البطاقات لهذا الدرس"
                      >
                        <Layers size={15} />
                      </button>
                    )}
                    {act.id === 'questions' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('questions')}
                        aria-label="إدارة بنك الأسئلة والتقويم لهذا الدرس"
                        className="p-2 rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 text-xs font-bold transition-all cursor-pointer"
                        title="إدارة بنك الأسئلة والتقويم لهذا الدرس"
                      >
                        <HelpCircle size={15} />
                      </button>
                    )}
                    {act.id === 'videos' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('youtube')}
                        aria-label="إدارة وإضافة شروحات فيديو لهذا الدرس"
                        className="p-2 rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-bold transition-all cursor-pointer"
                        title="إدارة وإضافة شروحات فيديو لهذا الدرس"
                      >
                        <Video size={15} />
                      </button>
                    )}

                    {/* Visibility Toggle */}
                    <button
                      onClick={() => handleToggleVisibility(act.id)}
                      aria-label={isActVisible ? `إخفاء نشاط ${act.title} عن الطلاب` : `إتاحة نشاط ${act.title} للطلاب`}
                      className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isActVisible 
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25' 
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                      }`}
                      title={isActVisible ? 'النشاط ظاهر للطلاب (انقر لإخفائه)' : 'النشاط مخفي عن الطلاب (انقر لإتاحته)'}
                    >
                      {isActVisible ? <Eye size={15} /> : <Lock size={15} />}
                    </button>

                    {/* Recommend Star */}
                    <button
                      onClick={() => handleSetRecommended(act.id)}
                      aria-label={isRec ? `إلغاء توصية نشاط ${act.title}` : `تعيين نشاط ${act.title} كبداية موصى بها`}
                      className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isRec 
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' 
                          : 'bg-slate-800 border-white/10 text-slate-400 hover:text-amber-300'
                      }`}
                      title={isRec ? 'إلغاء النشاط الموصى به' : 'تعيين كنقطة انطلاق موصى بها للطلاب'}
                    >
                      <Sparkles size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. TAB 2: LESSON PATHWAY & ANNOUNCEMENT COMBINER */}
      {activeTab === 'pathway' && (
        <div className="space-y-6">
          {/* Teacher Guidance / Announcement Box */}
          <div className="bg-slate-900/80 border border-indigo-500/30 p-4 sm:p-5 rounded-3xl space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                <MessageSquare size={16} className="text-indigo-400" />
                <span>توجيهات ورسالة أستاذ المادة للطلاب</span>
              </h3>
              <span className="text-[10px] text-indigo-300 bg-indigo-950/80 px-2.5 py-0.5 rounded-full border border-indigo-500/30 shrink-0">
                تظهر في أعلى شاشة الطالب
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              اكتب ملاحظاتك، توجيهاتك، أو الواجب المطلوب من الطلاب لهذا الدرس. ستظهر هذه الرسالة لطلابك ببطاقة مميزة فور فتحهم للدرس.
            </p>

            <textarea
              rows={3}
              value={announcementText}
              onChange={e => {
                setAnnouncementText(e.target.value);
                setIsAnnouncementDirty(true);
              }}
              placeholder="مثال: مرحباً بكم يا أبطال، يُرجى قراءة الكتاب المدرسي أولاً ثم مشاهدة الفيديو وحل الأسئلة التكوينية للحصول على نقاط التميز..."
              className="w-full bg-slate-950 border border-slate-700 rounded-2xl p-3.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
            />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-500 order-2 sm:order-1 text-center sm:text-right">
                {isAnnouncementDirty ? '⚠️ توجد تعديلات غير محفوظة' : '✓ التوجيهات محفوظة ومزامنة'}
              </span>

              <button
                onClick={handleSaveAnnouncement}
                disabled={saving}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50 order-1 sm:order-2"
              >
                <Save size={14} />
                <span>حفظ ونشر التوجيهات</span>
              </button>
            </div>
          </div>

          {/* Sequential 3-Step Lesson Pathway */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Compass size={18} className="text-emerald-400" />
              <span>تسلسل ودمج مسار التعلم للدرس (Pedagogical Flow)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Step 1: Learn */}
              <div className="bg-slate-900/80 border border-emerald-500/30 p-4 sm:p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                    <Compass size={16} /> 1. الاستكشاف والتعلم
                  </span>
                  <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded-lg border border-white/5">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={exploreDuration}
                      onChange={e => {
                        setExploreDuration(Math.max(1, parseInt(e.target.value) || 0));
                        setIsPhaseDirty(true);
                      }}
                      className="w-8 bg-transparent text-emerald-300 font-black text-xs text-center outline-none"
                    />
                    <span className="text-[10px] text-slate-400">دقيقة</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300">
                  قراءة صفحات الكتاب المطبوع، التفاعل مع الدرس الرقمي HTML ومتابعة الشروحات.
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400">الأنشطة المدمجة:</div>
                  <span className="inline-block text-[10px] bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    صفحات الكتاب
                  </span>
                  <span className="inline-block text-[10px] bg-sky-950/60 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    تفاعلي HTML
                  </span>
                  <span className="inline-block text-[10px] bg-rose-950/60 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    فيديوهات الشرح
                  </span>
                </div>
              </div>

              {/* Step 2: Practice */}
              <div className="bg-slate-900/80 border border-amber-500/30 p-4 sm:p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                    <Gamepad2 size={16} /> 2. التدريب والتفاعل
                  </span>
                  <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded-lg border border-white/5">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={practiceDuration}
                      onChange={e => {
                        setPracticeDuration(Math.max(1, parseInt(e.target.value) || 0));
                        setIsPhaseDirty(true);
                      }}
                      className="w-8 bg-transparent text-amber-300 font-black text-xs text-center outline-none"
                    />
                    <span className="text-[10px] text-slate-400">دقيقة</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300">
                  ترسيخ المفاهيم عبر البطاقات التعليمية، خوض المحاكاة المعملية الرقمية والتجارب.
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400">الأنشطة المدمجة:</div>
                  <span className="inline-block text-[10px] bg-amber-950/60 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    البطاقات التعليمية ({effectiveFlashcards.length})
                  </span>
                  <span className="inline-block text-[10px] bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    المحاكاة والتجارب
                  </span>
                </div>
              </div>

              {/* Step 3: Apply */}
              <div className="bg-slate-900/80 border border-rose-500/30 p-4 sm:p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-black text-rose-400 flex items-center gap-1.5">
                    <Rocket size={16} /> 3. التطبيق والتقويم
                  </span>
                  <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded-lg border border-white/5">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={applyDuration}
                      onChange={e => {
                        setApplyDuration(Math.max(1, parseInt(e.target.value) || 0));
                        setIsPhaseDirty(true);
                      }}
                      className="w-8 bg-transparent text-rose-300 font-black text-xs text-center outline-none"
                    />
                    <span className="text-[10px] text-slate-400">دقيقة</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300">
                  حل أسئلة الكتاب والتقويم التكويني، وقياس الإتقان عبر اختبار المتأهب الوزاري المؤتمت.
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400">الأنشطة المدمجة:</div>
                  <span className="inline-block text-[10px] bg-blue-950/60 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    بنك الأسئلة ({effectiveQuestions.length})
                  </span>
                  <span className="inline-block text-[10px] bg-rose-950/60 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full mr-1 mb-1">
                    اختبار المتأهب
                  </span>
                </div>
              </div>
            </div>

            {/* Phase Durations Summary and Save Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900/60 p-4 rounded-2xl border border-white/10">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-emerald-400" />
                <span className="text-xs font-bold text-white">إجمالي زمن الحصة المخطط له:</span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                  {calculatedTotalDuration} دقيقة
                </span>
                {isPhaseDirty && (
                  <span className="text-[11px] text-amber-400">⚠️ تعديلات غير محفوظة</span>
                )}
              </div>

              <button
                type="button"
                onClick={handleSavePhaseDurations}
                disabled={saving}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                <Save size={14} />
                <span>حفظ أزمنة مراحل الحصة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. TAB 3: CUSTOM FLASHCARDS */}
      {activeTab === 'flashcards' && (
        <div className="space-y-6">
          <div className="bg-amber-950/30 border border-amber-500/20 p-4 rounded-2xl text-xs text-amber-200/90 leading-relaxed">
            💡 <span className="font-bold">البطاقات التعليمية المخصصة:</span> أضف بطاقات مفاهيم ومصطلحات جديدة لهذا الدرس. ستدمج تلقائياً في مشغل البطاقات ليراجعها طلابك.
          </div>

          {/* Form */}
          <div className="bg-slate-900/80 border border-white/10 p-5 rounded-2xl space-y-3">
            <h4 className="text-xs font-black text-white flex items-center gap-1.5">
              <Plus size={15} className="text-amber-400" />
              إضافة بطاقة تعليمية جديدة للدرس
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">الوجه الأمامي (المفهوم / السؤال)</label>
                <textarea
                  rows={2}
                  value={newCardFront}
                  onChange={e => setNewCardFront(e.target.value)}
                  placeholder="مثال: ما هو تعريف السرعة المتجهة؟"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">الوجه الخلفي (الشرح / التعريف)</label>
                <textarea
                  rows={2}
                  value={newCardBack}
                  onChange={e => setNewCardBack(e.target.value)}
                  placeholder="مثال: هي الإزاحة المقطوعة في وحدة الزمن في اتجاه معين."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={handleAddFlashcard}
                className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} /> إضافة البطاقة
              </button>
            </div>
          </div>

          {/* Existing Flashcards List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300">
              البطاقات المخصصة المضافة من المعلم ({flashcards.length})
            </h4>

            {flashcards.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة بطاقات مخصصة بعد. أضف أول بطاقة أعلاه.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {flashcards.map((card, i) => (
                  <div key={card.id || i} className="bg-slate-900 p-4 rounded-2xl border border-white/10 flex flex-col justify-between gap-2 relative">
                    <button
                      onClick={() => handleRemoveFlashcard(card.id)}
                      className="absolute top-3 left-3 p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                      title="حذف البطاقة"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div>
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-500/20">
                        بطاقة المعلم #{i + 1}
                      </span>
                      <p className="text-xs font-bold text-white mt-2">{card.front}</p>
                      <p className="text-xs text-slate-300 mt-1 border-t border-white/5 pt-1.5">{card.back}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. TAB 4: CUSTOM QUESTIONS */}
      {activeTab === 'questions' && (
        <div className="space-y-6">
          <div className="bg-sky-950/30 border border-sky-500/20 p-4 rounded-2xl text-xs text-sky-200/90 leading-relaxed flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div>
              💡 <span className="font-bold">بنك الأسئلة والتقويم التكويني:</span> أضف أسئلة جديدة بنمط الاختيار من متعدد أو صح/خطأ. يمكنك أيضاً طباعة ورقة أسئلة واختبار ورقي A4 للدرس مع الترويسة الوزارية الرسمية.
            </div>

            <button
              type="button"
              onClick={handlePrintQuizPaper}
              disabled={effectiveQuestions.length === 0}
              className="w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shrink-0 cursor-pointer disabled:cursor-not-allowed"
              title="طباعة ورقة أسئلة واختبار ورقي رسمي A4"
            >
              <Printer size={14} />
              <span>طباعة ورقة الأسئلة A4 ({effectiveQuestions.length})</span>
            </button>
          </div>

          {/* Form */}
          <div className="bg-slate-900/80 border border-white/10 p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                <Plus size={15} className="text-sky-400" />
                إضافة سؤال تقويمي جديد
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewQType('multiple_choice')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${newQType === 'multiple_choice' ? 'bg-sky-600 text-white' : 'text-slate-400 bg-slate-950'}`}
                >
                  اختيار من متعدد
                </button>
                <button
                  type="button"
                  onClick={() => setNewQType('true_false')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${newQType === 'true_false' ? 'bg-sky-600 text-white' : 'text-slate-400 bg-slate-950'}`}
                >
                  صح أو خطأ
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">نص السؤال</label>
              <textarea
                rows={2}
                value={newQText}
                onChange={e => setNewQText(e.target.value)}
                placeholder="اكتب نص السؤال هنا..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
              />
            </div>

            {newQType === 'multiple_choice' ? (
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 block">الخيارات الأربعة (انقر على الحرف لتحديد الإجابة الصحيحة)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { val: newQOpt0, set: setNewQOpt0, idx: 0, label: 'أ' },
                    { val: newQOpt1, set: setNewQOpt1, idx: 1, label: 'ب' },
                    { val: newQOpt2, set: setNewQOpt2, idx: 2, label: 'ج' },
                    { val: newQOpt3, set: setNewQOpt3, idx: 3, label: 'د' }
                  ].map(opt => (
                    <div 
                      key={opt.idx}
                      className={`flex items-center gap-2 p-1.5 rounded-xl border transition-all ${
                        newQCorrect === opt.idx ? 'bg-emerald-950/40 border-emerald-500/60' : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setNewQCorrect(opt.idx)}
                        className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center cursor-pointer transition-all ${
                          newQCorrect === opt.idx ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                      <input
                        type="text"
                        value={opt.val}
                        onChange={e => opt.set(e.target.value)}
                        placeholder={`الخيار (${opt.label})`}
                        className="flex-1 bg-transparent text-xs text-white outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 block">حدد الإجابة الصحيحة</label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setNewQCorrect(0)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${newQCorrect === 0 ? 'bg-emerald-600 text-white' : 'bg-slate-950 text-slate-400'}`}
                  >
                    ✓ العبارة صحيحة
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewQCorrect(1)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${newQCorrect === 1 ? 'bg-rose-600 text-white' : 'bg-slate-950 text-slate-400'}`}
                  >
                    ✗ العبارة خاطئة
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">التوضيح وشرح الحل (يظهر للطالب بعد إجابته)</label>
              <input
                type="text"
                value={newQExplanation}
                onChange={e => setNewQExplanation(e.target.value)}
                placeholder="مثال: يرجع ذلك إلى أن القانون ينص على..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={handleAddQuestion}
                className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} /> إضافة السؤال للبنك
              </button>
            </div>
          </div>

          {/* List of custom questions */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300">
              الأسئلة المخصصة المضافة من المعلم ({questions.length})
            </h4>

            {questions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة أسئلة تقويمية مخصصة بعد.</p>
            ) : (
              <div className="space-y-3">
                {questions.map((q, i) => (
                  <div key={q.id || i} className="bg-slate-900 p-4 rounded-2xl border border-white/10 space-y-2 relative">
                    <button
                      onClick={() => handleRemoveQuestion(q.id)}
                      className="absolute top-3 left-3 p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                      title="حذف السؤال"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-sky-950 text-sky-400 text-[10px] font-black flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="text-xs font-black text-white">{q.question_text || q.question}</span>
                    </div>
                    {q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                        {q.options.map((opt, oIdx) => (
                          <div 
                            key={oIdx} 
                            className={`p-1.5 rounded-lg border text-xs ${
                              q.correct_option === oIdx ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 font-bold' : 'bg-slate-950 border-slate-800 text-slate-400'
                            }`}
                          >
                            {opt} {q.correct_option === oIdx && '✓ (صحيح)'}
                          </div>
                        ))}
                      </div>
                    )}
                    {q.explanation && (
                      <p className="text-[11px] text-slate-400 border-t border-white/5 pt-1.5">
                        <span className="text-sky-400 font-bold">التفسير: </span>{q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. TAB 5: CUSTOM YOUTUBE RESOURCES */}
      {activeTab === 'youtube' && (
        <div className="space-y-6">
          <div className="bg-rose-950/30 border border-rose-500/20 p-4 rounded-2xl text-xs text-rose-200/90 leading-relaxed">
            💡 <span className="font-bold">شروحات فيديو يوتيوب:</span> أضف فيديوهات منتقاة من يوتيوب تشرح نقاطاً صعبة في هذا الدرس لتسهيل الفهم على الطلاب.
          </div>

          {/* Form */}
          <div className="bg-slate-900/80 border border-white/10 p-5 rounded-2xl space-y-3">
            <h4 className="text-xs font-black text-white flex items-center gap-1.5">
              <Plus size={15} className="text-rose-400" />
              إضافة رابط فيديو شرح جديد
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">رابط الفيديو أو معرف الفيديو (URL or ID)</label>
                <input
                  type="text"
                  value={newYtUrl}
                  onChange={e => setNewYtUrl(e.target.value)}
                  placeholder="https://youtu.be/... أو https://youtube.com/watch?v=..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">عنوان الشرح</label>
                <input
                  type="text"
                  value={newYtTitle}
                  onChange={e => setNewYtTitle(e.target.value)}
                  placeholder="مثال: شرح مبسط ومفصل لقانون نيوتن الثاني"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">وصف أو ملاحظات المعلم على الفيديو</label>
              <input
                type="text"
                value={newYtDesc}
                onChange={e => setNewYtDesc(e.target.value)}
                placeholder="مثال: شاهد من الدقيقة 02:15 إلى 06:30 لفهم حل المسألة..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={handleAddYoutube}
                className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} /> إضافة الفيديو للدرس
              </button>
            </div>
          </div>

          {/* List of custom videos */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300">
              فيديوهات الشرح المضافة حالياً ({youtubeResources.length})
            </h4>

            {youtubeResources.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة فيديوهات مخصصة بعد.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {youtubeResources.map((yt, i) => (
                  <div key={yt.id || i} className="bg-slate-900 p-4 rounded-2xl border border-white/10 flex items-start justify-between gap-3 relative">
                    <button
                      onClick={() => handleRemoveYoutube(yt.id)}
                      className="absolute top-3 left-3 p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                      title="حذف الفيديو"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div>
                      <span className="text-[10px] font-bold text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded-full border border-rose-500/20">
                        فيديو {i + 1}
                      </span>
                      <h5 className="text-xs font-bold text-white mt-1.5">{yt.title}</h5>
                      {yt.description && <p className="text-[11px] text-slate-400 mt-1">{yt.description}</p>}
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block">ID: {yt.video_id}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. TAB 6: MOE PEDAGOGY PLAN A4 */}
      {activeTab === 'moe_plan' && (
        <div className="space-y-6">
          <div className="bg-blue-950/30 border border-blue-500/20 p-4 rounded-2xl text-xs text-blue-200/90 leading-relaxed flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div>
              📋 <span className="font-bold">خطة التحضير الوزاري الرسمي:</span> يمكنك تعديل الأهداف السلوكية (بلوم)، استراتيجيات التدريس، سير الحصة، والواجب البيتي. التعديلات تحفظ وتُطبع مباشرة بنموذج وزارة التربية والتعليم الرسمي A4.
            </div>

            <button
              onClick={onPrintPlan}
              className="w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shrink-0 cursor-pointer"
            >
              <Printer size={14} />
              <span>معاينة وطباعة A4</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/80 p-4 rounded-2xl border border-white/10">
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">المادة</label>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">الصف</label>
              <input
                type="text"
                value={grade}
                onChange={e => setGrade(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">الفصل الدراسي</label>
              <input
                type="text"
                value={term}
                onChange={e => setTerm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">زمن الحصة (دقيقة)</label>
              <input
                type="number"
                value={duration}
                onChange={e => setDuration(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          {/* Objectives */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-white flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" />
                الأهداف السلوكية الإجرائية (وفق تصنيف بلوم)
              </label>
              <button
                onClick={() => setObjectives(prev => [...prev, ''])}
                className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} /> إضافة هدف جديد
              </button>
            </div>
            
            <div className="space-y-2">
              {objectives.map((obj, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-blue-950 border border-blue-500/30 text-blue-300 text-[11px] font-black flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <input
                    type="text"
                    value={obj}
                    onChange={e => {
                      const copy = [...objectives];
                      copy[i] = e.target.value;
                      setObjectives(copy);
                    }}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
                    placeholder="أن + فعل مضارع سلوكي + الطالب..."
                  />
                  {objectives.length > 1 && (
                    <button
                      onClick={() => setObjectives(prev => prev.filter((_, idx) => idx !== i))}
                      className="p-2 text-slate-500 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Lesson Flow */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-white/5 space-y-1.5">
              <span className="text-[11px] font-black text-amber-400">1. التهيئة والتمهيد (5 دقائق)</span>
              <textarea
                rows={2}
                value={intro}
                onChange={e => setIntro(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs text-slate-200"
              />
            </div>
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-white/5 space-y-1.5">
              <span className="text-[11px] font-black text-blue-400">2. العرض والأنشطة (25 دقيقة)</span>
              <textarea
                rows={2}
                value={activities}
                onChange={e => setActivities(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs text-slate-200"
              />
            </div>
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-white/5 space-y-1.5">
              <span className="text-[11px] font-black text-emerald-400">3. الخاتمة والتقويم (10 دقائق)</span>
              <textarea
                rows={2}
                value={summary}
                onChange={e => setSummary(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs text-slate-200"
              />
            </div>
          </div>

          {/* Homework */}
          <div className="space-y-1.5">
            <label className="text-xs font-black text-white">الواجب والأنشطة المنزلية</label>
            <input
              type="text"
              value={homework}
              onChange={e => setHomework(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
              placeholder="مثال: حل التمارين في كراسة الأنشطة والتطبيقات صفحة..."
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={handleSaveMoEPlan}
              disabled={saving}
              className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-blue-600/30 cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الخطة المعتمدة'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 9. PRINTABLE OFFICIAL MOE A4 QUIZ PAPER (PORTAL) */}
      {isPrintingQuiz && (() => {
        const quizQuestions: TeacherQuizQuestion[] = effectiveQuestions.map((q, idx) => {
          const qType: 'multiple_choice' | 'true_false' = q.type === 'true_false' ? 'true_false' : 'multiple_choice';
          const opts: string[] = q.options && q.options.length > 0
            ? q.options
            : (qType === 'true_false' ? ['صح', 'خطأ'] : []);
          const correctIdx = q.correct_option ?? 0;
          const correctAns = opts[correctIdx] || String(correctIdx);

          return {
            id: q.id || `q_${idx}`,
            question_text: q.question_text || q.question || `سؤال ${idx + 1}`,
            question_type: qType,
            options: opts,
            correct_answer: correctAns,
            points: 1,
            explanation: q.explanation || ''
          };
        });

        const virtualQuiz: TeacherQuiz = {
          id: `lesson_quiz_${data.lesson_code || 'current'}`,
          title: `ورقة اختبار وتقويم: ${data.lesson_name || title || 'الدرس'}`,
          subject: subject || data.subject_name || 'المنهاج الوزاري',
          grade: String(grade || '10'),
          target_type: 'lesson',
          target_id: data.id || data.lesson_code,
          course_name: data.subject_name || 'المقرر الدراسي',
          course_slug: data.course_slug,
          lesson_code: data.lesson_code,
          lesson_name: data.lesson_name || title,
          passing_score: 70,
          time_limit_minutes: 20,
          questions: quizQuestions
        };

        return <PrintableQuizPaper quiz={virtualQuiz} questions={quizQuestions} />;
      })()}
    </div>
  );
};
