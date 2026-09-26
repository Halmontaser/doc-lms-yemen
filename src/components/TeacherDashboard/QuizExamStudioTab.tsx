import React, { useState } from 'react';
import { 
  BookOpen, 
  Plus, 
  Trash2, 
  Share2, 
  CheckCircle2, 
  Clock, 
  HelpCircle, 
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
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TeacherQuiz, TeacherQuizQuestion, teacherService } from '../../services/teacherService';

interface QuizExamStudioTabProps {
  teacherId: string;
  quizzes: TeacherQuiz[];
  onRefresh: () => void;
  isCreateOpenInitial?: boolean;
}

export const QuizExamStudioTab: React.FC<QuizExamStudioTabProps> = ({
  teacherId,
  quizzes,
  onRefresh,
  isCreateOpenInitial = false
}) => {
  const [isCreating, setIsCreating] = useState(isCreateOpenInitial);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saving, setSaving] = useState(false);

  // New Quiz State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimit, setTimeLimit] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [isMinisterial, setIsMinisterial] = useState(true);

  const [questions, setQuestions] = useState<TeacherQuizQuestion[]>([
    {
      question_text: 'أي من الكميات الفيزيائية التالية تعتبر كمية متجهة؟',
      question_type: 'multiple_choice',
      difficulty: 'medium',
      options: ['المسافة', 'السرعة المتجهة', 'الكتلة', 'الزمن'],
      correct_answer: 'السرعة المتجهة',
      explanation: 'السرعة المتجهة تتحدد بالمقدار والاتجاه معاً، بينما المسافة والكتلة والزمن كميات قياسية.',
      feedback: 'تذكر دائماً أن الكميات المتجهة تلزم لتحديدها قيمة اتجاهية محددة.',
      points: 2
    },
    {
      question_text: 'وحدة قياس القوة في النظام الدولي للوحدات هي النيوتن.',
      question_type: 'true_false',
      difficulty: 'easy',
      options: ['صح', 'خطأ'],
      correct_answer: 'صح',
      explanation: 'النيوتن يعادل كجم.م/ث² وهو الوحدة الرسمية لقياس القوة في النظام الدولي SI.',
      feedback: 'إجابة ممتازة! النيوتن هو القوة التي تكسب كجم واحداً تسارعاً قدره 1 م/ث².',
      points: 1
    }
  ]);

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
      // If this option was selected as correct answer, update correct_answer too
      if (copy[qIdx].correct_answer === prevOptVal && prevOptVal !== '') {
        copy[qIdx].correct_answer = val;
      }
      return copy;
    });
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('يرجى إدخال عنوان الاختبار.');
      return;
    }
    if (questions.length === 0) {
      alert('يرجى إضافة سؤال واحد على الأقل.');
      return;
    }

    // Verify all questions have text and a chosen correct answer
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        alert(`يرجى كتابة نص السؤال رقم ${i + 1}.`);
        return;
      }
      if (!q.correct_answer.trim()) {
        alert(`يرجى تحديد الإجابة النموذجية الصحيحة للسؤال رقم ${i + 1}.`);
        return;
      }
      if (q.question_type === 'multiple_choice') {
        const emptyOpt = q.options.some(opt => !opt.trim());
        if (emptyOpt) {
          alert(`يرجى كتابة جميع الخيارات الأربعة للسؤال رقم ${i + 1}.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      await teacherService.createQuiz(teacherId, {
        title,
        description,
        subject,
        grade,
        difficulty,
        passing_score: passingScore,
        time_limit_minutes: timeLimit,
        is_ministerial_style: isMinisterial,
        is_public: isPublic,
        questions
      });

      alert('تم حفظ ونشر الاختبار بنجاح!');
      setIsCreating(false);
      onRefresh();
      // Reset form
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error('Save quiz error:', err);
      alert('حدث خطأ أثناء الحفظ.');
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
    return `${origin}/demo?quizId=${quizId}`;
  };

  const handleCopyLink = (quiz: TeacherQuiz) => {
    const url = getQuizShareUrl(quiz.id);
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleWhatsAppShare = (quiz: TeacherQuiz) => {
    const url = getQuizShareUrl(quiz.id);
    const message = `✨ اختبار تجريبي تفاعلي مؤتمت في مادة ${quiz.subject} (الصف ${quiz.grade}):\n"${quiz.title}"\nأجب عن الأسئلة واحصل على درجتك والتفسير النموذجي فوراً عبر منصة مدرستي الذكية:\n${url}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const mcqLetters = ['أ', 'ب', 'ج', 'د'];

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner & Action */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            استوديو الاختبارات والأتمتة الوزارية 📝
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            صمم نماذج أتمتة وزارية متقدمة (اختيار من متعدد وصح/خطأ) مع تحديد درجات الصعوبة والتغذية الراجعة الفورية.
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          إنشاء اختبار تفاعلي جديد
        </button>
      </div>

      {/* QUIZZES LIST */}
      {quizzes.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="font-bold text-white text-sm">لا توجد اختبارات منشورة بعد</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            ابدأ بإنشاء أول اختبار مؤتمت لنشره لطلابك ومشاركته عبر واتساب لكسب تقييمات ومتابعين.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-500 transition-colors"
          >
            إنشاء أول اختبار
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quizzes.map(quiz => {
            const mcqCount = quiz.questions?.filter(q => q.question_type === 'multiple_choice').length || 0;
            const tfCount = quiz.questions?.filter(q => q.question_type === 'true_false').length || 0;
            const totalPoints = quiz.questions?.reduce((sum, q) => sum + (q.points || 1), 0) || (quiz.questions?.length || 0) * 2;

            return (
              <div
                key={quiz.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                        {quiz.subject} • الصف {quiz.grade}
                      </span>

                      {/* Difficulty Badge */}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        quiz.difficulty === 'easy'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                          : quiz.difficulty === 'hard'
                          ? 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                          : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                      }`}>
                        {quiz.difficulty === 'easy' ? '🟢 مستوى سهل' : quiz.difficulty === 'hard' ? '🔴 مستوى متقدم (صعب)' : '🟡 مستوى متوسط'}
                      </span>

                      {quiz.is_ministerial_style && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                          🇾🇪 أتمتة وزارية
                        </span>
                      )}
                      
                      {quiz.is_public ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          عام
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                          خاص بصفك
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleDeleteQuiz(quiz.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      title="حذف الاختبار"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-bold text-white text-sm mb-1">{quiz.title}</h3>
                  {quiz.description && (
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">{quiz.description}</p>
                  )}

                  {/* Question breakdown info */}
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold mb-3 flex-wrap">
                    <span className="bg-slate-800 px-2 py-0.5 rounded-md">
                      {mcqCount} اختيار من متعدد
                    </span>
                    <span className="bg-slate-800 px-2 py-0.5 rounded-md">
                      {tfCount} صح أو خطأ
                    </span>
                    <span className="bg-purple-900/40 text-purple-300 px-2 py-0.5 rounded-md border border-purple-700/40">
                      مجموع الدرجات: {totalPoints}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-800/60 rounded-xl my-2 text-center">
                    <div>
                      <div className="text-[10px] text-slate-400">الأسئلة</div>
                      <div className="text-xs font-black text-white">{quiz.questions?.length || 0}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">محاولات الحل</div>
                      <div className="text-xs font-black text-blue-400">{quiz.attempts_count || 0}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">متوسط الدرجة</div>
                      <div className="text-xs font-black text-emerald-400">{quiz.average_score || 85}%</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-800/80 pt-3">
                  <button
                    onClick={() => handleWhatsAppShare(quiz)}
                    className="flex-1 py-2 bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-500/30"
                  >
                    <Send className="w-3.5 h-3.5" />
                    مشاركة واتساب
                  </button>

                  <button
                    onClick={() => handleCopyLink(quiz)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    title="نسخ الرابط المباشر"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    نسخ
                  </button>

                  <a
                    href={getQuizShareUrl(quiz.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-colors"
                    title="معاينة كطالب"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE QUIZ MODAL */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
                <button
                  onClick={() => setIsCreating(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">إنشاء اختبار تفاعلي / مؤتمت جديد</h3>
                  <Sparkles className="w-5 h-5 text-purple-400" />
                </div>
              </div>

              <form onSubmit={handleSaveQuiz} className="space-y-6">
                {/* Basic Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 md:col-span-3">
                    <label className="block text-xs font-bold text-slate-300 mb-1">عنوان الاختبار *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: الاختبار الشامل: قوانين نيوتن والجاذبية الأرضية (وزاري)"
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-purple-500/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المادة الدراسية</label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="الفيزياء">الفيزياء</option>
                      <option value="الرياضيات">الرياضيات</option>
                      <option value="الكيمياء">الكيمياء</option>
                      <option value="الأحياء">الأحياء</option>
                      <option value="اللغة العربية">اللغة العربية</option>
                      <option value="اللغة الإنجليزية">اللغة الإنجليزية</option>
                      <option value="التربية الإسلامية">التربية الإسلامية</option>
                      <option value="العلوم">العلوم العامة</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">الصف الدراسي</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="12">الصف الثاني عشر (الثالث ثانوي)</option>
                      <option value="11">الصف الحادي عشر (الثاني ثانوي)</option>
                      <option value="10">الصف العاشر (الأول ثانوي)</option>
                      <option value="9">الصف التاسع الأساسي</option>
                    </select>
                  </div>

                  {/* Quiz Overall Difficulty */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">مستوى صعوبة الاختبار</label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-800 rounded-xl border border-slate-700">
                      <button
                        type="button"
                        onClick={() => setDifficulty('easy')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          difficulty === 'easy' 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        🟢 سهل
                      </button>
                      <button
                        type="button"
                        onClick={() => setDifficulty('medium')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          difficulty === 'medium' 
                            ? 'bg-amber-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        🟡 متوسط
                      </button>
                      <button
                        type="button"
                        onClick={() => setDifficulty('hard')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          difficulty === 'hard' 
                            ? 'bg-rose-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        🔴 صعب
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">نسبة النجاح (%)</label>
                    <input
                      type="number"
                      min={40}
                      max={100}
                      value={passingScore}
                      onChange={(e) => setPassingScore(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">مدة الاختبار (بالدقائق)</label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(Number(e.target.value))}
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 md:col-span-3">
                    <label className="block text-xs font-bold text-slate-300 mb-1">وصف الاختبار أو إرشادات للطلاب</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="تعليمات الاختبار، الفصول المشمولة، وأهم التوجيهات الوزارية..."
                      className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium outline-none"
                    />
                  </div>
                </div>

                {/* Toggles */}
                <div className="flex flex-wrap items-center gap-6 p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={isMinisterial}
                      onChange={(e) => setIsMinisterial(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 bg-slate-700 border-slate-600"
                    />
                    <span>نمط الأتمتة الوزارية اليمني (تصحيح فوري وعرض خطوات الحل)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 bg-slate-700 border-slate-600"
                    />
                    <span>نشر عام (يظهر في ملفك الترويجي لجميع الطلاب)</span>
                  </label>
                </div>

                {/* Questions Section */}
                <div className="space-y-5 border-t border-slate-800 pt-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-purple-300 font-bold bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                      {questions.length} أسئلة مضافة • مجموع الدرجات: {questions.reduce((acc, q) => acc + (q.points || 1), 0)}
                    </span>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-purple-400" />
                      بنك الأسئلة والخيارات التفاعلية
                    </h4>
                  </div>

                  {questions.map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="p-5 bg-slate-800/50 border border-slate-700/80 rounded-2xl space-y-4 relative group hover:border-slate-600 transition-all shadow-sm"
                    >
                      {/* Question Top Row: Number, Type Toggle, Difficulty Selector, Points, Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/60">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center text-xs font-black shadow-md shadow-purple-600/30">
                            {qIdx + 1}
                          </span>

                          {/* Question Type Toggle */}
                          <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-700">
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIdx, 'multiple_choice')}
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                q.question_type === 'multiple_choice'
                                  ? 'bg-purple-600 text-white shadow-sm'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              اختيار من متعدد (MCQ)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIdx, 'true_false')}
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                q.question_type === 'true_false'
                                  ? 'bg-purple-600 text-white shadow-sm'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              صح أو خطأ (TF)
                            </button>
                          </div>

                          {/* Difficulty Selector */}
                          <div className="flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded-xl border border-slate-700">
                            <span className="text-[10px] text-slate-400 font-bold ml-1">الصعوبة:</span>
                            {(['easy', 'medium', 'hard'] as const).map(diff => (
                              <button
                                key={diff}
                                type="button"
                                onClick={() => handleQuestionDifficultyChange(qIdx, diff)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                  (q.difficulty || 'medium') === diff
                                    ? diff === 'easy'
                                      ? 'bg-emerald-600 text-white'
                                      : diff === 'hard'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-amber-600 text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {diff === 'easy' ? 'سهل' : diff === 'hard' ? 'صعب' : 'متوسط'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {/* Points Input */}
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <span className="font-bold text-[11px]">الدرجات:</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={q.points || 1}
                              onChange={(e) => handleUpdateQuestion(qIdx, 'points', Number(e.target.value))}
                              className="w-12 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-center text-xs font-black text-amber-400 outline-none"
                            />
                          </div>

                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(qIdx)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg text-xs transition-colors cursor-pointer"
                              title="حذف السؤال"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Question Text */}
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          نص السؤال *
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={q.question_text}
                          onChange={(e) => handleUpdateQuestion(qIdx, 'question_text', e.target.value)}
                          placeholder="اكتب نص السؤال بدقة وصيغة واضحة وفق معايير الأتمتة الوزارية..."
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-purple-500/30 outline-none transition-all resize-none"
                        />
                      </div>

                      {/* DYNAMIC OPTIONS RENDERING */}
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-2 flex items-center justify-between">
                          <span>
                            {q.question_type === 'true_false' 
                              ? 'حدد الإجابة النموذجية (انقر على الخيار الصحيح):' 
                              : 'الخيارات الأربعة (حدد خيار الإجابة الصحيحة بالضغط عليه):'}
                          </span>
                          {q.correct_answer && (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" />
                              تم اختيار الإجابة: ({q.correct_answer})
                            </span>
                          )}
                        </label>

                        {/* Case 1: True / False */}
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
                                  className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-950/30 text-emerald-300 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-950/40'
                                      : 'border-slate-700/80 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <Icon className={`w-5 h-5 ${isSelected ? 'text-emerald-400' : 'text-slate-500'}`} />
                                    <span className="text-base font-black">{tf.label}</span>
                                  </div>
                                  <span className="text-[11px]">{tf.sub}</span>
                                  {isSelected && (
                                    <span className="mt-1 text-[10px] font-black text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full">
                                      ✓ الإجابة النموذجية الصحيحة
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          /* Case 2: Multiple Choice (4 Options) */
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {q.options.map((opt, optIdx) => {
                              const letter = mcqLetters[optIdx];
                              const isSelected = q.correct_answer === opt && opt.trim() !== '';

                              return (
                                <div
                                  key={optIdx}
                                  className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl border transition-all ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-950/20 ring-1 ring-emerald-500/40'
                                      : 'border-slate-700 bg-slate-900 hover:border-slate-600'
                                  }`}
                                >
                                  {/* Select as Correct Answer Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (opt.trim()) {
                                        handleUpdateQuestion(qIdx, 'correct_answer', opt);
                                      } else {
                                        alert('يرجى كتابة نص الخيار أولاً قبل تحديده كإجابة صحيحة.');
                                      }
                                    }}
                                    className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition-all cursor-pointer ${
                                      isSelected
                                        ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/30'
                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                                    title="انقر لتحديد هذا الخيار كإجابة صحيحة"
                                  >
                                    {isSelected ? '✓' : letter}
                                  </button>

                                  {/* Option Input */}
                                  <input
                                    type="text"
                                    required
                                    value={opt}
                                    onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                    placeholder={`نص الخيار (${letter})...`}
                                    className="w-full bg-transparent text-xs text-white outline-none font-medium"
                                  />

                                  {isSelected && (
                                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md shrink-0">
                                      صحيحة
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Explanation & Model Feedback */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        {/* Explanation / Steps */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                            <span>خطوات الحل والتفسير النموذجي (Explanation)</span>
                          </label>
                          <textarea
                            rows={2}
                            value={q.explanation || ''}
                            onChange={(e) => handleUpdateQuestion(qIdx, 'explanation', e.target.value)}
                            placeholder="تفسير الإجابة وخطوات الحل الرياضي/العلمي (يظهر للطالب بعد إكمال الحل)..."
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 text-[11px] outline-none resize-none focus:border-slate-700"
                          />
                        </div>

                        {/* Pedagogical Feedback / Hint */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-purple-400" />
                            <span>التغذية الراجعة والتوجيه الوزاري (Feedback)</span>
                          </label>
                          <textarea
                            rows={2}
                            value={q.feedback || ''}
                            onChange={(e) => handleUpdateQuestion(qIdx, 'feedback', e.target.value)}
                            placeholder="توجيه أو نصيحة للطالب لتجنب الوقوع في فخاخ الأسئلة الوزارية الشائعة..."
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 text-[11px] outline-none resize-none focus:border-slate-700"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="w-full py-3 border border-dashed border-purple-500/40 hover:border-purple-500 text-purple-300 hover:text-purple-200 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer bg-purple-500/5 hover:bg-purple-500/10 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة سؤال جديد إلى الاختبار
                  </button>
                </div>

                {/* Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-7 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الحفظ والنشر...' : 'حفظ ونشر الاختبار الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
