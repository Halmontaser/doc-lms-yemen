import React, { useState, useEffect } from 'react';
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
  Check, 
  Award,
  BookOpen,
  Clock,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LessonPlan, 
  CustomFlashcard, 
  CustomQuestion, 
  CustomYoutubeResource,
  CustomActivityAssets 
} from '../../services/teacherService';
import { extractYouTubeVideoId, sanitizeCustomAssets } from '../../services/lessonPlanGenerator';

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
  onPrint
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('pedagogy');
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const handleCloseModal = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        'لديك تعديلات غير محفوظة في خطة الدرس والأنشطة المخصصة. هل تريد بالتأكيد الخروج دون حفظ؟'
      );
      if (!confirmClose) return;
    }
    onClose();
  };

  // Editable Pedagogy State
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
  const [evaluation, setEvaluation] = useState(plan.evaluation || '');
  const [homework, setHomework] = useState(plan.homework || '');
  const [isPublic, setIsPublic] = useState(plan.is_public ?? true);

  // Custom Activities State
  const [flashcards, setFlashcards] = useState<CustomFlashcard[]>(
    plan.custom_activities?.flashcards || []
  );
  const [questions, setQuestions] = useState<CustomQuestion[]>(
    plan.custom_activities?.questions || []
  );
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

  if (!isOpen) return null;

  // Handlers for Objectives
  const handleAddObjective = () => setObjectives(prev => [...prev, '']);
  const handleRemoveObjective = (idx: number) => setObjectives(prev => prev.filter((_, i) => i !== idx));
  const handleObjectiveChange = (idx: number, val: string) => {
    setObjectives(prev => {
      const copy = [...prev];
      copy[idx] = val;
      return copy;
    });
  };

  // Handlers for Custom Flashcards
  const handleAddFlashcard = () => {
    if (!newCardFront.trim() || !newCardBack.trim()) {
      alert('يرجى كتابة نص الوجه الأمامي والخلفي للبطاقة.');
      return;
    }
    const newCard: CustomFlashcard = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `fc-${Date.now()}`,
      front: newCardFront.trim(),
      back: newCardBack.trim(),
      is_custom: true,
      created_at: new Date().toISOString()
    };
    setFlashcards(prev => [...prev, newCard]);
    setNewCardFront('');
    setNewCardBack('');
    showToast('تمت إضافة البطاقة التعليمية بنجاح!');
  };

  const handleRemoveFlashcard = (id?: string) => {
    setFlashcards(prev => prev.filter(c => c.id !== id));
  };

  // Handlers for Custom Questions
  const handleAddQuestion = () => {
    if (!newQText.trim()) {
      alert('يرجى كتابة نص السؤال.');
      return;
    }

    const options = newQType === 'true_false' 
      ? ['صحيح (نعم)', 'خطأ (لا)']
      : [newQOpt0.trim(), newQOpt1.trim(), newQOpt2.trim(), newQOpt3.trim()].filter(Boolean);

    if (newQType === 'multiple_choice' && options.length < 2) {
      alert('يرجى إدخال خيارين على الأقل للسؤال.');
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

    setQuestions(prev => [...prev, newQuestion]);
    setNewQText('');
    setNewQOpt0('');
    setNewQOpt1('');
    setNewQOpt2('');
    setNewQOpt3('');
    setNewQExplanation('');
    showToast('تمت إضافة السؤال التقويمي بنجاح!');
  };

  const handleRemoveQuestion = (id?: string) => {
    setQuestions(prev => prev.filter(q => q.id !== id));
  };

  // Handlers for Custom YouTube Videos
  const handleAddYoutube = () => {
    if (!newYtUrl.trim()) {
      alert('يرجى إدخال رابط فيديو يوتيوب أو معرف الفيديو.');
      return;
    }
    const cleanId = extractYouTubeVideoId(newYtUrl);
    if (!cleanId) {
      alert('رابط يوتيوب غير صالح.');
      return;
    }

    const newVideo: CustomYoutubeResource = {
      id: typeof crypto !== 'undefined' ? crypto.randomUUID() : `yt-${Date.now()}`,
      video_id: cleanId,
      url: newYtUrl.trim(),
      title: newYtTitle.trim() || 'شرح فيديو إضافي',
      description: newYtDesc.trim(),
      is_custom: true,
      created_at: new Date().toISOString()
    };

    setYoutubeResources(prev => [...prev, newVideo]);
    setNewYtTitle('');
    setNewYtUrl('');
    setNewYtDesc('');
    showToast('تمت إضافة فيديو الشرح بنجاح!');
  };

  const handleRemoveYoutube = (id?: string) => {
    setYoutubeResources(prev => prev.filter(y => y.id !== id));
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Save changes
  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const sanitizedAssets: CustomActivityAssets = sanitizeCustomAssets({
        flashcards,
        questions,
        youtube_resources: youtubeResources
      });

      const updatedPayload: Partial<LessonPlan> = {
        title,
        subject,
        grade,
        term,
        duration_minutes: duration,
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
        is_public: isPublic,
        is_master: false, // Teacher has now customized and adopted it
        custom_activities: sanitizedAssets
      };

      await onSave(updatedPayload);
      showToast('تم حفظ خطة الدرس والأنشطة المخصصة بنجاح!');
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      console.error('Failed to save lesson plan:', err);
      alert('حدث خطأ أثناء حفظ الخطة.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto cursor-pointer" 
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
        className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto cursor-default"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-950 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
              <FileText size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white truncate">{title}</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  {subject} • الصف {grade}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isMaster ? 'خطة نموذجية معتمدة جاهزة من المنهاج الوزاري' : 'نسختك المخصصة والمعتمدة في دفتر التحضير'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onPrint({
                ...plan,
                title,
                subject,
                grade,
                duration_minutes: duration,
                learning_objectives: objectives,
                teaching_strategies: strategies,
                teaching_aids: aids,
                lesson_flow: { intro, activities, summary },
                evaluation,
                homework
              })}
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              title="طباعة دفتر التحضير الرسمي A4"
            >
              <Printer size={15} className="text-blue-400" />
              <span className="hidden sm:inline">طباعة A4</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-white/10 flex items-center justify-center transition-all cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-1 p-2 bg-slate-950 border-b border-white/10 no-scrollbar shrink-0 text-xs font-bold">
          <button
            onClick={() => setActiveTab('pedagogy')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'pedagogy' 
                ? 'bg-blue-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <FileText size={15} />
            <span>خطة وسير الدرس الوزاري</span>
          </button>

          <button
            onClick={() => setActiveTab('flashcards')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'flashcards' 
                ? 'bg-amber-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Layers size={15} />
            <span>البطاقات التعليمية المخصصة</span>
            {flashcards.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
                {flashcards.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('questions')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'questions' 
                ? 'bg-sky-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <HelpCircle size={15} />
            <span>الأسئلة والتقويم التكويني</span>
            {questions.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
                {questions.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('youtube')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'youtube' 
                ? 'bg-rose-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Video size={15} />
            <span>شروحات وروابط يوتيوب</span>
            {youtubeResources.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-white/20 rounded-full font-black">
                {youtubeResources.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'privacy' 
                ? 'bg-emerald-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            {isPublic ? <Globe2 size={15} /> : <Lock size={15} />}
            <span>الخصوصية والمشاركة</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar text-right">
          {/* TAB 1: PEDAGOGY */}
          {activeTab === 'pedagogy' && (
            <div className="space-y-6">
              {/* MoE Administrative Header Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/70 p-4 rounded-2xl border border-white/5">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">المادة</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">الصف</label>
                  <input
                    type="text"
                    value={grade}
                    onChange={e => setGrade(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">الفصل الدراسي</label>
                  <input
                    type="text"
                    value={term}
                    onChange={e => setTerm(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">زمن الحصة (دقيقة)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={e => setDuration(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              {/* Behavioral Objectives (Bloom's Triad) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-white flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-400" />
                    الأهداف السلوكية الإجرائية (وفق تصنيف بلوم)
                  </label>
                  <button
                    onClick={handleAddObjective}
                    className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} /> إضافة هدف جديد
                  </button>
                </div>
                
                <div className="space-y-2">
                  {objectives.map((obj, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-950/80 border border-blue-500/30 text-blue-300 text-[11px] font-black flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <input
                        type="text"
                        value={obj}
                        onChange={e => handleObjectiveChange(i, e.target.value)}
                        className="flex-1 bg-slate-950/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-blue-500"
                        placeholder="صياغة الهدف السلوكي (أن + فعل مضارع سلوكي + الطالب...)"
                      />
                      {objectives.length > 1 && (
                        <button
                          onClick={() => handleRemoveObjective(i)}
                          className="p-2 text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Strategies & Aids */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-white">استراتيجيات التدريس والتعلم النشط</label>
                  <textarea
                    rows={3}
                    value={strategies.join('، ')}
                    onChange={e => setStrategies(e.target.value.split('،').map(s => s.trim()))}
                    className="w-full bg-slate-950/80 border border-slate-700 rounded-xl p-3 text-xs text-slate-200"
                    placeholder="مثال: التعلم بالاكتشاف، العصف الذهني، المحاكاة الرقمية..."
                  />
                  <span className="text-[10px] text-slate-400">افصل بين الاستراتيجيات بفاصلة (،)</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black text-white">الوسائل والمصادر التعليمية</label>
                  <textarea
                    rows={3}
                    value={aids.join('، ')}
                    onChange={e => setAids(e.target.value.split('،').map(s => s.trim()))}
                    className="w-full bg-slate-950/80 border border-slate-700 rounded-xl p-3 text-xs text-slate-200"
                    placeholder="مثال: الكتاب المدرسي، محاكي PhET، بنك الأسئلة..."
                  />
                  <span className="text-[10px] text-slate-400">افصل بين الوسائل بفاصلة (،)</span>
                </div>
              </div>

              {/* Lesson Flow */}
              <div className="space-y-3">
                <label className="text-xs font-black text-white flex items-center gap-1.5">
                  <Clock size={14} className="text-cyan-400" />
                  سير الحصة والأنشطة الصفية (Lesson Flow)
                </label>

                <div className="space-y-3">
                  <div className="bg-slate-950/60 p-3 rounded-2xl border border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-amber-400">1. التهيئة والتمهيد (5 دقائق)</span>
                    <textarea
                      rows={2}
                      value={intro}
                      onChange={e => setIntro(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                      placeholder="سؤال استثاري ومراجعة المفاهيم السابقة لجذب الانتباه..."
                    />
                  </div>

                  <div className="bg-slate-950/60 p-3 rounded-2xl border border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-blue-400">2. العرض والأنشطة والاستكشاف (25 دقيقة)</span>
                    <textarea
                      rows={3}
                      value={activities}
                      onChange={e => setActivities(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                      placeholder="إجراءات الدرس واستخدام الكتاب والمحاكاة التفاعلية وإشراك الطلاب..."
                    />
                  </div>

                  <div className="bg-slate-950/60 p-3 rounded-2xl border border-white/5 space-y-1.5">
                    <span className="text-[11px] font-black text-emerald-400">3. الخاتمة والتقويم الختامي (10 دقائق)</span>
                    <textarea
                      rows={2}
                      value={summary}
                      onChange={e => setSummary(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                      placeholder="تلخيص الدرس وحل أسئلة تقويمية من بنك الأسئلة..."
                    />
                  </div>
                </div>
              </div>

              {/* Homework */}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-white">الواجب والأنشطة المنزلية</label>
                <input
                  type="text"
                  value={homework}
                  onChange={e => setHomework(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
                  placeholder="مثال: حل التمارين في كراسة الأنشطة والتطبيقات صفحة..."
                />
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOM FLASHCARDS */}
          {activeTab === 'flashcards' && (
            <div className="space-y-6">
              <div className="bg-amber-950/30 border border-amber-500/20 p-4 rounded-2xl text-xs text-amber-200/90 leading-relaxed">
                <span className="font-bold">البطاقات التعليمية المخصصة:</span> يمكنك إضافة بطاقات مفاهيم ومصطلحات جديدة لهذا الدرس لترسيخ المعلومات لدى طلابك. ستظهر هذه البطاقات مباشرة في نافذة "البطاقات التعليمية" للدرس مع شارة تميز خاصة.
              </div>

              {/* Form: Add New Flashcard */}
              <div className="bg-slate-950/80 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Plus size={14} className="text-amber-400" />
                  إضافة بطاقة تعليمية جديدة للدرس
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">الوجه الأمامي (السؤال / المفهوم)</label>
                    <textarea
                      rows={2}
                      value={newCardFront}
                      onChange={e => setNewCardFront(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                      placeholder="مثال: ما هو قانون نيوتن الثاني للحركة؟"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">الوجه الخلفي (الإجابة / الشرح)</label>
                    <textarea
                      rows={2}
                      value={newCardBack}
                      onChange={e => setNewCardBack(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                      placeholder="مثال: القوة المحصلة تساوي الكتلة مضروبة في التسارع (F = m × a)."
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleAddFlashcard}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة البطاقة
                  </button>
                </div>
              </div>

              {/* Existing Flashcards List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300">
                  البطاقات المضافة حالياً ({flashcards.length})
                </h4>

                {flashcards.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة بطاقات مخصصة بعد. أضف أول بطاقة أعلاه.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {flashcards.map((card, i) => (
                      <div key={card.id || i} className="bg-slate-950 p-3.5 rounded-2xl border border-white/5 flex flex-col justify-between gap-2 relative group">
                        <button
                          onClick={() => handleRemoveFlashcard(card.id)}
                          className="absolute top-2.5 left-2.5 p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                          title="حذف البطاقة"
                        >
                          <Trash2 size={14} />
                        </button>
                        <div>
                          <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-500/20">
                            بطاقة {i + 1}
                          </span>
                          <p className="text-xs font-bold text-white mt-1.5">{card.front}</p>
                          <p className="text-xs text-slate-300 mt-1 border-t border-white/5 pt-1.5">{card.back}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: CUSTOM QUESTIONS */}
          {activeTab === 'questions' && (
            <div className="space-y-6">
              <div className="bg-sky-950/30 border border-sky-500/20 p-4 rounded-2xl text-xs text-sky-200/90 leading-relaxed">
                <span className="font-bold">الأسئلة والتقويم التكويني:</span> أضف أسئلة جديدة بنمط الاختيار من متعدد أو صح/خطأ. ستدمج هذه الأسئلة في بنك أسئلة الدرس ليتدرب عليها طلابك ويحصلوا على تصحيح فوري وشرح توضيحي.
              </div>

              {/* Form: Add New Question */}
              <div className="bg-slate-950/80 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Plus size={14} className="text-sky-400" />
                    إضافة سؤال تقويمي جديد
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewQType('multiple_choice')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${newQType === 'multiple_choice' ? 'bg-sky-600 text-white' : 'text-slate-400 bg-slate-900'}`}
                    >
                      اختيار من متعدد
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewQType('true_false')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${newQType === 'true_false' ? 'bg-sky-600 text-white' : 'text-slate-400 bg-slate-900'}`}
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
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                    placeholder="اكتب نص السؤال هنا..."
                  />
                </div>

                {newQType === 'multiple_choice' ? (
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-400 block">الخيارات الأربعة (حدد الخيار الصحيح عبر النقر عليه)</label>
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
                            newQCorrect === opt.idx ? 'bg-emerald-950/40 border-emerald-500/60' : 'bg-slate-900 border-slate-800'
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
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${newQCorrect === 0 ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'}`}
                      >
                        ✓ العبارة صحيحة
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewQCorrect(1)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${newQCorrect === 1 ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-400'}`}
                      >
                        ✗ العبارة خاطئة
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">التوضيح وشرح الحل (يظهر للطالب بعد الإجابة)</label>
                  <input
                    type="text"
                    value={newQExplanation}
                    onChange={e => setNewQExplanation(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="مثال: يرجع ذلك إلى أن القانون ينص على..."
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleAddQuestion}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة السؤال
                  </button>
                </div>
              </div>

              {/* Existing Questions List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300">
                  الأسئلة المضافة حالياً ({questions.length})
                </h4>

                {questions.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة أسئلة تقويمية مخصصة بعد.</p>
                ) : (
                  <div className="space-y-3">
                    {questions.map((q, i) => (
                      <div key={q.id || i} className="bg-slate-950 p-4 rounded-2xl border border-white/5 space-y-2 relative">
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
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 pr-7">
                          {q.options.map((opt, idx) => (
                            <div 
                              key={idx}
                              className={`p-1.5 rounded-lg border ${idx === q.correct_option ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-white/5'}`}
                            >
                              {opt} {idx === q.correct_option && '✓'}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CUSTOM YOUTUBE */}
          {activeTab === 'youtube' && (
            <div className="space-y-6">
              <div className="bg-rose-950/30 border border-rose-500/20 p-4 rounded-2xl text-xs text-rose-200/90 leading-relaxed">
                <span className="font-bold">شروحات وروابط يوتيوب:</span> أضف مقاطع فيديو وشروحات نموذجية من يوتيوب لتعزيز فهم الدرس. يتعرف النظام تلقائياً على كافة صيغ روابط يوتيوب (العادية، المختصرة، أو Shorts) ويدمجها في مشغل الفيديو الخاص بالدرس.
              </div>

              {/* Form: Add New YouTube Video */}
              <div className="bg-slate-950/80 border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Plus size={14} className="text-rose-400" />
                  إضافة فيديو يوتيوب جديد
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">عنوان الفيديو أو الشرح</label>
                    <input
                      type="text"
                      value={newYtTitle}
                      onChange={e => setNewYtTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      placeholder="مثال: تجربة عملية مبسطة لقانون نيوتن الثاني"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">رابط فيديو يوتيوب (YouTube URL)</label>
                    <input
                      type="text"
                      value={newYtUrl}
                      onChange={e => setNewYtUrl(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white text-left font-mono"
                      placeholder="https://youtu.be/..."
                      dir="ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">توجيه أو ملحوظة للطلاب (اختياري)</label>
                  <input
                    type="text"
                    value={newYtDesc}
                    onChange={e => setNewYtDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="مثال: ركز على التجربة عند الدقيقة 02:30 لحل المسألة."
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleAddYoutube}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> إضافة الفيديو
                  </button>
                </div>
              </div>

              {/* Existing Videos List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300">
                  الفيديوهات المضافة حالياً ({youtubeResources.length})
                </h4>

                {youtubeResources.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">لم يتم إضافة شروحات يوتيوب مخصصة بعد.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {youtubeResources.map((yt, i) => (
                      <div key={yt.id || i} className="bg-slate-950 p-3 rounded-2xl border border-white/5 flex gap-3 items-center relative">
                        <button
                          onClick={() => handleRemoveYoutube(yt.id)}
                          className="absolute top-2 left-2 p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                          title="حذف الفيديو"
                        >
                          <Trash2 size={14} />
                        </button>

                        <div className="w-20 aspect-video rounded-lg bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center relative">
                          <img 
                            src={`https://img.youtube.com/vi/${yt.video_id}/mqdefault.jpg`} 
                            alt={yt.title}
                            className="w-full h-full object-cover"
                            onError={(e) => { (e.target as any).style.display = 'none'; }}
                          />
                          <Video size={16} className="text-rose-400 absolute" />
                        </div>

                        <div className="min-w-0 pr-1">
                          <h5 className="text-xs font-bold text-white truncate">{yt.title}</h5>
                          <p className="text-[10px] text-slate-400 line-clamp-1">{yt.description || 'شرح يوتيوب'}</p>
                          <span className="text-[9px] text-rose-300/80 font-mono mt-0.5 block">{yt.video_id}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PRIVACY & SHARING */}
          {activeTab === 'privacy' && (
            <div className="space-y-6">
              <div className="bg-slate-950/80 p-5 rounded-2xl border border-white/10 space-y-4">
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Share2 size={16} className="text-emerald-400" />
                  إعدادات خصوصية ومشاركة خطة الدرس
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div 
                    onClick={() => setIsPublic(false)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      !isPublic 
                        ? 'bg-amber-950/30 border-amber-500/60 ring-2 ring-amber-500/20' 
                        : 'bg-slate-900 border-white/5 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
                        <Lock size={15} />
                      </div>
                      <span className="text-xs font-black text-white">خاص بي فقط</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      هذه الخطة والأنشطة المخصصة تكون مرئية لك فقط وللطلاب المسجلين في فصولك الدراسية التابعة لهذا المقرر.
                    </p>
                  </div>

                  <div 
                    onClick={() => setIsPublic(true)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      isPublic 
                        ? 'bg-emerald-950/30 border-emerald-500/60 ring-2 ring-emerald-500/20' 
                        : 'bg-slate-900 border-white/5 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                        <Globe2 size={15} />
                      </div>
                      <span className="text-xs font-black text-white">مشاركة عامة مع معلمي اليمن</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      تتاح الخطة في مكتبة التحضير المشتركة ليستفيد منها زملاؤك المعلمون في محافظات اليمن، وتكسب <span className="text-emerald-400 font-bold">+50 نقطة سمعة</span> لترقية شارتك المهنية.
                    </p>
                  </div>
                </div>
              </div>

              {/* MoE Official supervisory compliance notice */}
              <div className="bg-blue-950/20 border border-blue-500/20 p-4 rounded-2xl flex items-start gap-3">
                <Award size={20} className="text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-300 space-y-1">
                  <span className="font-bold text-white block">متوافق مع التوجيه التربوي بوزارة التربية والتعليم:</span>
                  <p className="text-slate-400 leading-relaxed">
                    تلتزم هذه الخطة بجميع عناصر دفتر التحضير الورقي الرسمي، بما في ذلك الأهداف السلوكية وفق مستويات بلوم، واستراتيجيات التعلم النشط، والوسائل التعليمية، والتقويم التكويني.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-950 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            {toastMessage && (
              <span className="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-500/30 px-3 py-1 rounded-full animate-fade-in">
                ✓ {toastMessage}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
            >
              إلغاء
            </button>

            <button
              onClick={handleSaveAll}
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التخصيص والأنشطة'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
