import { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2, Sparkles, ArrowLeft, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import type { CourseLessonContext } from './deeptutor-types';
import { aiClient } from '../../services/aiClient';

interface MasteryStep {
  id: number;
  title: string;
  subtitle: string;
  status: 'completed' | 'current' | 'locked';
  xpReward: number;
  content: string;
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

export function DeepTutorMasteryPath({ courseData, onXPEarned }: DeepTutorMasteryPathProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isPassed, setIsPassed] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [nextObjectiveHint, setNextObjectiveHint] = useState<string | null>(null);

  useEffect(() => {
    const courseSlug = courseData?.subject_code;
    if (!courseSlug) return;
    let active = true;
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

  const steps: MasteryStep[] = [
    {
      id: 0,
      title: 'مرحلة 1: بناء الأساس واستكشاف المفاهيم',
      subtitle: 'استيعاب الركائز الأولية والتعاريف المحورية للدرس.',
      status: completedSteps[0] ? 'completed' : currentStepIndex === 0 ? 'current' : 'locked',
      xpReward: 25,
      content: `في هذا المستوى الأول لدرس **${lessonTitle}**، نتعرف على المفاهيم والركائز الأساسية. تذكر دائماً أن فهم التعريفات هو المدخل الصحيح لحل أعقد المسائل.`,
      gateQuestion: {
        text: `ما هي الخطوة الأولى الجوهرية للبدء في استيعاب ${lessonTitle}؟`,
        options: [
          'فهم المعطيات وتوصيف المشكلة بدقة',
          'التخمين العشوائي للنتائج',
          'الحفظ الظاهري دون تحليل',
          'تجاهل الشروط والافتراضات'
        ],
        correct: 0
      }
    },
    {
      id: 1,
      title: 'مرحلة 2: التحليل والتأمل السقراطي',
      subtitle: 'ربط المتغيرات والقوانين وتفكيك المسائل إلى خطوات منطقية.',
      status: completedSteps[1] ? 'completed' : currentStepIndex === 1 ? 'current' : completedSteps[0] ? 'locked' : 'locked',
      xpReward: 35,
      content: `تعتمد هذه المرحلة على منهجية **التفكير السقراطي**. قم بتحليل العلاقات بين المفاهيم في **${lessonTitle}** واسأل نفسك: كيف تؤثر كل خطوة على الأخرى؟`,
      gateQuestion: {
        text: `كيف يساعد التفكير السقراطي في حل المشكلات التفاعلية؟`,
        options: [
          'يطرح أسئلة توجيهية تكتشف من خلالها الحل بنفسك',
          'يعطي الإجابة الجاهزة فوراً دون تفكير',
          'يقلل من قيمة خطوات التحليل',
          'يعتمد على الحفظ السريع'
        ],
        correct: 0
      }
    },
    {
      id: 2,
      title: 'مرحلة 3: التطبيق العملي والحل التكيفي',
      subtitle: 'تطبيق النظريات والقوانين في حل التمارين التفاعلية.',
      status: completedSteps[2] ? 'completed' : currentStepIndex === 2 ? 'current' : 'locked',
      xpReward: 50,
      content: `الآن حان وقت التطبيق المباشر! في هذه المرحلة نطبق القوانين والحلول التي تعلمناها في **${lessonTitle}** على مسائل واقعية.`,
      gateQuestion: {
        text: `عند مواجهة مسألة تطبيقية صعبة في ${lessonTitle}، ما الأسلوب الأنسب؟`,
        options: [
          'تفكيك المسألة إلى أجزاء أصغر وحلها تدريجياً',
          'الاستسلام فوراً وتجنب الحل',
          'تطبيق أي قانون بشكل عشوائي',
          'ترك البيانات دون معالجة'
        ],
        correct: 0
      }
    },
    {
      id: 3,
      title: 'مرحلة 4: شارة الإتقان والتفوق (Mastery Gate)',
      subtitle: 'اختبار الإتقان النهائي والحصول على وسام التميز.',
      status: completedSteps[3] ? 'completed' : currentStepIndex === 3 ? 'current' : 'locked',
      xpReward: 100,
      content: `تهانينا على الوصول إلى بواب الإتقان الأخيرة لدرس **${lessonTitle}**! اجتياز هذا الاختبار يثبت تمكنك الكامل واستعدادك للاختبارات النهائية.`,
      gateQuestion: {
        text: `ما هي الخلاصة التراكمية لإتقان درس ${lessonTitle}؟`,
        options: [
          'القدرة على الشرح والتحليل والتطبيق بحرفية متكاملة',
          'مجرد قراءة الدرس مرة واحدة',
          'الاعتماد على الحظ في الإجابات',
          'عدم القدرة على الربط بين الأفكار'
        ],
        correct: 0
      }
    }
  ];

  const activeStep = steps[currentStepIndex];

  const handleAnswerSubmit = (optionIndex: number) => {
    setSelectedOption(optionIndex);
    const isCorrect = optionIndex === activeStep.gateQuestion.correct;
    const courseSlug = courseData?.subject_code;
    if (courseSlug) {
      aiClient.gradeMastery({
        courseSlug,
        skillCode: `${courseData?.lesson_code || 'lesson'}_step_${activeStep.id}`,
        isCorrect,
      }).catch(() => {});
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
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              مسار الإتقان والتعلم الموجه (Guided Learning)
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Mastery Path
              </span>
            </h3>
            {nextObjectiveHint && (
              <p className="text-[11px] text-emerald-300/90 mt-0.5">{nextObjectiveHint}</p>
            )}
            <p className="text-[11px] text-slate-400">
              تخطى مراحل التمكن تدريجياً لتحقيق الإتقان الكامل لـ <span className="text-emerald-300 font-semibold">{lessonTitle}</span>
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
              سؤال بوابة الإتقان للعبور للمرحلة التالية:
            </h4>
            <p className="text-xs font-bold text-slate-100">{activeStep.gateQuestion.text}</p>

            <div className="grid grid-cols-1 gap-2">
              {activeStep.gateQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === activeStep.gateQuestion.correct;
                let style = 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-cyan-500/40';

                if (selectedOption !== null) {
                  if (isCorrect) {
                    style = 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold';
                  } else if (isSelected) {
                    style = 'bg-rose-500/20 border-rose-500 text-rose-200';
                  } else {
                    style = 'bg-slate-950/30 border-slate-800/40 text-slate-500 opacity-60';
                  }
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleAnswerSubmit(idx)}
                    disabled={selectedOption !== null}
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
              {currentStepIndex < steps.length - 1 ? 'الانتقال للمرحلة التالية' : 'إكمال مسار الإتقان 🏆'}
              <ArrowLeft className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
