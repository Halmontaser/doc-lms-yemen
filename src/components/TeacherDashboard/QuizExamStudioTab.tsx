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
  Shuffle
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
  const [selectedQuizForShare, setSelectedQuizForShare] = useState<TeacherQuiz | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saving, setSaving] = useState(false);

  // New Quiz State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('10');
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimit, setTimeLimit] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [isMinisterial, setIsMinisterial] = useState(true);

  const [questions, setQuestions] = useState<TeacherQuizQuestion[]>([
    {
      question_text: 'أي من الكميات الفيزيائية التالية تعتبر كمية متجهة؟',
      question_type: 'multiple_choice',
      options: ['المسافة', 'السرعة المتجهة', 'الكتلة', 'الزمن'],
      correct_answer: 'السرعة المتجهة',
      explanation: 'السرعة المتجهة تتحدد بالمقدار والاتجاه معاً، بينما المسافة والكتلة والزمن كميات قياسية.',
      points: 2
    },
    {
      question_text: 'وحدة قياس القوة في النظام الدولي هي النيوتن.',
      question_type: 'true_false',
      options: ['صح', 'خطأ'],
      correct_answer: 'صح',
      explanation: 'النيوتن يعادل كجم.م/ث².',
      points: 1
    }
  ]);

  const handleAddQuestion = () => {
    setQuestions(prev => [
      ...prev,
      {
        question_text: '',
        question_type: 'multiple_choice',
        options: ['', '', '', ''],
        correct_answer: '',
        explanation: '',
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

  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setQuestions(prev => {
      const copy = [...prev];
      const opts = [...copy[qIdx].options];
      opts[optIdx] = val;
      copy[qIdx].options = opts;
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

    setSaving(true);
    try {
      await teacherService.createQuiz(teacherId, {
        title,
        description,
        subject,
        grade,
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

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner & Action */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            استوديو الاختبارات والأتمتة الوزارية 📝
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            صمم نماذج اختبارات مؤتمتة، واختبارات تجريبية تفاعلية مع التصحيح الفوري وخطوات الحل التوضيحية لطلابك.
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          إنشاء اختبار جديد
        </button>
      </div>

      {/* Quizzes List */}
      {quizzes.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-3">
          <BookOpen className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">لم تقم بإنشاء اختبارات حتى الآن</h3>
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
          {quizzes.map(quiz => (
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
                    {quiz.is_ministerial_style && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                        🇾🇪 نمط أتمتة وزارية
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

                <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-800/60 rounded-xl my-3 text-center">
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
          ))}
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
              className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 max-h-[90vh] overflow-y-auto"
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

              <form onSubmit={handleSaveQuiz} className="space-y-5">
                {/* Basic Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">عنوان الاختبار</label>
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
                </div>

                {/* Toggles */}
                <div className="flex items-center gap-6 p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={isMinisterial}
                      onChange={(e) => setIsMinisterial(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 bg-slate-700 border-slate-600"
                    />
                    <span>نمط الأتمتة الوزارية اليمني (تصحيح فوري)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 bg-slate-700 border-slate-600"
                    />
                    <span>نشر عام (يظهر في ملفك لجميع الطلاب)</span>
                  </label>
                </div>

                {/* Questions Section */}
                <div className="space-y-4 border-t border-slate-800 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-bold">{questions.length} أسئلة مضافة</span>
                    <h4 className="text-sm font-black text-white">الأسئلة والخيارات</h4>
                  </div>

                  {questions.map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3 relative group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-600/30 text-purple-300 flex items-center justify-center text-xs font-black">
                            {qIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-white">السؤال {qIdx + 1}</span>
                        </div>

                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(qIdx)}
                            className="text-slate-500 hover:text-rose-400 p-1 text-xs"
                          >
                            حذف السؤال
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        required
                        value={q.question_text}
                        onChange={(e) => handleUpdateQuestion(qIdx, 'question_text', e.target.value)}
                        placeholder="نص السؤال هنا..."
                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-1 focus:ring-purple-500 outline-none"
                      />

                      {/* Options */}
                      {q.question_type === 'multiple_choice' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                              <input
                                type="radio"
                                name={`correct_${qIdx}`}
                                checked={q.correct_answer === opt && opt !== ''}
                                onChange={() => handleUpdateQuestion(qIdx, 'correct_answer', opt)}
                                title="اختر كإجابة صحيحة"
                                className="cursor-pointer"
                              />
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                placeholder={`الخيار ${optIdx + 1}`}
                                className="w-full bg-transparent text-xs text-white outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center gap-4 py-1">
                          {['صح', 'خطأ'].map(val => (
                            <label key={val} className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                              <input
                                type="radio"
                                name={`correct_tf_${qIdx}`}
                                checked={q.correct_answer === val}
                                onChange={() => handleUpdateQuestion(qIdx, 'correct_answer', val)}
                              />
                              <span>{val}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {/* Explanation */}
                      <input
                        type="text"
                        value={q.explanation || ''}
                        onChange={(e) => handleUpdateQuestion(qIdx, 'explanation', e.target.value)}
                        placeholder="تفسير أو خطوات الحل النموذجي (يظهر للطالب بعد الإجابة)..."
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 text-[11px] outline-none"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="w-full py-2.5 border border-dashed border-purple-500/40 hover:border-purple-500 text-purple-300 hover:text-purple-200 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-purple-500/5 hover:bg-purple-500/10"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة سؤال آخر
                  </button>
                </div>

                {/* Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الحفظ...' : 'حفظ ونشر الاختبار'}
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
