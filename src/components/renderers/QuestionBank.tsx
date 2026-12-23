import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  HelpCircle,
  ClipboardCheck,
  Award,
  CheckCircle,
  X,
  CheckSquare
} from 'lucide-react';
import { EmptyState } from './EmptyState';
import { MathText } from './MathText';

const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

export function QuestionBank({
  questions,
  userRole,
  isTest = false,
  onInteraction
}: {
  questions: any[];
  userRole: string;
  isTest?: boolean;
  onInteraction?: (action: string, detail: Record<string, unknown>) => void;
}) {
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!questions || !questions.length) {
    return (
      <EmptyState
        icon={isTest ? ClipboardCheck : CheckSquare}
        message={isTest ? "لا يوجد اختبار تقييمي لهذا الدرس حالياً" : "لا توجد حلول كتاب متاحة لهذا الدرس"}
        color={isTest ? "text-rose-400" : "text-slate-400"}
      />
    );
  }

  const toggleAnswer = (idx: number) => setOpenAnswers(prev => ({ ...prev, [idx]: !prev[idx] }));
  const showAll = () => {
    const all: Record<number, boolean> = {};
    questions.forEach((_, i) => (all[i] = true));
    setOpenAnswers(all);
  };
  const hideAll = () => setOpenAnswers({});
  const allOpen = questions.every((_, i) => openAnswers[i]);

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      const correctOpt = q.correct_option !== undefined ? q.correct_option : q.correctAnswer !== undefined ? q.correctAnswer : q.correct_answer;
      if (userAnswers[idx] !== undefined) {
        if (!q.options || q.options.length === 0) {
          score += 1; // Mark as correct if it's an open question and user has answered
        } else if (
          userAnswers[idx] === correctOpt ||
          String(userAnswers[idx]) === String(correctOpt) ||
          (typeof correctOpt === 'string' && q.options[userAnswers[idx]] === correctOpt)
        ) {
          score += 1;
        }
      }
    });
    return Math.round((score / Math.max(1, questions.length)) * 100);
  };

  const handleTestSubmit = () => {
    setSubmitted(true);
    const score = calculateScore();
    onInteraction?.('submit_quiz', {
      score,
      total: questions.length,
      answers: userAnswers,
    });
  };

  return (
    <div className="w-full max-w-5xl mx-auto p-2 sm:p-6 space-y-6" dir="rtl">
      {/* Quiz Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/90 backdrop-blur-xl border border-white/20 shadow-2xl p-5 rounded-3xl">
        <div>
          <h3 className="text-white font-black text-base sm:text-lg flex items-center gap-2">
            {isTest ? <ClipboardCheck className="text-rose-400 w-6 h-6" /> : <HelpCircle className="text-amber-400 w-6 h-6" />}
            {isTest ? 'الاختبار التقييمي للدرس' : 'بنك أسئلة الدرس'}
          </h3>
          <p className="text-slate-200 text-sm mt-1.5 font-medium">
            إجمالي الأسئلة: <span className="text-white font-black bg-white/10 px-2 py-0.5 rounded-lg mr-1">{questions.length}</span> سؤال
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isTest && (
            <button
              onClick={allOpen ? hideAll : showAll}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-black border border-white/20 transition-all shadow-md focus:ring-2 focus:ring-white/50 active:scale-95"
            >
              {allOpen ? 'إخفاء جميع الإجابات' : 'كشف جميع الإجابات'}
            </button>
          )}

          {isTest && !submitted && (
            <button
              onClick={handleTestSubmit}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black transition-all focus:ring-4 focus:ring-emerald-400/50 active:scale-95"
            >
              تسليم الإجابات والتقييم
            </button>
          )}
        </div>
      </div>

      {/* Test Score Card */}
      {isTest && submitted && (
        <div className="p-8 rounded-3xl bg-slate-900/95 backdrop-blur-xl border-2 border-emerald-500 text-center space-y-4 shadow-[0_0_40px_rgba(16,185,129,0.3)]">
          <Award className="mx-auto text-emerald-400 w-16 h-16 drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]" />
          <h4 className="text-3xl font-black text-white tracking-wide">
            درجة الإتقان: <span className="text-emerald-400 font-extrabold">{calculateScore()}%</span>
          </h4>
          <p className="text-slate-100 text-base font-medium leading-relaxed">
            أحسنت يا بطل! استمر في التعلم لتحقيق أعلى الدرجات دائماً.
          </p>
          <div className="pt-4">
            <button
              onClick={() => { setSubmitted(false); setUserAnswers({}); }}
              className="px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black rounded-2xl border border-emerald-400 focus:ring-4 focus:ring-emerald-500/50 shadow-lg transition-all active:scale-95"
            >
              إعادة الاختبار ↺
            </button>
          </div>
        </div>
      )}

      {/* Question Items */}
      <div className="space-y-6">
        {questions.map((q, idx) => {
          const isOpen = openAnswers[idx];
          const chosen = userAnswers[idx];
          
          // Normalize question fields
          const qText = q.question || q.question_text || q.text || 'سؤال غير متوفر';
          const qCorrect = q.correct_option !== undefined ? q.correct_option : q.correctAnswer !== undefined ? q.correctAnswer : q.correct_answer;
          const qAnswer = q.answer || q.modelAnswer || q.sample_answer || q.explanation || (typeof qCorrect === 'string' && (!q.options || q.options.length === 0) ? qCorrect : null);
          
          return (
            <div key={idx} className="glass-card rounded-3xl p-6 sm:p-8 border border-slate-600 bg-slate-900 shadow-xl space-y-5 relative overflow-hidden focus-within:border-indigo-500">
              <div className="absolute top-0 right-0 w-40 h-40 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
              
              <div className="flex items-start gap-4">
                <span className="w-9 h-9 rounded-2xl bg-slate-800 border border-slate-600 text-slate-100 text-sm font-black flex items-center justify-center shrink-0 shadow-md">
                  {idx + 1}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-white font-black text-base sm:text-xl leading-relaxed tracking-wide pt-0.5"><MathText text={String(qText)} /></p>
                    {q.is_custom && (
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded-full shrink-0">
                        ⭐ مضاف بواسطة {q.added_by_name || 'المعلم'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Options for Multiple Choice */}
              {q.options && q.options.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-3">
                  {q.options.map((opt: string, optIdx: number) => {
                    const isSelected = chosen === optIdx;
                    const letter = ARABIC_LETTERS[optIdx] || String(optIdx + 1);
                    const isThisOptionCorrect = optIdx === qCorrect || String(optIdx) === String(qCorrect) || (typeof qCorrect === 'string' && opt === qCorrect);

                    let btnContainerClass = "bg-slate-900 border-slate-600 text-slate-100 hover:bg-slate-800 hover:border-indigo-400 hover:text-white";
                    let badgeClass = "bg-slate-700 text-slate-100 border-slate-600";
                    let statusLabel = null;

                    if (isTest && submitted) {
                      if (isThisOptionCorrect) {
                        btnContainerClass = "bg-emerald-950 border-emerald-500 text-emerald-50 font-black shadow-md";
                        badgeClass = "bg-emerald-700 text-white border-emerald-800";
                        statusLabel = (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-black shadow-sm">
                            <CheckCircle className="w-4 h-4" />
                            <span>إجابة صحيحة</span>
                          </span>
                        );
                      } else if (isSelected) {
                        btnContainerClass = "bg-rose-950 border-rose-500 text-rose-50 font-black shadow-md";
                        badgeClass = "bg-rose-700 text-white border-rose-800";
                        statusLabel = (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-700 text-white text-xs font-black shadow-sm">
                            <X className="w-4 h-4" />
                            <span>إجابة خاطئة</span>
                          </span>
                        );
                      }
                    } else if (isSelected) {
                      btnContainerClass = "bg-indigo-950 border-indigo-400 text-indigo-50 font-black shadow-md";
                      badgeClass = "bg-indigo-600 text-white border-indigo-700";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => !submitted && setUserAnswers(prev => ({ ...prev, [idx]: optIdx }))}
                        className={`p-4 rounded-2xl border-2 text-sm sm:text-base font-bold text-right transition-all flex items-center justify-between gap-3 ${btnContainerClass}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 border ${badgeClass} transition-colors`}>
                            {letter}
                          </span>
                          <span className="leading-relaxed truncate-3-lines"><MathText text={String(opt ?? '')} /></span>
                        </div>
                        {statusLabel}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="pt-2">
                  <label htmlFor={`q-open-${idx}`} className="sr-only">إجابتك</label>
                  <textarea
                    id={`q-open-${idx}`}
                    rows={4}
                    disabled={submitted}
                    value={(chosen as unknown as string) || ''}
                    onChange={e => setUserAnswers(prev => ({ ...prev, [idx]: e.target.value as unknown as number }))}
                    placeholder="اكتب إجابتك هنا..."
                    className="w-full text-right p-4 sm:p-5 rounded-2xl border-2 border-slate-600 bg-slate-950 text-white font-medium text-base sm:text-lg outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/25 transition-colors disabled:bg-slate-900 disabled:text-slate-400 disabled:cursor-not-allowed placeholder:text-slate-500"
                  />
                </div>
              )}

              {/* Answer Box / Reveal */}
              {qAnswer && (!isTest || submitted) && (
                <div className="pt-4 border-t border-slate-700 mt-4">
                  {!isTest && (
                    <button
                      onClick={() => toggleAnswer(idx)}
                      className="text-sm font-black text-indigo-300 hover:text-indigo-200 flex items-center gap-2 transition-colors py-1 px-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 hover:bg-indigo-900/50"
                    >
                      <span>{isOpen ? 'إخفاء الإجابة النموذجية ▴' : 'عرض الإجابة النموذجية ▾'}</span>
                    </button>
                  )}
                  {(isOpen || (isTest && submitted)) && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-5 rounded-2xl bg-emerald-950/80 border-2 border-emerald-500 text-emerald-50 text-sm sm:text-base font-bold leading-relaxed shadow-xl">
                      <div className="flex items-center gap-2 mb-2 text-emerald-400 font-black text-xs sm:text-sm">
                        <CheckCircle className="w-4 h-4" />
                        <span>الإجابة النموذجية المعتمدة:</span>
                      </div>
                      <p className="font-extrabold pr-6"><MathText text={String(qAnswer)} /></p>
                    </motion.div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
