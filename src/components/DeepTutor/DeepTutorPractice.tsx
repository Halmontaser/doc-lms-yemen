import { useState, useEffect } from 'react';
import { Target, CheckCircle2, XCircle, Lightbulb, Trophy, RotateCcw, HelpCircle, Loader2 } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { DeepTutorClient, type DeepTutorServerQuestion } from './deeptutor-api-client';
import { aiClient } from '../../services/aiClient';
import { loadLessonPracticeQuestions } from './deeptutor-question-loader';

interface DeepTutorPracticeProps {
  courseData?: CourseLessonContext;
  onXPEarned?: (amount: number) => void;
}

function mapRawQuestion(q: any, idx: number, source: 'deeptutor-bank' | 'local'): DeepTutorServerQuestion | null {
  const qText = String(q?.question_text || q?.question || '').trim();
  if (!qText) return null;
  const opts: string[] = Array.isArray(q?.options) && q.options.length > 1
    ? q.options.map((o: any) => String(o))
    : [String(q?.correct_answer || q?.expected_answer || 'إجابة صحيحة'), 'خيار غير دقيق', 'لا شيء مما سبق'];
  const answerStr = String(q?.correct_answer || q?.expected_answer || '');
  let correctIndex = typeof q?.correct_index === 'number' ? q.correct_index : opts.findIndex((o) => o.trim() === answerStr.trim());
  if (correctIndex < 0) correctIndex = 0;
  return {
    id: String(q?.id || `q-${idx}`),
    question: qText,
    options: opts,
    correctIndex,
    hint: String(q?.hint || 'راجع الفقرة الأساسية في كتاب الدرس للتحقق من الإجابة.'),
    explanation: String(q?.explanation || `الإجابة المعتمدة: ${opts[correctIndex]}`),
    source,
  };
}

export function DeepTutorPractice({ courseData, onXPEarned }: DeepTutorPracticeProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';
  const [questions, setQuestions] = useState<DeepTutorServerQuestion[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [masteryPct, setMasteryPct] = useState<number | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const resetQuizWith = (nextQuestions: DeepTutorServerQuestion[]) => {
      setQuestions(nextQuestions);
      setCurrentIndex(0);
      setSelectedOption(null);
      setIsSubmitted(false);
      setShowHint(false);
      setScore(0);
      setMasteryPct(null);
    };

    let active = true;
    setIsLoadingQuestions(true);
    setQuestions([]);
    setCurrentIndex(0);

    loadLessonPracticeQuestions(courseData)
      .then((qs) => {
        if (!active || !Array.isArray(qs) || qs.length === 0) return;
        const mapped = qs
          .map((q, idx) => mapRawQuestion(q, idx, (q as any).__generated ? 'local' : 'deeptutor-bank'))
          .filter((q): q is DeepTutorServerQuestion => Boolean(q));
        if (mapped.length > 0) {
          resetQuizWith(mapped);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingQuestions(false);
      });

    if ((import.meta as any)?.env?.VITE_DEEPTUTOR_LOCAL_DEV === 'true') {
      DeepTutorClient.fetchServerQuestions(courseData).then((serverQuestions) => {
        if (active && serverQuestions && serverQuestions.length > 0) {
          resetQuizWith(serverQuestions);
        }
      });
    }
    return () => { active = false; };
  }, [courseData?.subject_code, courseData?.unit_code, courseData?.lesson_code, reloadKey]);

  const currentQ = questions[currentIndex] || questions[0];

  const handleSelect = (index: number) => {
    if (isSubmitted) return;
    setSelectedOption(index);
  };

  const handleSubmit = () => {
    if (selectedOption === null || !currentQ) return;
    const isCorrect = selectedOption === currentQ.correctIndex;
    setIsSubmitted(true);
    if (isCorrect) {
      setScore(prev => prev + 1);
      if (onXPEarned) onXPEarned(15);
    }

    const courseSlug = courseData?.subject_code;
    if (courseSlug) {
      aiClient
        .gradeMastery({
          courseSlug,
          skillCode: `${courseData?.lesson_code || 'lesson'}_practice_${currentQ.id}`,
          isCorrect,
        })
        .then((res) => {
          const m = (res.data as any)?.mastery;
          if (res.ok && typeof m === 'number') {
            setMasteryPct(Math.round(m * 100));
          }
        })
        .catch(() => {});
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsSubmitted(false);
      setShowHint(false);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsSubmitted(false);
    setShowHint(false);
    setScore(0);
  };

  if (questions.length === 0) {
    return (
      <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
        <div className="flex items-center gap-2 px-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">التدريب والأسئلة التكيّفية</h3>
            <p className="text-[11px] text-slate-400">درس <span className="text-teal-300 font-semibold">{lessonTitle}</span></p>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 p-5 rounded-xl border border-slate-800 bg-slate-900/60">
          {isLoadingQuestions ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
              <p className="text-xs font-bold text-slate-200">جارٍ توليد أسئلة الدرس بالذكاء الاصطناعي…</p>
            </>
          ) : (
            <>
              <p className="text-xs font-bold text-slate-200">لا توجد أسئلة جاهزة لهذا الدرس حالياً</p>
              <p className="text-[11px] text-slate-400">لم يتوفر سؤال من بنك الأسئلة ولا من التوليد الذكي — أعد المحاولة.</p>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
              >
                إعادة المحاولة
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              التدريب والأسئلة التكيّفية
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
                {currentQ?.source === 'deeptutor-bank' ? 'بنك المنهج المعتمد' : 'أسئلة الدرس'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              اختبر استيعابك الذاتي لدرس <span className="text-teal-300 font-semibold">{lessonTitle}</span>
              {masteryPct !== null && (
                <span className="mr-2 text-emerald-300 font-bold">• مستوى الإتقان الحالي: {masteryPct}%</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-teal-400">
            السؤال {currentIndex + 1} من {questions.length}
          </div>
        </div>
      </div>

      {/* Main Practice Body */}
      <div className="flex-1 bg-slate-900/60 rounded-xl border border-slate-800 p-5 flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <h4 className="text-sm font-extrabold text-white leading-relaxed">
            {currentQ?.question}
          </h4>

          {/* Options */}
          <div className="space-y-2.5">
            {(currentQ?.options || []).map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === currentQ.correctIndex;

              let btnClasses = "w-full p-3 rounded-xl text-xs font-semibold text-right transition-all border flex items-center justify-between ";
              if (isSubmitted) {
                if (isCorrect) {
                  btnClasses += "bg-emerald-500/20 border-emerald-500/60 text-emerald-300";
                } else if (isSelected) {
                  btnClasses += "bg-rose-500/20 border-rose-500/60 text-rose-300";
                } else {
                  btnClasses += "bg-slate-950/40 border-slate-800 text-slate-500 opacity-60";
                }
              } else {
                if (isSelected) {
                  btnClasses += "bg-teal-500/20 border-teal-500 text-teal-200 shadow-md";
                } else {
                  btnClasses += "bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white";
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  className={btnClasses}
                >
                  <span>{opt}</span>
                  {isSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  {isSubmitted && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Hint Drawer */}
          {showHint && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs flex items-start gap-2 animate-fadeIn">
              <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <span className="font-bold block mb-0.5">تلميح المعلم الذكي:</span>
                <span>{currentQ?.hint}</span>
              </div>
            </div>
          )}

          {/* Explanation Modal on Submit */}
          {isSubmitted && (
            <div className="p-3.5 bg-slate-950/90 border border-slate-800 rounded-xl text-xs space-y-1">
              <span className="font-bold text-teal-300 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                الشرح والتحليل العلمي:
              </span>
              <p className="text-slate-300 text-[11px] leading-relaxed">{currentQ?.explanation}</p>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
          <button
            onClick={() => setShowHint(!showHint)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-amber-300 text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{showHint ? 'إخفاء التلميح' : 'تلميح ذكي'}</span>
          </button>

          {!isSubmitted ? (
            <button
              onClick={handleSubmit}
              disabled={selectedOption === null}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-md"
            >
              تأكيد الإجابة
            </button>
          ) : currentIndex < questions.length - 1 ? (
            <button
              onClick={handleNext}
              className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-md"
            >
              السؤال التالي ➔
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Trophy className="w-4 h-4" />
                النتيجة: {score} / {questions.length}
              </span>
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة التحدي
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
