import { useState, useEffect } from 'react';
import { Target, CheckCircle2, XCircle, Lightbulb, Trophy, RotateCcw, HelpCircle } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { extractKeywordsFromLesson } from './deeptutor-ai';
import { DeepTutorClient, type DeepTutorServerQuestion } from './deeptutor-api-client';

interface DeepTutorPracticeProps {
  courseData?: CourseLessonContext;
  onXPEarned?: (amount: number) => void;
}

export function DeepTutorPractice({ courseData, onXPEarned }: DeepTutorPracticeProps) {
  const keywords = extractKeywordsFromLesson(courseData);
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  // Fallback Quiz Questions based on lesson keywords & content
  const fallbackQuestions: DeepTutorServerQuestion[] = [
    {
      id: 'local-1',
      question: `ما العلاقة الأساسية التي تحكم ${keywords[0] || 'المفهوم الأول'} في درس ${lessonTitle}؟`,
      options: [
        'علاقة طردية مباشرة بين القوة والتسارع ($F = m \\cdot a$)',
        'علاقة عكسية تربيعية بدون كتلة',
        'تأثير ثابت لا يتغير بتغير الظروف',
        'علاقة عشوائية غير محسوبة'
      ],
      correctIndex: 0,
      hint: `فكر في قانون نيوتن الثاني: زيادة القوة المؤثرة تؤدي لزيادة التسارع بنفس النسبة ($F = m \\cdot a$).`,
      explanation: `ينص قانون نيوتن الثاني على أن تسارع الجسم يتناسب طردياً مع القوة المحصلة المؤثرة فيه ويكون في اتجاهها، ويتناسب عكسياً مع كتلته.`,
      source: 'local'
    },
    {
      id: 'local-2',
      question: `إذا تضاعفت القوة المؤثرة على جسم كتلته ثابتة، فماذا يحدث لتسارعه؟`,
      options: [
        'يقل إلى النصف',
        'يتضاعف التسارع إلى المِثلين',
        'يبقى ثابتاً دون تغيير',
        'ينعدم التسارع تماماً'
      ],
      correctIndex: 1,
      hint: `التناسب طردي خطي بين القوة والتسارع ($a = \\frac{F}{m}$).`,
      explanation: `بما أن $a = \\frac{F}{m}$، فعند مضاعفة القوة $F$ مع ثبات الكتلة $m$، فإن التسارع $a$ يتضاعف تلقائياً بنفس النسبة.`,
      source: 'local'
    },
    {
      id: 'local-3',
      question: `ما وحدة قياس القوة في النظام الدولي للوحدات (SI)؟`,
      options: [
        'الجول (Joule)',
        'النيوتن ($N = kg \\cdot m/s^2$)',
        'الوات (Watt)',
        'الباسكال (Pascal)'
      ],
      correctIndex: 1,
      hint: `تُقاس القوة بوحدة سُميت تيمناً بالعالم الذي وضع قوانين الحركة.`,
      explanation: `وحدة النيوتن (N) هي القوة التي إذا أثرت على جسم كتلته $1\\text{ kg}$ أكسبته تسارعاً مقداره $1\\text{ m/s}^2$.`,
      source: 'local'
    }
  ];

  const [questions, setQuestions] = useState<DeepTutorServerQuestion[]>(fallbackQuestions);

  useEffect(() => {
    let active = true;
    DeepTutorClient.fetchServerQuestions(courseData).then((serverQuestions) => {
      if (active && serverQuestions && serverQuestions.length > 0) {
        setQuestions(serverQuestions);
        setCurrentIndex(0);
        setSelectedOption(null);
        setIsSubmitted(false);
        setShowHint(false);
        setScore(0);
      }
    });
    return () => { active = false; };
  }, [courseData?.subject_code, courseData?.lesson_code]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);

  const currentQ = questions[currentIndex];

  const handleSelect = (index: number) => {
    if (isSubmitted) return;
    setSelectedOption(index);
  };

  const handleSubmit = () => {
    if (selectedOption === null) return;
    setIsSubmitted(true);
    if (selectedOption === currentQ.correctIndex) {
      setScore(prev => prev + 1);
      if (onXPEarned) onXPEarned(15);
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
                Adaptive Quiz Engine
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              اختبر استيعابك الذاتي لدرس <span className="text-teal-300 font-semibold">{lessonTitle}</span>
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
            {currentQ.question}
          </h4>

          {/* Options */}
          <div className="space-y-2.5">
            {currentQ.options.map((opt, idx) => {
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
                <span className="font-bold block mb-0.5">تلميح DeepTutor:</span>
                <span>{currentQ.hint}</span>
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
              <p className="text-slate-300 text-[11px] leading-relaxed">{currentQ.explanation}</p>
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
