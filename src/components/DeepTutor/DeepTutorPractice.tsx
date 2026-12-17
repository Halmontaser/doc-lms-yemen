import { useState, useEffect, useMemo } from 'react';
import { Target, CheckCircle2, XCircle, Lightbulb, Trophy, RotateCcw, HelpCircle } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { extractKeywordsFromLesson } from './deeptutor-ai';
import { DeepTutorClient, type DeepTutorServerQuestion } from './deeptutor-api-client';
import { aiClient } from '../../services/aiClient';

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

function buildLessonScopedPracticeQuestions(courseData?: CourseLessonContext): DeepTutorServerQuestion[] {
  const lessonQs = (courseData?.questions || [])
    .map((q, idx) => mapRawQuestion(q, idx, 'local'))
    .filter((q): q is DeepTutorServerQuestion => Boolean(q));
  if (lessonQs.length > 0) return lessonQs;

  const keywords = extractKeywordsFromLesson(courseData);
  const lessonTitle = courseData?.lesson_name || 'الدرس الحالي';
  const subjectTitle = courseData?.subject_name || 'المادة الدراسية';
  const k1 = keywords[0] || lessonTitle;
  const k2 = keywords[1] || subjectTitle;

  return [
    {
      id: 'scoped-1',
      question: `ما الهدف المعرفي الرئيسي المرتبط بمفهوم "${k1}" في درس "${lessonTitle}"؟`,
      options: [
        `فهم العلاقة والشروط المنهجية التي يقوم عليها ${k1} وتطبيقها في التمارين`,
        'تجاهل تعريف الدرس والاعتماد على التخمين',
        'حفظ العناوين فقط دون تطبيق الأمثلة',
        'الخلط بين المفاهيم دون التمييز بين المعطيات والنتائج',
      ],
      correctIndex: 0,
      hint: `ارجع إلى بداية درس "${lessonTitle}" وتأمل التعريف الأساسي لمفهوم ${k1}.`,
      explanation: `إتقان "${lessonTitle}" يبدأ بفهم تعريف ${k1} وشروط تطبيقه الصحيحة في مسائل ${subjectTitle}.`,
      source: 'local',
    },
    {
      id: 'scoped-2',
      question: `كيف تربط بين "${k1}" و"${k2}" عند حل أسئلة درس "${lessonTitle}"؟`,
      options: [
        'لا توجد أي علاقة منهجية بينهما',
        `تحليل المعطيات أولاً ثم التحقق من صحة تطبيق ${k1} وعلاقته بـ ${k2}`,
        'الاكتفاء بنتيجة واحدة لكل المسائل دون برهان',
        'إهمال خطوات التحقق والتبسيط',
      ],
      correctIndex: 1,
      hint: `تأكد من تتبع خطوات الأمثلة المحلولة داخل درس "${lessonTitle}".`,
      explanation: `الربط المنهجي بين ${k1} و${k2} يساعدك على تفادي الأخطاء الشائعة في اختبار ${subjectTitle}.`,
      source: 'local',
    },
  ];
}

export function DeepTutorPractice({ courseData, onXPEarned }: DeepTutorPracticeProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';
  const initialScoped = useMemo(() => buildLessonScopedPracticeQuestions(courseData), [courseData?.lesson_code, courseData?.lesson_name]);
  const [questions, setQuestions] = useState<DeepTutorServerQuestion[]>(initialScoped);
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

    resetQuizWith(initialScoped);

    let active = true;
    const courseSlug = courseData?.subject_code;
    if (courseSlug) {
      aiClient
        .getPracticeQuestions({
          courseSlug,
          unitCode: courseData?.unit_code,
          lessonCode: courseData?.lesson_code,
        })
        .then((res) => {
          if (!active || !res.ok || !Array.isArray(res.data?.questions) || res.data.questions.length === 0) return;
          const mapped = res.data.questions
            .map((q, idx) => mapRawQuestion(q, idx, 'deeptutor-bank'))
            .filter((q): q is DeepTutorServerQuestion => Boolean(q));
          if (mapped.length > 0) {
            resetQuizWith(mapped);
          }
        })
        .catch(() => {});
    }

    if ((import.meta as any)?.env?.VITE_DEEPTUTOR_LOCAL_DEV === 'true') {
      DeepTutorClient.fetchServerQuestions(courseData).then((serverQuestions) => {
        if (active && serverQuestions && serverQuestions.length > 0) {
          resetQuizWith(serverQuestions);
        }
      });
    }
    return () => { active = false; };
  }, [courseData?.subject_code, courseData?.unit_code, courseData?.lesson_code, initialScoped]);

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
