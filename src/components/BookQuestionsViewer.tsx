import React, { useState, useEffect, useId, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  BookOpen,
  HelpCircle,
  RotateCcw,
  Award,
  Trophy,
  Sparkles,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  FileText,
  BookmarkCheck,
  Lock,
  Unlock,
  Gem
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useSubscription } from '../hooks/useSubscription';
import { useFeatureAccess } from '../features/core';

// Arabic letter enumeration for multiple-choice options (أ، ب، ج، د)
const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

interface BookQuestionsViewerProps {
  targetId: string;
  targetType: string;
}

export const BookQuestionsViewer: React.FC<BookQuestionsViewerProps> = ({ targetId, targetType }) => {
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchQuestions = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('activities')
          .select('*')
          .eq('parent_id', targetId)
          .eq('parent_type', targetType);

        if (!error && data && isMounted) {
          // Filter for book quiz activities or quiz variant
          const filtered = data.filter(
            a => a.data?.variant === 'book quiz' || a.activity_type === 'quiz' || a.content?.variant === 'book quiz'
          );
          setActivities(filtered);
        }
      } catch (err) {
        console.error('Error fetching book questions:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, [targetId, targetType]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-12 flex flex-col items-center justify-center gap-3 text-slate-800 dark:text-slate-200"
      >
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600 dark:text-indigo-400" />
        <span className="text-sm font-bold">جاري تحميل أسئلة الكتاب...</span>
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div
        className="p-8 sm:p-12 bg-white dark:bg-slate-900 rounded-3xl border-2 border-slate-200 dark:border-slate-800 text-center shadow-sm"
        dir="rtl"
        role="region"
        aria-label="تنبيه الأسئلة"
      >
        <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-700 dark:text-slate-300">
          <BookOpen className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">
          لا توجد أسئلة كتاب لهذا القسم
        </h3>
        <p className="text-slate-700 dark:text-slate-300 text-base font-medium max-w-md mx-auto">
          لم يتم إدراج أسئلة أو تدريبات كتابية خاصة بهذا الدرس حالياً. يمكنك متابعة المحتوى والشروحات الأخرى.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10" dir="rtl">
      {activities.map((activity, aIdx) => (
        <BookQuizActivity
          key={activity.id || aIdx}
          activity={activity}
          activityIndex={aIdx + 1}
          targetId={targetId}
        />
      ))}
    </div>
  );
};

interface BookQuizActivityProps {
  activity: any;
  activityIndex: number;
  targetId?: string;
}

const BookQuizActivity: React.FC<BookQuizActivityProps> = ({ activity, activityIndex, targetId }) => {
  const rawQuestions = activity.data?.questions || activity.content?.questions || [];
  const questions = Array.isArray(rawQuestions) ? rawQuestions : [];

  const { canAccessBookSolutions, gemsBalance, redeemFeature, awardPoints } = useSubscription();
  const bookSolutionsAccess = useFeatureAccess('book-solutions');
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [awardedGems, setAwardedGems] = useState<number | null>(null);
  const pointsAwardedRef = useRef(false);
  const [showModelAnswers, setShowModelAnswers] = useState(false);
  const [showUnlockPrompt, setShowUnlockPrompt] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const isExplicitlyLocked =
    bookSolutionsAccess.isLocked &&
    (bookSolutionsAccess.stateSource === 'override' || bookSolutionsAccess.stateSource === 'plan');
  const hasAccess =
    !bookSolutionsAccess.isHidden &&
    (bookSolutionsAccess.isEnabled ||
      (!isExplicitlyLocked && (targetId ? canAccessBookSolutions(targetId) : false)));
  const solutionCost = bookSolutionsAccess.unlockCost > 0 ? bookSolutionsAccess.unlockCost : 30;

  const activityInstanceId = useId();
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Helper to normalize questions
  const getQuestionProps = (q: any) => {
    const text = q.question || q.question_text || q.text || '';
    const type = q.type || (q.options && q.options.length > 0 ? 'multiple-choice' : 'open');
    const options = Array.isArray(q.options) ? q.options : [];
    const correctAnswer = q.correctAnswer !== undefined ? q.correctAnswer : q.correct_answer ?? q.correct_option;
    const modelAnswer = q.modelAnswer || q.sample_answer || q.sampleAnswer || q.explanation || (typeof correctAnswer === 'string' ? correctAnswer : null);
    return { text, type, options, correctAnswer, modelAnswer };
  };

  // Count answered questions
  const answeredCount = Object.keys(answers).filter(k => {
    const val = answers[Number(k)];
    return val !== undefined && val !== null && String(val).trim() !== '';
  }).length;

  const totalQuestions = questions.length;
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalQuestions === 0) return;

    let correctCount = 0;
    questions.forEach((q: any, i: number) => {
      const { type, options, correctAnswer } = getQuestionProps(q);
      const userAns = answers[i];

      if (type === 'open' || options.length === 0) {
        // Open question: count as attempted / subjective point
        if (userAns && String(userAns).trim().length > 0) {
          correctCount++;
        }
      } else {
        // MCQ: check both index match and value match
        const isIndexMatch = typeof correctAnswer === 'number' && userAns === correctAnswer;
        const isStringIndexMatch = String(userAns) === String(correctAnswer);
        const isTextMatch = typeof correctAnswer === 'string' && options[userAns] === correctAnswer;

        if (isIndexMatch || isStringIndexMatch || isTextMatch) {
          correctCount++;
        }
      }
    });

    const calculatedScore = Math.round((correctCount / totalQuestions) * 100);
    setScore(calculatedScore);
    setSubmitted(true);
    setShowModelAnswers(true);

    if (!pointsAwardedRef.current && calculatedScore > 0) {
      pointsAwardedRef.current = true;
      const ptsToAward = calculatedScore >= 80 ? 50 : (calculatedScore >= 60 ? 30 : 15);
      awardPoints(ptsToAward, 'quiz', `تدريبات الكتاب المقرر #${activityIndex}`, targetId)
        .then(res => {
          if (res.success) {
            setAwardedGems(ptsToAward);
          }
        })
        .catch(console.error);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setAnswers({});
    setScore(null);
    setShowModelAnswers(false);
    pointsAwardedRef.current = false;
    setAwardedGems(null);
  };

  // Keyboard navigation for MCQ options (WCAG 2.1 Operable)
  const handleKeyDown = (e: React.KeyboardEvent, qIdx: number, oIdx: number, totalOptions: number) => {
    let nextIdx = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      nextIdx = (oIdx + 1) % totalOptions;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      nextIdx = (oIdx - 1 + totalOptions) % totalOptions;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!submitted) {
        setAnswers(prev => ({ ...prev, [qIdx]: oIdx }));
      }
      return;
    }

    if (nextIdx >= 0) {
      const targetBtn = optionRefs.current[`${qIdx}-${nextIdx}`];
      if (targetBtn) {
        targetBtn.focus();
        if (!submitted) {
          setAnswers(prev => ({ ...prev, [qIdx]: nextIdx }));
        }
      }
    }
  };

  return (
    <article
      className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-slate-300 dark:border-slate-700/90 shadow-xl overflow-hidden transition-all duration-300 focus-within:border-indigo-500"
      aria-labelledby={`quiz-title-${activityInstanceId}`}
    >
      {/* Header Bar */}
      <header className="p-6 sm:p-8 bg-slate-100 dark:bg-slate-800/90 border-b-2 border-slate-200 dark:border-slate-700/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl bg-indigo-700 text-white flex items-center justify-center shrink-0 shadow-md ring-2 ring-indigo-500/30"
              aria-hidden="true"
            >
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-700">
                  تدريبات الكتاب المدرسي #{activityIndex}
                </span>
                {submitted && score !== null && (
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-xs font-black border",
                      score >= 70
                        ? "bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-100 dark:border-emerald-700"
                        : "bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700"
                    )}
                  >
                    الدرجة: {score}%
                  </span>
                )}
                {awardedGems && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-sm animate-pulse">
                    <span>+{awardedGems} نقطة إنجاز</span>
                    <span>💎</span>
                  </span>
                )}
              </div>
              <h2
                id={`quiz-title-${activityInstanceId}`}
                className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white mt-1 leading-tight tracking-tight"
              >
                {activity.title || 'أسئلة وتدريبات الكتاب المقرر'}
              </h2>
            </div>
          </div>

          {/* Quick Actions & Model Answer Toggle */}
          {!bookSolutionsAccess.isHidden && (
            <div className="flex items-center gap-2.5 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  if (!hasAccess && !showModelAnswers) {
                    setShowUnlockPrompt(true);
                    return;
                  }
                  setShowModelAnswers(prev => !prev);
                }}
                aria-pressed={showModelAnswers}
                className="px-4 py-2.5 rounded-xl text-sm font-bold border-2 transition-all flex items-center gap-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-400 focus-visible:ring-4 focus-visible:ring-indigo-600 focus-visible:outline-none min-h-[44px]"
              >
              {!hasAccess ? (
                <>
                  <Lock className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  <span>الحل النموذجي ({solutionCost} نقطة)</span>
                </>
              ) : showModelAnswers ? (
                <>
                  <EyeOff className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>إخفاء الإجابات النموذجية</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>عرض الإجابات النموذجية</span>
                </>
              )}
              </button>
            </div>
          )}
        </div>

        {/* Unlock Prompt Banner */}
        {showUnlockPrompt && !hasAccess && !bookSolutionsAccess.isHidden && (
          <div className="mt-4 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-right space-y-3">
            <div className="flex items-center gap-2.5 text-amber-400 font-black text-sm">
              <Lock className="w-4 h-4 text-amber-400" />
              <span>الإجابات النموذجية والشروحات ميزة مميزة</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              يمكنك كشف كافة الحلول النموذجية والشروحات المعتمدة لأسئلة هذا الدرس مقابل {solutionCost} نقطة إنجاز، أو الحصول عليها مجاناً لجميع المواد بالترقية للاشتراك المميز!
            </p>
            <div className="flex items-center justify-between pt-1">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <span>رصيدك:</span>
                <span className="text-cyan-400 font-black flex items-center gap-0.5">
                  <Gem className="w-3.5 h-3.5" />
                  {gemsBalance} نقطة
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowUnlockPrompt(false)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-bold transition-all"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isUnlocking || gemsBalance < solutionCost}
                  onClick={async () => {
                    if (!targetId) return;
                    setIsUnlocking(true);
                    setUnlockError(null);
                    const res = await redeemFeature('book_answers', targetId, solutionCost);
                    if (res.success) {
                      await bookSolutionsAccess.refresh();
                      setShowUnlockPrompt(false);
                      setShowModelAnswers(true);
                    } else {
                      setUnlockError(res.error || 'تعذر الخصم من النقاط');
                    }
                    setIsUnlocking(false);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {isUnlocking ? 'جارٍ الفتح...' : gemsBalance < solutionCost ? 'نقاطك غير كافية' : `كشف الحلول بـ ${solutionCost} نقطة`}
                </button>
              </div>
            </div>
            {unlockError && <p className="text-xs text-rose-400 font-bold">{unlockError}</p>}
          </div>
        )}

        {/* Progress Bar & Status */}
        <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
            <span>
              التقدم في الإجابة: <strong className="text-indigo-800 dark:text-indigo-300">{answeredCount}</strong> من <strong>{totalQuestions}</strong> أسئلة
            </span>
            <span aria-hidden="true">{progressPercent}%</span>
          </div>
          <div
            className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="نسبة الإجابة على الأسئلة"
          >
            <div
              className="h-full bg-indigo-700 dark:bg-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Submitted Score Banner (WCAG live region) */}
      {submitted && score !== null && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "p-6 sm:p-8 border-b-2 text-right transition-all",
            score >= 70
              ? "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700/90 text-emerald-950 dark:text-emerald-100"
              : "bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700/90 text-amber-950 dark:text-amber-100"
          )}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  "w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 shadow-lg",
                  score >= 70
                    ? "bg-emerald-700 text-white"
                    : "bg-amber-700 text-white"
                )}
                aria-hidden="true"
              >
                {score >= 70 ? <Trophy className="w-8 h-8" /> : <Award className="w-8 h-8" />}
              </div>
              <div>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {score >= 85
                    ? 'أداء متميز وتفوق رائع! 🌟'
                    : score >= 70
                    ? 'أحسنت! إتقان جيد جداً 👍'
                    : 'محاولة طيبة! راجع الإجابات النموذجية أدناه 📖'}
                </h3>
                <p className="text-base sm:text-lg font-bold mt-1 opacity-90">
                  درجتك النهائية: <span className="underline decoration-2">{score}%</span> (أجبت على أسئلة هذا القسم)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="px-6 py-3 rounded-2xl font-black text-sm sm:text-base border-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-md transition-all flex items-center gap-2 focus-visible:ring-4 focus-visible:ring-indigo-600 focus-visible:outline-none min-h-[48px]"
            >
              <RotateCcw className="w-5 h-5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
              <span>إعادة المحاولة من جديد</span>
            </button>
          </div>
        </div>
      )}

      {/* Questions Content */}
      <form onSubmit={handleSubmit} className="p-6 sm:p-10 space-y-10">
        {questions.map((q: any, qIdx: number) => {
          const { text, type, options, correctAnswer, modelAnswer } = getQuestionProps(q);
          const isMCQ = type === 'multiple-choice' || options.length > 0;
          const userAns = answers[qIdx];
          const questionHeadingId = `q-heading-${activityInstanceId}-${qIdx}`;

          return (
            <fieldset
              key={qIdx}
              className="p-6 sm:p-8 rounded-3xl border-2 border-slate-300 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-6 shadow-sm transition-all focus-within:border-indigo-500"
            >
              {/* Question Header & Title */}
              <legend className="float-right w-full mb-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="w-8 h-8 rounded-xl bg-indigo-700 dark:bg-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm"
                      aria-hidden="true"
                    >
                      {qIdx + 1}
                    </span>
                    <h3
                      id={questionHeadingId}
                      className="text-lg sm:text-xl font-black text-slate-950 dark:text-white leading-relaxed"
                    >
                      {text}
                    </h3>
                  </div>

                  <span className="shrink-0 px-3 py-1 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600">
                    {isMCQ ? 'اختيار من متعدد' : 'سؤال كتابي / مقالي'}
                  </span>
                </div>
              </legend>

              {/* Multiple Choice Options */}
              {isMCQ ? (
                <div
                  role="radiogroup"
                  aria-labelledby={questionHeadingId}
                  className="grid grid-cols-1 gap-3.5 pt-2"
                >
                  {options.map((opt: string, oIdx: number) => {
                    const isSelected = userAns === oIdx;
                    const letter = ARABIC_LETTERS[oIdx] || String(oIdx + 1);

                    // Determine correctness
                    const isOptionCorrect =
                      correctAnswer === oIdx ||
                      String(correctAnswer) === String(oIdx) ||
                      (typeof correctAnswer === 'string' && correctAnswer.trim() === opt.trim());

                    // Style computation with WCAG AA/AAA high contrast
                    let containerClass =
                      "bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-indigo-50/60 dark:hover:bg-slate-800/80 hover:border-indigo-400";
                    let badgeClass =
                      "bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600";
                    let statusPill: React.ReactNode = null;

                    if (submitted) {
                      if (isOptionCorrect) {
                        containerClass =
                          "bg-emerald-100/90 dark:bg-emerald-950 border-2 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-50 font-black shadow-md";
                        badgeClass = "bg-emerald-700 text-white border-emerald-800";
                        statusPill = (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-black shadow-sm">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>الإجابة الصحيحة</span>
                          </span>
                        );
                      } else if (isSelected && !isOptionCorrect) {
                        containerClass =
                          "bg-rose-100/90 dark:bg-rose-950 border-2 border-rose-600 dark:border-rose-500 text-rose-950 dark:text-rose-50 font-black shadow-md";
                        badgeClass = "bg-rose-700 text-white border-rose-800";
                        statusPill = (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-700 text-white text-xs font-black shadow-sm">
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            <span>إجابتك غير صحيحة</span>
                          </span>
                        );
                      }
                    } else if (isSelected) {
                      containerClass =
                        "bg-indigo-50 dark:bg-indigo-950/80 border-2 border-indigo-700 dark:border-indigo-500 text-indigo-950 dark:text-indigo-100 font-black shadow-sm ring-2 ring-indigo-600/30";
                      badgeClass = "bg-indigo-700 text-white border-indigo-800";
                    }

                    return (
                      <button
                        key={oIdx}
                        ref={el => { optionRefs.current[`${qIdx}-${oIdx}`] = el; }}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-disabled={submitted}
                        tabIndex={isSelected || (!isSelected && oIdx === 0) ? 0 : -1}
                        disabled={submitted}
                        onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                        onKeyDown={e => handleKeyDown(e, qIdx, oIdx, options.length)}
                        className={cn(
                          "w-full min-h-[52px] p-4 sm:p-4.5 rounded-2xl transition-all duration-150 flex items-center justify-between gap-4 text-right cursor-pointer focus-visible:ring-4 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 focus-visible:outline-none disabled:cursor-default",
                          containerClass
                        )}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={cn(
                              "w-8 h-8 rounded-xl flex items-center justify-center text-sm font-black shrink-0 transition-colors",
                              badgeClass
                            )}
                            aria-hidden="true"
                          >
                            {letter}
                          </span>
                          <span className="text-base sm:text-lg font-bold leading-normal">
                            {opt}
                          </span>
                        </div>

                        {statusPill}
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Open-Ended Question Input */
                <div className="space-y-3 pt-2">
                  <label
                    htmlFor={`open-input-${activityInstanceId}-${qIdx}`}
                    className="block text-sm font-bold text-slate-800 dark:text-slate-200"
                  >
                    أدخل إجابتك النموذجية وشرحك للسؤال:
                  </label>
                  <textarea
                    id={`open-input-${activityInstanceId}-${qIdx}`}
                    rows={4}
                    disabled={submitted}
                    value={userAns || ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [qIdx]: e.target.value }))}
                    placeholder="اكتب إجابتك هنا بوضوح وتفصيل..."
                    className="w-full text-right p-4 sm:p-5 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium text-base sm:text-lg outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/25 transition-colors disabled:bg-slate-100 dark:disabled:bg-slate-800/80 disabled:cursor-not-allowed leading-relaxed placeholder:text-slate-500 dark:placeholder:text-slate-400"
                    dir="rtl"
                  />
                </div>
              )}

              {/* Model Answer Box (Revealed when submitted or when user toggles) */}
              {(submitted || showModelAnswers) && (modelAnswer || correctAnswer !== undefined) && (
                hasAccess ? (
                  <div
                    role="region"
                    aria-label={`الإجابة النموذجية للسؤال ${qIdx + 1}`}
                    className="mt-4 p-5 sm:p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 border-2 border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-100 space-y-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-300 font-black text-sm sm:text-base">
                      <BookmarkCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>الإجابة النموذجية المعتمدة:</span>
                    </div>
                    <div className="pr-7 text-base sm:text-lg font-bold text-emerald-950 dark:text-emerald-50 leading-relaxed">
                      {modelAnswer ? (
                        <p>{modelAnswer}</p>
                      ) : isMCQ && typeof correctAnswer === 'number' && options[correctAnswer] ? (
                        <p>
                          الخيار ({ARABIC_LETTERS[correctAnswer] || correctAnswer + 1}): {options[correctAnswer]}
                        </p>
                      ) : (
                        <p>{String(correctAnswer)}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold">
                      <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>الحل النموذجي والشرح مغلق لهذا السؤال.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowUnlockPrompt(true)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 font-black transition-all shrink-0"
                    >
                      كشف الحل ({solutionCost} نقطة)
                    </button>
                  </div>
                )
              )}
            </fieldset>
          );
        })}

        {/* Footer Actions */}
        <footer className="pt-6 border-t-2 border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
          {!submitted ? (
            <button
              type="submit"
              className="w-full sm:w-auto px-10 py-4.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-black text-lg shadow-lg hover:shadow-xl transition-all focus-visible:ring-4 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 focus-visible:outline-none min-h-[52px] flex items-center justify-center gap-3 cursor-pointer"
            >
              <Check className="w-6 h-6 text-white" aria-hidden="true" />
              <span>تقديم الإجابات وتصحيح التقييم ({answeredCount} من {totalQuestions})</span>
            </button>
          ) : (
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-slate-900 dark:text-white font-black text-lg sm:text-xl">
                النتيجة المحققة: <span className="text-indigo-700 dark:text-indigo-400">{score}%</span>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white font-black text-base transition-all focus-visible:ring-4 focus-visible:ring-indigo-600 focus-visible:outline-none min-h-[48px] flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
                <span>إعادة الاختبار والتدريب</span>
              </button>
            </div>
          )}
        </footer>
      </form>
    </article>
  );
};
