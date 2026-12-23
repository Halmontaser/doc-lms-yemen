import { useEffect, useState, useMemo } from 'react';
import { ShieldCheck, CheckCircle2, Sparkles, ArrowLeft, Trophy, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import type { CourseLessonContext } from './deeptutor-types';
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
  } | null;
}

interface DeepTutorMasteryPathProps {
  courseData?: CourseLessonContext;
  onXPEarned?: (amount: number) => void;
}

const XP_REWARDS = [25, 35, 50, 100];

interface ApiPlanStep {
  title?: string;
  subtitle?: string;
  content?: string;
  gate_question?: {
    text?: string;
    options?: string[];
    correct_index?: number;
    hint?: string;
    explanation?: string;
  } | null;
}

function mapPlanSteps(apiSteps: ApiPlanStep[], lessonPrefix: string): MasteryStep[] {
  return (Array.isArray(apiSteps) ? apiSteps : [])
    .filter((s) => s && s.title && s.content)
    .map((s, i) => {
      const g = s.gate_question;
      const options = Array.isArray(g?.options) ? g!.options.map((o) => String(o)).filter(Boolean) : [];
      const gate =
        g && g.text && options.length >= 2
          ? {
              text: String(g.text),
              options,
              correct: Math.max(0, Math.min(options.length - 1, Number(g.correct_index) || 0)),
            }
          : null;
      return {
        id: i,
        title: String(s.title),
        subtitle: String(s.subtitle || ''),
        xpReward: XP_REWARDS[Math.min(i, XP_REWARDS.length - 1)] || 25,
        content: String(s.content),
        skillCode: lessonPrefix + '_plan_' + (i + 1),
        gateQuestion: gate,
      };
    });
}

export function DeepTutorMasteryPath({ courseData, onXPEarned }: DeepTutorMasteryPathProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isPassed, setIsPassed] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [steps, setSteps] = useState<MasteryStep[]>([]);
  const [planIntro, setPlanIntro] = useState('');
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [liveMasteryPct, setLiveMasteryPct] = useState<number | null>(null);

  useEffect(() => {
    setCurrentStepIndex(0);
    setSelectedOption(null);
    setIsPassed(false);
    setCompletedSteps({});

    const courseSlug = courseData?.subject_code;
    if (!courseSlug) { setSteps([]); setPlanLoading(false); return; }
    let active = true;

    setPlanLoading(true);
    setPlanError(null);
    setSteps([]);
    setPlanIntro('');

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
      .generateMasteryPlan({
        courseSlug,
        topic: lessonTitle,
        context: {
          courseSlug,
          unitCode: courseData?.unit_code,
          lessonCode: courseData?.lesson_code,
          lessonName: lessonTitle,
          lessonId: (courseData as any)?.id,
        },
      })
      .then((res) => {
        if (!active) return;
        const apiSteps = (res.data as any)?.steps;
        if (res.ok && Array.isArray(apiSteps) && apiSteps.length > 0) {
          setPlanIntro(String((res.data as any)?.intro || ''));
          setSteps(mapPlanSteps(apiSteps, courseData?.lesson_code || 'lesson'));
        } else {
          setPlanError('تعذر توليد خطة الإتقان حالياً — حاول مرة أخرى.');
        }
      })
      .catch(() => { if (active) setPlanError('تعذر توليد خطة الإتقان حالياً — حاول مرة أخرى.'); })
      .finally(() => { if (active) setPlanLoading(false); });

    return () => {
      active = false;
    };
  }, [courseData?.subject_code, courseData?.unit_code, courseData?.lesson_code, lessonTitle, reloadKey]);

  const activeStep = steps[currentStepIndex] || steps[0];

  const handleAnswerSubmit = (optionIndex: number) => {
    if (!activeStep.gateQuestion) return;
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

  if (planLoading) {
    return (
      <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
        <div className="flex items-center gap-2 px-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">مسار الإتقان والتعلم الموجه (BKT)</h3>
            <p className="text-[11px] text-slate-400">درس <span className="text-emerald-300 font-semibold">{lessonTitle}</span></p>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 bg-slate-900/60 rounded-xl border border-slate-800 p-6">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          <p className="text-xs font-bold text-slate-200">جارٍ توليد خطة الإتقان بالذكاء الاصطناعي…</p>
        </div>
      </div>
    );
  }

  if (!steps.length) {
    return (
      <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
        <div className="flex items-center gap-2 px-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">مسار الإتقان والتعلم الموجه (BKT)</h3>
            <p className="text-[11px] text-slate-400">درس <span className="text-emerald-300 font-semibold">{lessonTitle}</span></p>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 bg-slate-900/60 rounded-xl border border-slate-800 p-6">
          <p className="text-xs font-bold text-slate-200">{planError || 'لم تتوفر خطة إتقان لهذا الدرس حالياً'}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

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
            {planIntro && (
              <p className="text-[11px] text-emerald-300/90 mt-0.5">{planIntro}</p>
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
          {activeStep.gateQuestion ? (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                سؤال التحقق للانتقال للمرحلة التالية:
              </h4>
              <p className="text-xs font-bold text-slate-100">{activeStep.gateQuestion.text}</p>

              <div className="grid grid-cols-1 gap-2">
                {activeStep.gateQuestion.options.map((opt, idx) => {
                  const gate = activeStep.gateQuestion!;
                  const isSelected = selectedOption === idx;
                  const isCorrect = idx === gate.correct;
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
          ) : (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
              لا يوجد سؤال تحقق جاهز لهذه المرحلة حالياً — لا تتوفر أسئلة حقيقية من بنك الأسئلة أو التوليد الذكي. أعد فتح الدرس لتوليدها.
            </div>
          )}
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
