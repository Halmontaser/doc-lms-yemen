import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Headphones,
  Radio,
  Clock,
  Gem,
  Users,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  X,
  Target,
  Wifi,
  Copy,
  MessageSquare,
  Rocket
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';

export const STUDY_PARTY_ONBOARDING_KEY = 'lms_study_party_onboarding_seen_v1';

interface StudyPartyOnboardingProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSolo?: () => void;
}

interface OnboardingStep {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  instructions: string[];
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'topic-plan',
    badge: 'الخطوة 1 • التخطيط السريع',
    title: 'اختر مادتك ورتّب مهام جلستك',
    subtitle: 'ابدأ بخطة واضحة في أقل من 15 ثانية قبل تشغيل المؤقت.',
    instructions: [
      'اضغط على المادة الدراسية من شريط المواد أعلى الصفحة (يتم ضبط القوانين تلقائياً).',
      'أضف مهامك اليومية في «خطة مذاكرتك اليوم» مثل: قراءة الدرس أو حل 5 تمارين.',
      'ضع علامة ✓ عند إنجاز كل مهمة لمتابعة نسبة تقدمك لحظياً.'
    ],
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: Target
  },
  {
    id: 'choose-mode',
    badge: 'الخطوة 2 • اختيار بيئة المذاكرة',
    title: 'ذاكر بمفردك أو مع زملائك بأقل استهلاك للنت',
    subtitle: 'اختر الوضع الأنسب لهدفك وسرعة اتصال الإنترنت لديك.',
    instructions: [
      'جلسة تركيز فردية 🎯: تعمل بدون استهلاك بيانات (0 MB) مع المؤقت والمهام والملاحظات.',
      'غرفة صوتية خفيفة 🎙️ أو فيديو مدمج: توفر حتى 95% من البيانات لشبكات 2G/3G في اليمن.',
      'لديك كود غرفة من زميلك؟ الصقه في خانة «انضمام» للدخول مباشرة.'
    ],
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    icon: Headphones
  },
  {
    id: 'tools-rewards',
    badge: 'الخطوة 3 • الأدوات والمكافآت',
    title: 'استخدم حقيبة التركيز واجمع نقاط الإنجاز 💎',
    subtitle: 'كل دقيقة تركيز تُحتسب تلقائياً في رصيدك التعليمي.',
    instructions: [
      'مؤقت بومودورو: أكمل 25 دقيقة لكسب +25 نقطة 💎، أو 50 دقيقة مكثفة لكسب +50 نقطة.',
      'أصوات الهدوء: شغّل صوت المطر أو موجات التركيز بدون تحميل ملفات خارجية.',
      'المفكرة وبنك القوانين: دوّن ملاحظاتك (تُحفظ تلقائياً) وانسخ القوانين بنقرة واحدة.'
    ],
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    icon: Clock
  },
  {
    id: 'collaborate-live',
    badge: 'الخطوة 4 • التفاعل المباشر',
    title: 'شارك غرفتك أو انضم للحصص المباشرة',
    subtitle: 'تعاون مع زملائك ومعلميك في الوقت الفعلي.',
    instructions: [
      'داخل الغرفة الجماعية، انسخ رمز الغرفة أو أرسل دعوة واتساب بنقرة واحدة.',
      'استخدم الدردشة المباشرة داخل الغرفة لتبادل الأسئلة مع الحاضرين في نفس الرمز.',
      'تابع قسم «الجلسات المباشرة والمجدولة» للانضمام الفوري لحصص المعلمين.'
    ],
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: Users
  }
];

export const StudyPartyOnboarding: React.FC<StudyPartyOnboardingProps> = ({
  isOpen,
  onClose,
  onStartSolo
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        try {
          localStorage.setItem(STUDY_PARTY_ONBOARDING_KEY, 'true');
        } catch {
          // Ignore storage errors
        }
        setStepIndex(0);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const current = ONBOARDING_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === ONBOARDING_STEPS.length - 1;

  const markSeenAndClose = (launchSolo = false) => {
    try {
      localStorage.setItem(STUDY_PARTY_ONBOARDING_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setStepIndex(0);
    onClose();
    if (launchSolo) {
      onStartSolo?.();
    }
  };

  return (
    <div
      onClick={() => markSeenAndClose(false)}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="دليل استخدام مساحة المذاكرة والتركيز"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 14 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden text-right"
      >
        {/* Top Progress Strip */}
        <div className="h-1.5 w-full bg-slate-950 flex">
          {ONBOARDING_STEPS.map((s, idx) => (
            <div
              key={s.id}
              className={cn(
                "flex-1 transition-all duration-300",
                idx <= stepIndex ? "bg-indigo-500" : "bg-transparent"
              )}
            />
          ))}
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-black text-indigo-300">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>دليل الاستخدام السريع</span>
            <span className="text-slate-500 font-normal">•</span>
            <span className="text-slate-400 font-mono">
              {stepIndex + 1} / {ONBOARDING_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => markSeenAndClose(false)}
            className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>تخطي</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Animated Step Body */}
        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="space-y-5"
            >
              {/* Animated Visual Stage Preview */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
                <div className="absolute -top-12 -left-12 w-36 h-36 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

                {stepIndex === 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {['الفيزياء', 'الكيمياء', 'الرياضيات'].map((subj, idx) => (
                        <motion.div
                          key={subj}
                          animate={idx === 0 ? { scale: [1, 1.05, 1] } : undefined}
                          transition={{ duration: 2, repeat: Infinity }}
                          className={cn(
                            "px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5",
                            idx === 0
                              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                              : "bg-slate-900 border-slate-800 text-slate-400"
                          )}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{subj}</span>
                        </motion.div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 }}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs"
                      >
                        <span className="flex items-center gap-2 text-emerald-200 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span className="line-through opacity-80">مراجعة قوانين الحركة</span>
                        </span>
                        <span className="text-[10px] font-mono text-emerald-300">منجز ✓</span>
                      </motion.div>
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                      >
                        <span className="flex items-center gap-2 text-slate-200 font-bold">
                          <span className="w-4 h-4 rounded-full border-2 border-indigo-400 inline-block" />
                          <span>حل 5 مسائل تطبيقية</span>
                        </span>
                        <span className="text-[10px] text-indigo-300 font-bold">الآن</span>
                      </motion.div>
                    </div>
                  </div>
                )}

                {stepIndex === 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <motion.div
                      animate={{ y: [0, -3, 0] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                      className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/50 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <Headphones className="w-5 h-5 text-indigo-300" />
                        <span className="text-[10px] bg-indigo-500/30 text-indigo-200 px-2 py-0.5 rounded-full font-black">
                          0 بيانات
                        </span>
                      </div>
                      <div className="text-xs font-black text-white">جلسة تركيز فردية 🎯</div>
                      <div className="text-[11px] text-slate-300">مؤقت + مهام + أصوات هادئة</div>
                    </motion.div>

                    <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Radio className="w-5 h-5 text-emerald-400" />
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-black flex items-center gap-1">
                          <Wifi className="w-3 h-3" /> توفير 95%
                        </span>
                      </div>
                      <div className="text-xs font-black text-white">غرفة صوتية / فيديو</div>
                      <div className="text-[11px] text-slate-300">مضبوطة لشبكات 2G و 3G</div>
                    </div>
                  </div>
                )}

                {stepIndex === 2 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <motion.div
                        animate={{ rotate: [0, 360] }}
                        transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                        className="w-16 h-16 rounded-full border-4 border-indigo-500/30 border-t-indigo-400 flex items-center justify-center shrink-0"
                      >
                        <span className="font-mono text-sm font-black text-white">25:00</span>
                      </motion.div>
                      <div>
                        <div className="text-xs font-black text-white">مؤقت بومودورو الذكي</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          25د تركيز • 5د راحة • 50د مكثف
                        </div>
                      </div>
                    </div>

                    <motion.div
                      animate={{ scale: [1, 1.06, 1] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                      className="px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center gap-2 text-xs font-black text-emerald-300"
                    >
                      <Gem className="w-4 h-4 text-emerald-400" />
                      <span>+25 إلى +50 نقطة تلقائياً</span>
                    </motion.div>
                  </div>
                )}

                {stepIndex === 3 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                      <div className="flex items-center gap-2">
                        <Copy className="w-4 h-4 text-sky-400" />
                        <span className="text-slate-300 font-bold">رمز الغرفة للمشاركة:</span>
                      </div>
                      <code className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-sky-300 font-mono font-bold" dir="ltr">
                        yem-stud-101
                      </code>
                    </div>

                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                      className="flex items-center justify-between p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs"
                    >
                      <span className="flex items-center gap-2 text-sky-200 font-bold">
                        <MessageSquare className="w-4 h-4 text-sky-400" />
                        <span>دردشة مباشرة وحصص مجدولة</span>
                      </span>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-black">
                        متزامن لحظياً
                      </span>
                    </motion.div>
                  </div>
                )}
              </div>

              {/* Step Text & Clear Bullet Instructions */}
              <div className="space-y-3" aria-live="polite">
                <span className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black border", current.badgeClass)}>
                  <current.icon className="w-3.5 h-3.5" />
                  <span>{current.badge}</span>
                </span>

                <div>
                  <h3 className="text-lg sm:text-xl font-black text-white">{current.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">{current.subtitle}</p>
                </div>

                <ul className="space-y-2 pt-1">
                  {current.instructions.map((line, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"
                    >
                      <span className="w-5 h-5 rounded-lg bg-slate-800 border border-slate-700 text-indigo-300 font-mono text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{line}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Navigation */}
        <div className="px-5 sm:px-6 py-4 bg-slate-950/80 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Interactive Step Dots */}
          <div className="flex items-center gap-2">
            {ONBOARDING_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`الانتقال إلى ${s.badge}`}
                className={cn(
                  "h-2 rounded-full transition-all cursor-pointer",
                  idx === stepIndex ? "w-7 bg-indigo-500" : "w-2 bg-slate-700 hover:bg-slate-500"
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex(i => Math.max(0, i - 1))}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>السابق</span>
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex(i => Math.min(ONBOARDING_STEPS.length - 1, i + 1))}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-lg shadow-indigo-950/50 cursor-pointer"
              >
                <span>التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => markSeenAndClose(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
                >
                  فهمت، أغلق الدليل
                </button>
                {onStartSolo && (
                  <button
                    type="button"
                    onClick={() => markSeenAndClose(true)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 transition-all shadow-lg shadow-emerald-950/40 cursor-pointer"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>ابدأ جلسة تركيز الآن</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
