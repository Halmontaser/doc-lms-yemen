import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../../../src/lib/supabase';
import { useAuth } from '../../../../src/context/AuthContext';
import { useLMSEvents } from '../../../../src/hooks/useLMSEvents';
import { CheckCircle, XCircle, ChevronRight, ChevronLeft, Flag, Bookmark, BookmarkCheck, Clock, RefreshCw, Trophy, AlertCircle, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../../src/lib/utils';

export type QuizMode = 'practice' | 'test';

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

interface OfficialQuizViewerProps {
  targetId: string;
  targetType: string;
  onComplete?: (score: number, passed: boolean) => void;
  onExit?: () => void;
  language?: 'ar' | 'en';
  isRTL?: boolean;
}

export const OfficialQuizViewer: React.FC<OfficialQuizViewerProps> = ({ 
  targetId, 
  targetType, 
  onComplete,
  onExit,
  language = 'ar',
  isRTL = true
}) => {
  const { user } = useAuth();
  const { trackQuizResult } = useLMSEvents();
  
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [mode, setMode] = useState<QuizMode | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [timeStarted, setTimeStarted] = useState<number>(Date.now());
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchQuiz();
  }, [targetId, targetType]);

  const fetchQuiz = async () => {
    setLoading(true);
    try {
      // 1. Fetch the official activity for this target (unit/lesson)
      const { data: activityData, error: activityError } = await supabase
        .from('activities')
        .select('*')
        .eq('parent_type', targetType)
        .eq('parent_id', targetId)
        .eq('data->>variant', 'official')
        .limit(1)
        .maybeSingle();

      if (activityError) {
        console.error('No official quiz activity found:', activityError);
        setError(`Activity Error: ${activityError.message}`);
        setLoading(false);
        return;
      }

      if (!activityData) {
        // No official activity found for this parent, gracefully show empty state
        setLoading(false);
        return;
      }

      const quizId = activityData.data?.quiz_id;
      if (!quizId) {
        setError('Activity found but no quiz_id in data');
        setLoading(false);
        return;
      }

      // 2. Fetch the quiz metadata
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .eq('quiz_id', quizId)
        .maybeSingle();

      if (quizError) {
        console.error('Error fetching quiz metadata:', quizError);
        setError(`Quiz Error: ${quizError.message}`);
        setLoading(false);
        return;
      }

      if (!quizData) {
        setLoading(false);
        return;
      }

      setQuiz(quizData as Quiz);

      // 3. Fetch questions
      const { data: questionsData, error: qError } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quizData.quiz_id)
        .order('order_index', { ascending: true });

      if (qError) {
        console.error('Error fetching questions:', qError);
        setError(`Questions Error: ${qError.message}`);
        setLoading(false);
        return;
      }
      setQuestions(questionsData || []);
    } catch (err) {
      console.error('Error fetching quiz:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = useCallback((questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  }, []);

  const handleBookmark = useCallback(() => {
    if (!questions[currentIndex]) return;
    const currentQId = questions[currentIndex].question_id;
    setBookmarks(prev => {
      const newBookmarks = new Set(prev);
      if (newBookmarks.has(currentQId)) {
        newBookmarks.delete(currentQId);
      } else {
        newBookmarks.add(currentQId);
      }
      return newBookmarks;
    });
  }, [currentIndex, questions]);

  const handleNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      handleSubmit();
    }
  }, [currentIndex, questions.length]);

  const handlePrevious = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  }, [currentIndex]);

  const handleSubmit = async () => {
    if (!user || !quiz) return;
    setSubmitting(true);

    let correctCount = 0;
    questions.forEach(q => {
      const userAnswer = answers[q.question_id];
      if (q.question_type === 'multiple_choice' || q.question_type === 'true_false') {
        if (userAnswer === q.correct_answer) correctCount++;
      } else if (q.question_type === 'open') {
        // Automatically assume they tried if it's an open question, or implement manual grading later
        if (userAnswer && userAnswer.trim() !== '') correctCount++;
      }
    });

    const finalScore = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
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
      
      if (trackQuizResult) {
        await trackQuizResult(quiz.quiz_id, finalScore, passed, targetId);
      }

      setScore(finalScore);
      setShowResults(true);
      if (onComplete) onComplete(finalScore, passed);
    } catch (err) {
      console.error('Error submitting quiz:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Mode Selection Screen
  if (!mode && !loading && quiz && questions.length > 0) {
    return (
      <div className="bg-slate-900/40 p-12 rounded-3xl border border-white/10 shadow-sm text-center backdrop-blur-md" dir={isRTL ? "rtl" : "ltr"}>
        <h3 className="text-2xl font-black text-white mb-2">{quiz.quiz_title}</h3>
        <p className="text-slate-400 mb-8">{language === 'ar' ? 'اختر نظام الاختبار لتبدأ' : 'Select a quiz mode to start'}</p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto">
          <button 
            onClick={() => { setMode('practice'); setTimeStarted(Date.now()); }}
            className="p-6 rounded-2xl border-2 border-white/10 bg-slate-900 hover:border-indigo-500 hover:bg-indigo-900/20 transition-all group flex flex-col items-center gap-3"
          >
            <div className="w-12 h-12 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">{language === 'ar' ? 'وضع التدريب' : 'Practice Mode'}</h4>
            <p className="text-sm text-slate-400 text-center">
              {language === 'ar' ? 'شاهد التفسيرات والإجابات الصحيحة فورا' : 'See explanations and correct answers immediately'}
            </p>
          </button>
          
          <button 
            onClick={() => { setMode('test'); setTimeStarted(Date.now()); }}
            className="p-6 rounded-2xl border-2 border-white/10 bg-slate-900 hover:border-rose-500 hover:bg-rose-900/20 transition-all group flex flex-col items-center gap-3"
          >
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">{language === 'ar' ? 'وضع الاختبار' : 'Test Mode'}</h4>
            <p className="text-sm text-slate-400 text-center">
              {language === 'ar' ? 'اختبر نفسك بدون أي تلميحات' : 'Test yourself without any hints'}
            </p>
          </button>
        </div>
      </div>
    );
  }

  if (loading) return <div className="p-8 text-center"><RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-400" /></div>;
  
  if (error) {
    return (
      <div className="bg-slate-900/40 p-12 rounded-3xl border border-red-500/30 shadow-sm text-center backdrop-blur-md" dir={isRTL ? "rtl" : "ltr"}>
        <h3 className="text-xl font-bold text-red-400 mb-4">Error Loading Quiz</h3>
        <p className="text-white bg-black/50 p-4 rounded text-left font-mono text-sm">{error}</p>
        <button onClick={onExit} className="mt-6 px-6 py-2 bg-slate-800 text-white rounded-full">
          {language === 'ar' ? 'العودة' : 'Go Back'}
        </button>
      </div>
    );
  }

  if (!quiz || questions.length === 0) {
    return (
      <div className="bg-slate-900/40 p-12 rounded-3xl border border-white/10 shadow-sm text-center backdrop-blur-md" dir={isRTL ? "rtl" : "ltr"}>
        <HelpCircle className="w-16 h-16 text-slate-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-white">{language === 'ar' ? 'لا يوجد اختبار متاح' : 'No Quiz Available'}</h3>
        <p className="text-slate-400 mt-2 mb-6">{language === 'ar' ? 'هذا التقييم فارغ أو غير موجود.' : 'This assessment is empty or does not exist.'}</p>
        {onExit && (
          <button 
            onClick={onExit}
            className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all border border-white/10"
          >
            {language === 'ar' ? 'العودة للدرس' : 'Back to Lesson'}
          </button>
        )}
      </div>
    );
  }

  if (showResults) {
    const passed = score >= quiz.passing_score;
    const correctCount = questions.filter(q => {
       if (q.question_type === 'open') return answers[q.question_id]?.trim() !== '';
       return answers[q.question_id] === q.correct_answer;
    }).length;
    const totalCount = questions.length;

    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-8 rounded-3xl border-2 border-slate-100 shadow-xl text-center"
        dir={isRTL ? "rtl" : "ltr"}
      >
        <div className="text-6xl mb-4">
          {score >= 80 ? '🎉' : score >= 60 ? '👍' : '📝'}
        </div>
        
        <h2 className="text-2xl font-bold mb-6">
          {language === 'ar' ? 'اكتمل الاختبار!' : 'Quiz Completed!'}
        </h2>

        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="p-4 bg-emerald-50 rounded-lg">
            <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-emerald-600">{correctCount}</p>
            <p className="text-sm text-emerald-600">
              {language === 'ar' ? 'صحيح' : 'Correct'}
            </p>
          </div>
          
          <div className="p-4 bg-red-50 rounded-lg">
            <XCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-red-600">{totalCount - correctCount}</p>
            <p className="text-sm text-red-600">
              {language === 'ar' ? 'خطأ' : 'Wrong'}
            </p>
          </div>
          
          <div className="p-4 bg-blue-50 rounded-lg">
            <Bookmark className="w-8 h-8 text-blue-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-blue-600">{bookmarks.size}</p>
            <p className="text-sm text-blue-600">
              {language === 'ar' ? 'محفوظ' : 'Bookmarked'}
            </p>
          </div>
        </div>

        <div className="text-4xl font-bold mb-6">
          {score}%
        </div>

        <div className="flex gap-4 max-w-sm mx-auto">
           {onExit && (
             <button onClick={onExit} className="flex-1 bg-slate-100 text-slate-700 px-6 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all">
               {language === 'ar' ? 'خروج' : 'Exit'}
             </button>
           )}
           <button
             onClick={() => {
               setShowResults(false);
               setCurrentIndex(0);
               setAnswers({});
               setMode(null);
             }}
             className="flex-1 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg"
           >
             {language === 'ar' ? 'حاول مرة أخرى' : 'Try Again'}
           </button>
        </div>
      </motion.div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const progressPercent = ((currentIndex + 1) / questions.length) * 100;
  
  // Is the question answered? (For allowing to move forward)
  const hasAnsweredCurrent = !!answers[currentQuestion.question_id] && answers[currentQuestion.question_id].trim() !== '';

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="p-6 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
             <h3 className="font-bold text-slate-900">{quiz.quiz_title}</h3>
             <span className={cn("px-2 py-0.5 rounded text-xs font-bold uppercase", mode === 'practice' ? "bg-indigo-100 text-indigo-700" : "bg-rose-100 text-rose-700")}>
               {mode === 'practice' ? (language === 'ar' ? 'تدريب' : 'Practice') : (language === 'ar' ? 'اختبار' : 'Test')}
             </span>
          </div>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            {language === 'ar' ? `السؤال ${currentIndex + 1} من ${questions.length}` : `Question ${currentIndex + 1} of ${questions.length}`}
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {onExit && (
            <button onClick={onExit} className="text-sm font-bold text-slate-500 hover:text-slate-900 transition-colors">
              {language === 'ar' ? 'خروج' : 'Exit'}
            </button>
          )}
        </div>
      </div>

      <div className="p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.question_id}
            initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isRTL ? 20 : -20 }}
            className="space-y-6"
          >
            {/* Question Header & Bookmark */}
            <div className="flex justify-between items-start">
               <h4 className="text-xl font-bold text-slate-900 leading-relaxed max-w-3xl">
                 {currentQuestion.question_text}
               </h4>
               <button
                 onClick={handleBookmark}
                 className={cn("p-2 rounded-full transition-colors", bookmarks.has(currentQuestion.question_id) ? "text-yellow-500 bg-yellow-50" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100")}
               >
                 {bookmarks.has(currentQuestion.question_id) ? <BookmarkCheck className="w-6 h-6" /> : <Bookmark className="w-6 h-6" />}
               </button>
            </div>
            
            {/* Options */}
            <div className="space-y-3 pt-4">
              {(currentQuestion.question_type === 'multiple_choice' || currentQuestion.question_type === 'true_false') ? (
                currentQuestion.options.map((option, idx) => {
                  const isSelected = answers[currentQuestion.question_id] === option;
                  const isAnswered = hasAnsweredCurrent;
                  
                  // In practice mode, show correct/wrong colors immediately if answered
                  let btnStyle = "border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700";
                  let checkStyle = "border-slate-300";
                  
                  if (isSelected) {
                    btnStyle = "border-indigo-600 bg-indigo-50 text-indigo-700";
                    checkStyle = "border-indigo-600 bg-indigo-600 text-white";
                  }

                  if (mode === 'practice' && isAnswered) {
                    const isCorrectOption = option === currentQuestion.correct_answer;
                    
                    if (isCorrectOption) {
                       btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-800";
                       checkStyle = "border-emerald-500 bg-emerald-500 text-white";
                    } else if (isSelected && !isCorrectOption) {
                       btnStyle = "border-rose-500 bg-rose-50 text-rose-800";
                       checkStyle = "border-rose-500 bg-rose-500 text-white";
                    }
                  }
                  
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        // In practice mode, lock answer once selected? Up to preference. We'll allow change unless we strictly want to lock. 
                        handleAnswer(currentQuestion.question_id, option);
                      }}
                      className={cn(
                        "w-full p-4 rounded-2xl border-2 text-left transition-all font-medium flex items-center gap-4 group",
                        btnStyle,
                        isRTL && "text-right flex-row-reverse"
                      )}
                    >
                      <div className={cn(
                        "w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center transition-all font-bold text-sm",
                        checkStyle
                      )}>
                        {String.fromCharCode(isRTL ? (1575 + idx) : (65 + idx))}
                      </div>
                      <span className="flex-1">{option}</span>
                    </button>
                  );
                })
              ) : (
                <textarea
                  placeholder={language === 'ar' ? 'اكتب إجابتك هنا...' : 'Type your answer here...'}
                  className="w-full p-4 rounded-xl border-2 border-slate-200 outline-none focus:border-indigo-500 font-medium text-slate-900 min-h-[150px] resize-y transition-colors leading-relaxed"
                  value={answers[currentQuestion.question_id] || ''}
                  onChange={(e) => handleAnswer(currentQuestion.question_id, e.target.value)}
                />
              )}
            </div>

            {/* Explanation in Practice Mode */}
            {mode === 'practice' && hasAnsweredCurrent && currentQuestion.explanation && currentQuestion.explanation.trim() !== '' && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("p-4 rounded-xl mt-6 border", 
                  answers[currentQuestion.question_id] === currentQuestion.correct_answer 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                    : "bg-blue-50 border-blue-200 text-blue-800"
                )}
              >
                <p className="font-bold mb-1 flex items-center gap-2">
                   <HelpCircle className="w-5 h-5"/> 
                   {language === 'ar' ? 'التفسير:' : 'Explanation:'}
                </p>
                <p className="leading-relaxed">{currentQuestion.explanation}</p>
              </motion.div>
            )}
            
            {/* Show Correct Answer in Practice Mode if they got it wrong */}
            {mode === 'practice' && hasAnsweredCurrent && answers[currentQuestion.question_id] !== currentQuestion.correct_answer && currentQuestion.question_type !== 'open' && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-xl mt-2 bg-emerald-50 border border-emerald-200 text-emerald-800"
              >
                <p className="font-bold flex items-center gap-2">
                   <CheckCircle className="w-5 h-5"/> 
                   {language === 'ar' ? 'الإجابة الصحيحة هي: ' : 'The correct answer is: '}
                   <span className="font-normal">{currentQuestion.correct_answer}</span>
                </p>
              </motion.div>
            )}
            
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={cn(
        "p-6 bg-slate-50 border-t border-slate-200 flex items-center justify-between",
        isRTL && "flex-row-reverse"
      )}>
        <button
          disabled={currentIndex === 0}
          onClick={handlePrevious}
          className="text-slate-500 font-bold hover:text-slate-900 disabled:opacity-30 transition-colors flex items-center gap-1"
        >
          <ChevronLeft className={cn("w-5 h-5", isRTL && "rotate-180")} />
          {language === 'ar' ? 'السابق' : 'Previous'}
        </button>
        
        {currentIndex === questions.length - 1 ? (
          <button
            disabled={!hasAnsweredCurrent || submitting}
            onClick={handleSubmit}
            className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 flex items-center gap-2"
          >
            {submitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : (language === 'ar' ? 'إنهاء الاختبار' : 'Finish Quiz')}
            <Flag className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled={!hasAnsweredCurrent}
            onClick={handleNext}
            className="bg-slate-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-slate-800 transition-all flex items-center gap-2 disabled:opacity-50 flex-row-reverse"
          >
            {language === 'ar' ? 'التالي' : 'Next'}
            <ChevronRight className={cn("w-5 h-5", isRTL && "rotate-180")} />
          </button>
        )}
      </div>
    </div>
  );
};
