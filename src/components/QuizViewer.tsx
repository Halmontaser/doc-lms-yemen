import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { CheckCircle, XCircle, ChevronRight, RefreshCw, Trophy, AlertCircle, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useLMSEvents } from '../hooks/useLMSEvents';
import { GifLoader } from './GifLoader';

interface Question {
  question_id: string;
  question_text: string;
  question_type: string;
  options: string[];
  correct_answer: string;
  explanation?: string;
}

interface Quiz {
  quiz_id: string;
  quiz_title: string;
  description: string;
  passing_score: number;
  tenant_id: string;
}

interface QuizViewerProps {
  targetId: string;
  targetType: string;
  onComplete?: (score: number, passed: boolean) => void;
}

export const QuizViewer: React.FC<QuizViewerProps> = ({ targetId, targetType, onComplete }) => {
  const { user } = useAuth();
  const { trackQuizResult } = useLMSEvents();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchQuiz();
  }, [targetId, targetType]);

  const fetchQuiz = async () => {
    setLoading(true);
    try {
      if (targetId === 'demo') {
        setQuiz({
          quiz_id: 'demo',
          quiz_title: 'Demo Comprehensive Quiz',
          description: 'This is a demo quiz to test rendering.',
          passing_score: 70,
          tenant_id: 'demo',
        });
        setQuestions([
          {
            question_id: 'q1',
            question_text: 'What is 2 + 2?',
            question_type: 'multiple_choice',
            options: ['3', '4', '5', '6'],
            correct_answer: '4',
            explanation: 'Basic math: two plus two equals four.'
          },
          {
            question_id: 'q2',
            question_text: 'The sky is generally blue during a clear day.',
            question_type: 'true_false',
            options: ['True', 'False'],
            correct_answer: 'True',
            explanation: 'Rayleigh scattering makes the sky appear blue.'
          },
          {
            question_id: 'q3',
            question_text: 'Match the countries to their capitals.',
            question_type: 'matching',
            options: ['France::Paris', 'Japan::Tokyo', 'Italy::Rome'],
            correct_answer: 'matching',
            explanation: 'Review world capitals.'
          },
          {
            question_id: 'q4',
            question_text: 'The chemical formula for water is [blank] and for carbon dioxide is [blank].',
            question_type: 'fill_in_the_blank',
            options: ['H2O', 'CO2'],
            correct_answer: 'fill_in_the_blank',
            explanation: 'H2O stands for water, CO2 stands for carbon dioxide.'
          },
          {
            question_id: 'q5',
            question_text: 'The [blank] jumps over the lazy [blank].',
            question_type: 'drag_text',
            options: ['quick', 'brown', 'fox', 'dog', 'cat', 'jumps'],
            correct_answer: JSON.stringify(['fox', 'dog']),
            explanation: 'The quick brown fox jumps over the lazy dog.'
          },
          {
            question_id: 'q6',
            question_text: 'What is the largest planet in our solar system?',
            question_type: 'short_answer',
            options: [],
            correct_answer: 'Jupiter',
            explanation: 'Jupiter is the largest gas giant in the Solar System.'
          },
          {
            question_id: 'q7',
            question_text: 'Explain the theory of relativity in simple terms.',
            question_type: 'long_answer',
            options: [],
            correct_answer: '',
            explanation: 'This is subjectively graded.'
          }
        ] as any[]);
        setLoading(false);
        return;
      }
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .eq('lesson_id', targetId)
        .single();

      if (quizError) throw quizError;
      setQuiz(quizData);

      const { data: questionsData, error: qError } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quizData.quiz_id)
        .order('order_index', { ascending: true });

      if (qError) throw qError;
      setQuestions(questionsData || []);
    } catch (err) {
      console.error('Error fetching quiz:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const handleMatchingAnswer = (questionId: string, left: string, right: string) => {
    setAnswers(prev => {
      const existing = prev[questionId] ? JSON.parse(prev[questionId]) : {};
      return {
        ...prev,
        [questionId]: JSON.stringify({ ...existing, [left]: right })
      };
    });
  };

  const handleArrayAnswer = (questionId: string, index: number, value: string) => {
    setAnswers(prev => {
      let existing: string[];
      try {
        existing = prev[questionId] ? JSON.parse(prev[questionId]) : [];
      } catch { existing = []; }
      const updated = [...existing];
      updated[index] = value;
      return { ...prev, [questionId]: JSON.stringify(updated) };
    });
  };

  const isQuestionAnswered = (q: Question) => {
    if (!answers[q.question_id]) return false;
    if (q.question_type === 'matching') {
      try {
        const pairs = JSON.parse(answers[q.question_id]);
        return q.options.every(opt => {
          const [left] = (opt || '').split('::');
          return !!pairs[left];
        });
      } catch {
        return false;
      }
    } else if (q.question_type === 'fill_in_the_blank' || q.question_type === 'drag_text') {
      try {
        const answersArr = JSON.parse(answers[q.question_id] || '[]');
        const blankCount = (q.question_text.match(/\[blank\]/g) || []).length;
        if (blankCount === 0) return true; // graceful fallback
        return answersArr.length === blankCount && answersArr.every((a: any) => a && typeof a === 'string' && a.trim() !== '');
      } catch { return false; }
    }
    return answers[q.question_id].trim() !== '';
  };

  const handleSubmit = async () => {
    if (!user || !quiz) return;
    setSubmitting(true);

    let correctCount = 0;
    questions.forEach(q => {
      if (q.question_type === 'matching') {
        try {
          const userPairs = JSON.parse(answers[q.question_id] || '{}');
          let isCorrect = true;
          q.options.forEach(opt => {
            const [left = '', right = ''] = (opt || '').split('::');
            if (userPairs[left] !== right) {
              isCorrect = false;
            }
          });
          if (isCorrect) correctCount++;
        } catch {}
      } else if (q.question_type === 'fill_in_the_blank' || q.question_type === 'drag_text') {
        try {
          const userAnswers = JSON.parse(answers[q.question_id] || '[]');
          let correctAnswers = [];
          if (q.question_type === 'drag_text') {
            correctAnswers = JSON.parse(q.correct_answer || '[]');
          } else {
            correctAnswers = q.options;
          }
          
          let isCorrect = true;
          const blankCount = (q.question_text.match(/\[blank\]/g) || []).length;
          if (blankCount > 0) {
            for (let i = 0; i < blankCount; i++) {
              const userVal = (userAnswers[i] || '').toString().toLowerCase().trim();
              const correctVal = (correctAnswers[i] || '').toString().toLowerCase().trim();
              if (userVal !== correctVal) isCorrect = false;
            }
            if (isCorrect) correctCount++;
          }
        } catch {}
      } else if (q.question_type === 'short_answer') {
        const userVal = (answers[q.question_id] || '').toLowerCase().trim();
        const correctVal = (q.correct_answer || '').toLowerCase().trim();
        if (userVal === correctVal) correctCount++;
      } else if (q.question_type === 'long_answer') {
        correctCount++; // Manual grading stub: automatically give points for now
      } else {
        if (answers[q.question_id] === q.correct_answer) {
          correctCount++;
        }
      }
    });

    const finalScore = Math.round((correctCount / questions.length) * 100);
    const passed = finalScore >= quiz.passing_score;

    try {
      const { error } = await supabase
        .from('quiz_submissions')
        .insert([{
          user_id: user.id,
          quiz_id: quiz.quiz_id,
          score: finalScore,
          total_questions: questions.length,
          passed,
          answers
        }]);

      if (error) throw error;

      // Track with Unified Event System (handles xAPI, Gamification, and Webhooks)
      await trackQuizResult(quiz.quiz_id, finalScore, passed, targetId);

      setScore(finalScore);
      setShowResults(true);
      if (onComplete) onComplete(finalScore, passed);
    } catch (err) {
      console.error('Error submitting quiz:', err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <GifLoader size="md" label="جاري تحميل الاختبار..." className="p-8" />;
  
  if (!quiz) {
    return (
      <div className="bg-white p-12 rounded-3xl border border-slate-200 shadow-sm text-center" dir="rtl">
        <HelpCircle className="w-16 h-16 text-slate-200 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-900">لا يوجد اختبار متاح</h3>
        <p className="text-slate-500 mt-2">لا يوجد تقييم متاح لهذا الدرس حتى الآن.</p>
      </div>
    );
  }

  if (showResults) {
    const passed = score >= quiz.passing_score;
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-8 rounded-3xl border-2 border-slate-100 shadow-xl text-center"
        dir="rtl"
      >
        <div className={cn(
          "w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg",
          passed ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"
        )}>
          {passed ? <Trophy className="w-10 h-10" /> : <AlertCircle className="w-10 h-10" />}
        </div>
        <h3 className="text-3xl font-black text-slate-900 mb-2">
          {passed ? 'تهانينا!' : 'استمر في التدريب!'}
        </h3>
        <p className="text-slate-500 font-medium mb-8">
          لقد حصلت على <span className="text-indigo-600 font-bold">{score}%</span> في اختبار {quiz.quiz_title}.
          {passed ? ' لقد اجتزت هذا التقييم بنجاح.' : ` تحتاج إلى ${quiz.passing_score}% للنجاح.`}
        </p>

        <div className="text-right mt-8 space-y-6">
          <h4 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-2">مراجعة الإجابات</h4>
          {questions.map((q, idx) => {
            let isCorrect = false;
            let userAnswerLabel = answers[q.question_id] || 'No answer';

            if (q.question_type === 'matching') {
              try {
                const userPairs = JSON.parse(answers[q.question_id] || '{}');
                isCorrect = true;
                const formattedAnswers: string[] = [];
                q.options.forEach(opt => {
                  const [left = '', right = ''] = (opt || '').split('::');
                  if (userPairs[left] !== right) isCorrect = false;
                  formattedAnswers.push(`${left} → ${userPairs[left] || '?'}`);
                });
                userAnswerLabel = formattedAnswers.join(', ');
              } catch {
                isCorrect = false;
              }
            } else if (q.question_type === 'fill_in_the_blank' || q.question_type === 'drag_text') {
              try {
                const userAnswers = JSON.parse(answers[q.question_id] || '[]');
                let correctAnswers = [];
                if (q.question_type === 'drag_text') {
                  correctAnswers = JSON.parse(q.correct_answer || '[]');
                } else {
                  correctAnswers = q.options;
                }
                isCorrect = true;
                const blankCount = (q.question_text.match(/\[blank\]/g) || []).length;
                if (blankCount > 0) {
                  for (let i = 0; i < blankCount; i++) {
                    const userVal = (userAnswers[i] || '').toString().toLowerCase().trim();
                    const correctVal = (correctAnswers[i] || '').toString().toLowerCase().trim();
                    if (userVal !== correctVal) isCorrect = false;
                  }
                }
                userAnswerLabel = userAnswers.join(', ');
              } catch {
                isCorrect = false;
              }
            } else if (q.question_type === 'short_answer') {
              const userVal = (answers[q.question_id] || '').toLowerCase().trim();
              const correctVal = (q.correct_answer || '').toLowerCase().trim();
              isCorrect = userVal === correctVal;
              userAnswerLabel = answers[q.question_id];
            } else if (q.question_type === 'long_answer') {
              isCorrect = true;
              userAnswerLabel = answers[q.question_id] || 'No answer';
            } else {
              isCorrect = answers[q.question_id] === q.correct_answer;
            }

            return (
              <div key={q.question_id} className={cn("p-4 rounded-xl border border-slate-100 bg-slate-50 relative", isCorrect ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50")}>
                <div className="flex items-start gap-3">
                  <div className="mt-1 shrink-0">
                    {isCorrect ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-red-600" />}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{idx + 1}. {q.question_text}</p>
                    <p className="text-sm mt-1 text-slate-600">
                      <span className="font-semibold text-slate-800">إجابتك:</span> {userAnswerLabel === 'No answer' ? 'بدون إجابة' : userAnswerLabel}
                    </p>
                    {!isCorrect && (
                      <p className="text-sm mt-1 text-slate-600">
                        <span className="font-semibold text-slate-800">الإجابة الصحيحة:</span> {
                          q.question_type === 'matching' 
                            ? q.options.map(opt => opt.replace('::', ' → ')).join(', ')
                            : (q.question_type === 'fill_in_the_blank' 
                                ? q.options.join(', ') 
                                : (q.question_type === 'drag_text' 
                                    ? (JSON.parse(q.correct_answer || '[]').join(', ') || 'N/A')
                                    : q.correct_answer)
                            )
                        }
                      </p>
                    )}
                    {q.explanation && (
                      <div className="mt-3 p-3 bg-white/60 rounded-lg text-sm text-slate-700">
                        <p className="font-bold mb-1 flex items-center gap-1 flex-row-reverse"><HelpCircle className="w-4 h-4"/> الشرح</p>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={() => {
            setShowResults(false);
            setCurrentQuestionIndex(0);
            setAnswers({});
          }}
          className="mt-8 bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
        >
          حاول مرة أخرى
        </button>
      </motion.div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="bg-white p-12 rounded-3xl border border-slate-200 shadow-sm text-center" dir="rtl">
        <HelpCircle className="w-16 h-16 text-slate-200 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-900">الاختبار فارغ</h3>
        <p className="text-slate-500 mt-2">لا يحتوي هذا الاختبار على أي أسئلة حتى الآن.</p>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden" dir="rtl">
      <div className="p-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-900">{quiz.quiz_title}</h3>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            السؤال {currentQuestionIndex + 1} من {questions.length}
          </p>
        </div>
        <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
          <div 
            className="h-full bg-indigo-600 transition-all duration-500"
            style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.question_id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            {currentQuestion.question_type !== 'fill_in_the_blank' && currentQuestion.question_type !== 'drag_text' && (
              <h4 className="text-xl font-bold text-slate-900">{currentQuestion.question_text}</h4>
            )}
            
            <div className="space-y-3">
              {(currentQuestion.question_type === 'fill_in_the_blank' || currentQuestion.question_type === 'drag_text') && (
                <div className="space-y-6">
                  <div className="text-xl font-bold text-slate-900 leading-10">
                    {currentQuestion.question_text.split(/\[blank\]/g).map((part, i, arr) => (
                      <React.Fragment key={i}>
                        {part}
                        {i < arr.length - 1 && (
                          <input
                            type="text"
                            placeholder="_____"
                            className="mx-2 p-1 px-3 min-w-[80px] max-w-[150px] border-b-2 border-slate-300 font-bold text-indigo-600 bg-indigo-50 focus:border-indigo-600 outline-none inline-block text-center rounded-t-sm"
                            value={
                              (() => {
                                try { return JSON.parse(answers[currentQuestion.question_id] || '[]')[i] || ''; }
                                catch { return ''; }
                              })()
                            }
                            onChange={(e) => handleArrayAnswer(currentQuestion.question_id, i, e.target.value)}
                            readOnly={currentQuestion.question_type === 'drag_text'}
                          />
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  {currentQuestion.question_type === 'drag_text' && (
                     <div className="mt-8 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                       <p className="text-sm font-bold text-slate-500 mb-3 uppercase tracking-wider">بنك الكلمات</p>
                       <div className="flex flex-wrap gap-2">
                         {currentQuestion.options.map((opt, oIdx) => (
                           <button
                             key={oIdx}
                             className="px-4 py-2 bg-white border-2 border-slate-200 rounded-xl shadow-sm font-bold text-indigo-700 hover:border-indigo-500 hover:shadow-md transition-all active:scale-95"
                             onClick={() => {
                                try {
                                  const ans = JSON.parse(answers[currentQuestion.question_id] || '[]');
                                  const totalBlanks = (currentQuestion.question_text.match(/\[blank\]/g) || []).length;
                                  let filled = false;
                                  for (let b = 0; b < totalBlanks; b++) {
                                    if (!ans[b]) {
                                      handleArrayAnswer(currentQuestion.question_id, b, opt);
                                      filled = true;
                                      break;
                                    }
                                  }
                                  if (!filled && totalBlanks > 0) {
                                    handleArrayAnswer(currentQuestion.question_id, totalBlanks - 1, opt);
                                  }
                                } catch {}
                             }}
                           >
                             {opt}
                           </button>
                         ))}
                       </div>
                       <button
                         onClick={() => setAnswers(prev => ({ ...prev, [currentQuestion.question_id]: '[]' }))}
                         className="mt-4 px-3 py-1.5 text-xs font-bold text-slate-500 bg-slate-200 hover:bg-slate-300 rounded uppercase tracking-wider transition-colors"
                       >
                         مسح الإجابات
                       </button>
                     </div>
                  )}
                </div>
              )}

              {currentQuestion.question_type === 'short_answer' && (
                <div className="space-y-4 pt-4">
                  <input
                    type="text"
                    placeholder="اكتب إجابتك هنا..."
                    className="w-full p-4 rounded-xl border-2 border-slate-200 outline-none focus:border-indigo-500 font-bold text-lg text-slate-900 transition-colors"
                    value={answers[currentQuestion.question_id] || ''}
                    onChange={(e) => handleAnswer(currentQuestion.question_id, e.target.value)}
                  />
                </div>
              )}

              {currentQuestion.question_type === 'long_answer' && (
                <div className="space-y-4 pt-4">
                  <textarea
                    placeholder="اكتب إجابتك التفصيلية هنا..."
                    className="w-full p-4 rounded-xl border-2 border-slate-200 outline-none focus:border-indigo-500 font-medium text-slate-900 min-h-[200px] resize-y transition-colors leading-relaxed"
                    value={answers[currentQuestion.question_id] || ''}
                    onChange={(e) => handleAnswer(currentQuestion.question_id, e.target.value)}
                  />
                </div>
              )}

              {(currentQuestion.question_type === 'multiple_choice' || currentQuestion.question_type === 'true_false') && currentQuestion.options.map((option, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAnswer(currentQuestion.question_id, option)}
                  className={cn(
                    "w-full p-4 rounded-2xl border-2 text-left transition-all font-medium flex items-center justify-between group",
                    answers[currentQuestion.question_id] === option
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-100 hover:border-slate-200 text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <span>{option}</span>
                  <div className={cn(
                    "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                    answers[currentQuestion.question_id] === option
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 group-hover:border-slate-300"
                  )}>
                    {answers[currentQuestion.question_id] === option && <CheckCircle className="w-4 h-4" />}
                  </div>
                </button>
              ))}

              {currentQuestion.question_type === 'matching' && (
                <div className="space-y-4">
                  {currentQuestion.options.map((opt, idx) => {
                    const [left = ''] = (opt || '').split('::');
                    // Compute currently selected
                    const userPairs = answers[currentQuestion.question_id] ? JSON.parse(answers[currentQuestion.question_id]) : {};
                    // Prepare scrambled targets once if not done
                    // Since it relies on order, we'll just extract all targets
                    const allTargets = currentQuestion.options.map(o => (o || '').split('::')[1]).filter(Boolean).sort();

                    return (
                      <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-slate-200 rounded-xl bg-slate-50">
                        <div className="flex-1 font-bold text-slate-800 text-left" dir="ltr">{left}</div>
                        <div className="shrink-0 font-bold text-slate-400 hidden sm:block">&larr;</div>
                        <select 
                          className="flex-1 p-2 rounded-lg border outline-none focus:border-indigo-500 bg-white text-right"
                          value={userPairs[left] || ''}
                          onChange={(e) => handleMatchingAnswer(currentQuestion.question_id, left, e.target.value)}
                        >
                          <option value="" disabled>اختر التوصيل...</option>
                          {allTargets.map(target => (
                            <option key={target} value={target}>{target}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="p-6 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-row-reverse">
        <button
          disabled={currentQuestionIndex === 0}
          onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
          className="text-slate-500 font-bold hover:text-slate-900 disabled:opacity-30 transition-colors"
        >
          السابق
        </button>
        
        {currentQuestionIndex === questions.length - 1 ? (
          <button
            disabled={!isQuestionAnswered(currentQuestion) || submitting}
            onClick={handleSubmit}
            className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 flex items-center gap-2"
          >
            {submitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : 'إنهاء الاختبار'}
          </button>
        ) : (
          <button
            disabled={!isQuestionAnswered(currentQuestion)}
            onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
            className="bg-slate-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-slate-800 transition-all flex items-center gap-2 disabled:opacity-50 flex-row-reverse"
          >
            السؤال التالي
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
        )}
      </div>
    </div>
  );
};
