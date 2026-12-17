import { useEffect, useState, useMemo } from 'react';
import { ShieldCheck, CheckCircle2, Sparkles, ArrowLeft, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import type { CourseLessonContext } from './deeptutor-types';
import { extractKeywordsFromLesson } from './deeptutor-ai';
import { aiClient } from '../../services/aiClient';

interface MasteryStep {
  id: number;
  title: string;
  subtitle: string;
  xpReward: number;
  content: string;
  skillCode: string;
  gateQuestion: {
    text: string;
    options: string[];
    correct: number;
  };
}

interface DeepTutorMasteryPathProps {
  courseData?: CourseLessonContext;
  onXPEarned?: (amount: number) => void;
}

function stripRawTags(raw: string): string {
  return String(raw || '').replace(/<[^>]+>/g, ' ').replace(/```[a-z]*/gi, '').replace(/\s+/g, ' ').trim();
}

function buildDynamicMasterySteps(
  courseData: CourseLessonContext | undefined,
  bankQuestions: any[]
): MasteryStep[] {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';
  const subjectTitle = courseData?.subject_name || 'المادة الدراسية';
  const keywords = extractKeywordsFromLesson(courseData);
  const pages = (courseData?.content_pages || [])
    .map((p) => stripRawTags(p.text || ''))
    .filter(Boolean);
  const combinedQs = [
    ...(Array.isArray(bankQuestions) ? bankQuestions : []),
    ...(Array.isArray(courseData?.questions) ? courseData!.questions : []),
  ];

  const pickGateQuestion = (idx: number, focusTerm: string) => {
    const q = combinedQs[idx];
    if (q && (q.question_text || q.question) && Array.isArray(q.options) && q.options.length >= 2) {
      const opts = q.options.map((o: any) => String(o));
      const ans = String(q.correct_answer || q.expected_answer || '');
      const found = typeof q.correct_index === 'number' ? q.correct_index : opts.findIndex((o: string) => o.trim() === ans.trim());
      return {
        text: String(q.question_text || q.question),
        options: opts,
        correct: found >= 0 ? found : 0,
      };
    }

    const correctOpt = idx === 0
      ? `استيعاب تعريف "${focusTerm}" وشروطه الأساسية داخل درس ${lessonTitle}`
      : idx === 1
      ? `تطبيق قواعد ${focusTerm} خطوة بخطوة مع التحقق من صحة الناتج`
      : `التمييز الدقيق بين مفاهيم ${keywords.slice(0, 2).join(' و ') || lessonTitle} عند حل مسائل ${subjectTitle}`;

    const options =
      idx === 1
        ? [
            'تطبيق أي قاعدة عشوائياً دون قراءة المعطيات',
            correctOpt,
            'الاكتفاء بحفظ المثال الأول فقط',
            'تجاهل شروط المسألة',
          ]
        : [
            correctOpt,
            'تجاهل أمثلة الكتاب المدرسي',
            'الاعتماد على التخمين بدلاً من البرهان',
            'ترك التمارين التطبيقية دون مراجعة',
          ];

    return {
      text: `في درس "${lessonTitle}": ما الأسلوب الصحيح لإتقان "${focusTerm}"؟`,
      options,
      correct: idx === 1 ? 1 : 0,
    };
  };

  const k1 = keywords[0] || lessonTitle;
  const k2 = keywords[1] || 'التحليل والاستنتاج';
  const k3 = keywords[2] || 'التطبيق المنهجي';
  const lessonPrefix = courseData?.lesson_code || 'lesson';

  return [
    {
      id: 0,
      title: `مرحلة 1: استيعاب ${k1}`,
      subtitle: `التعرف على المفاهيم الأولية في ${lessonTitle}.`,
      xpReward: 25,
      skillCode: `${lessonPrefix}_foundation`,
      content: pages[0] ? pages[0].slice(0, 320) : `الركيزة الأساسية في "${lessonTitle}" هي فهم مفهوم ${k1} وتعريفاته المنهجية ضمن ${subjectTitle}.`,
      gateQuestion: pickGateQuestion(0, k1),
    },
    {
      id: 1,
      title: `مرحلة 2: تحليل ${k2}`,
      subtitle: 'ربط العلاقات والقواعد الأساسية بأمثلة الدرس.',
      xpReward: 35,
      skillCode: `${lessonPrefix}_analysis`,
      content: pages[1] ? pages[1].slice(0, 320) : `في هذه المرحلة نربط بين ${k1} و${k2} ونتأكد من فهم العوامل المؤثرة في نتائج المسائل.`,
      gateQuestion: pickGateQuestion(1, k2),
    },
    {
      id: 2,
      title: `مرحلة 3: التطبيق على ${k3}`,
      subtitle: 'حل التمارين المنهجية وتجنب الأخطاء الشائعة.',
      xpReward: 50,
      skillCode: `${lessonPrefix}_application`,
      content: pages[2] ? pages[2].slice(0, 320) : `طبق ما تعلمته حول ${k3} في درس "${lessonTitle}" وتحقق من صحة كل خطوة قبل الانتقال لبوابة الإتقان.`,
      gateQuestion: pickGateQuestion(2, k3),
    },
    {
      id: 3,
      title: 'مرحلة 4: بوابة الإتقان النهائية',
      subtitle: `التحقق الشامل من التمكن في ${lessonTitle}.`,
      xpReward: 100,
      skillCode: `${lessonPrefix}_mastery`,
      content: pages[3] ? pages[3].slice(0, 320) : `ملخص التمكن النهائي لدرس "${lessonTitle}": الجمع بين الفهم المفاهيمي والدقة في التطبيق العملي.`,
      gateQuestion: pickGateQuestion(3, lessonTitle),
    },
  ];
}

export function DeepTutorMasteryPath({ courseData, onXPEarned }: DeepTutorMasteryPathProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isPassed, setIsPassed] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [nextObjectiveHint, setNextObjectiveHint] = useState<string | null>(null);
  const [bankQuestions, setBankQuestions] = useState<any[]>([]);
  const [liveMasteryPct, setLiveMasteryPct] = useState<number | null>(null);

  useEffect(() => {
    setCurrentStepIndex(0);
    setSelectedOption(null);
    setIsPassed(false);
    setCompletedSteps({});
    setNextObjectiveHint(null);

    const courseSlug = courseData?.subject_code;
    if (!courseSlug) return;
    let active = true;

    aiClient
      .getPracticeQuestions({
        courseSlug,
        unitCode: courseData?.unit_code,
        lessonCode: courseData?.lesson_code,
      })
      .then((res) => {
        if (active && res.ok && Array.isArray(res.data?.questions)) {
          setBankQuestions(res.data.questions);
        }
      })
      .catch(() => {});

    aiClient
      .getMasterySummary(courseSlug)
      .then((res) => {
        if (!active || !res.ok) return;
        if (typeof res.data?.averageMastery === 'number' && res.data.skills?.length > 0) {
          setLiveMasteryPct(res.data.averageMastery);
        }
      })
      .catch(() => {});

    aiClient
      .nextMastery(courseSlug, {
        courseSlug,
        unitCode: courseData?.unit_code,
        lessonCode: courseData?.lesson_code,
      })
      .then((res) => {
        if (!active || !res.ok) return;
        const promptText = (res.data as any)?.promptText;
        if (typeof promptText === 'string' && promptText.trim()) {
          setNextObjectiveHint(promptText.trim());
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [courseData?.subject_code, courseData?.unit_code, courseData?.lesson_code]);

  const steps = useMemo(
    () => buildDynamicMasterySteps(courseData, bankQuestions),
    [courseData, bankQuestions]
  );

  const activeStep = steps[currentStepIndex] || steps[0];

  const handleAnswerSubmit = (optionIndex: number) => {
    setSelectedOption(optionIndex);
    const isCorrect = optionIndex === activeStep.gateQuestion.correct;
    const courseSlug = courseData?.subject_code;
    if (courseSlug) {
      aiClient
        .gradeMastery({
          courseSlug,
          skillCode: activeStep.skillCode,
          isCorrect,
        })
        .then((res) => {
          const m = (res.data as any)?.mastery;
          if (res.ok && typeof m === 'number') {
            setLiveMasteryPct(Math.round(m * 100));
          }
        })
        .catch(() => {});
    }
    if (isCorrect) {
      setIsPassed(true);
      setCompletedSteps(prev => ({ ...prev, [activeStep.id]: true }));
      if (onXPEarned) onXPEarned(activeStep.xpReward);
    } else {
      setIsPassed(false);
    }
  };

  const handleNextStep = () => {
    setSelectedOption(null);
    setIsPassed(false);
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-y-auto border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              مسار الإتقان والتعلم الموجه (BKT)
              {liveMasteryPct !== null && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  إتقانك: {liveMasteryPct}%
                </span>
              )}
            </h3>
            {nextObjectiveHint && (
              <p className="text-[11px] text-emerald-300/90 mt-0.5 line-clamp-2">{nextObjectiveHint}</p>
            )}
            <p className="text-[11px] text-slate-400">
              تدرّج في مهارات درس <span className="text-emerald-300 font-semibold">{lessonTitle}</span> لإتقان كل مفهوم.
            </p>
          </div>
        </div>
      </div>

      {/* Steps Stepper Bar */}
      <div className="grid grid-cols-4 gap-2">
        {steps.map((step) => {
          const isDone = completedSteps[step.id];
          const isCurrent = currentStepIndex === step.id;
          return (
            <button
              key={step.id}
              onClick={() => {
                if (isDone || isCurrent || (step.id > 0 && completedSteps[step.id - 1])) {
                  setCurrentStepIndex(step.id);
                  setSelectedOption(null);
                  setIsPassed(false);
                }
              }}
              className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 ${
                isDone
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : isCurrent
                  ? 'bg-slate-800 border-cyan-500 text-white shadow-md'
                  : 'bg-slate-950/40 border-slate-800 text-slate-500 opacity-60'
              }`}
            >
              <div className="w-6 h-6 rounded-lg bg-slate-900 flex items-center justify-center text-xs font-bold shrink-0">
                {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : step.id + 1}
              </div>
              <div className="truncate hidden sm:block">
                <p className="text-[11px] font-bold truncate">مرحلة {step.id + 1}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Step Content Box */}
      <div className="flex-1 bg-slate-900/60 rounded-xl border border-slate-800/80 p-6 flex flex-col justify-between backdrop-blur-md space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-white">{activeStep.title}</h2>
              <p className="text-xs text-slate-400 mt-1">{activeStep.subtitle}</p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-amber-400">
              <Trophy className="w-3.5 h-3.5" />
              <span>+{activeStep.xpReward} XP</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
            {activeStep.content}
          </div>

          {/* Gate Question */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              سؤال التحقق للانتقال للمرحلة التالية:
            </h4>
            <p className="text-xs font-bold text-slate-100">{activeStep.gateQuestion.text}</p>

            <div className="grid grid-cols-1 gap-2">
              {activeStep.gateQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === activeStep.gateQuestion.correct;
                let style = 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-cyan-500/40';

                if (selectedOption !== null) {
                  if (isPassed && isCorrect) {
                    style = 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold';
                  } else if (isSelected && !isCorrect) {
                    style = 'bg-rose-500/20 border-rose-500 text-rose-200';
                  } else if (isPassed) {
                    style = 'bg-slate-950/30 border-slate-800/40 text-slate-500 opacity-60';
                  }
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleAnswerSubmit(idx)}
                    disabled={selectedOption !== null && isPassed}
                    className={`p-3 rounded-xl border text-right text-xs transition-all ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Next Button */}
        {isPassed && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="pt-2 flex justify-end"
          >
            <button
              onClick={handleNextStep}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2"
            >
              {currentStepIndex < steps.length - 1 ? 'الانتقال للمرحلة التالية' : 'تم إكمال مسار الإتقان 🏆'}
              <ArrowLeft className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
