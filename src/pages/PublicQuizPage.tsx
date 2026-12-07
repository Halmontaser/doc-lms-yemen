import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Trophy,
  Clock,
  RefreshCw,
  ShieldCheck,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Send,
  Sparkles,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { GifLoader } from '../components/GifLoader';
import {
  fetchPublicQuiz,
  submitQuizAttempt,
  getGuestToken,
  getRememberedGuestName,
  rememberGuestName,
  type PublicQuizPayload,
  type PublicQuizQuestion,
  type QuizSubmissionResult
} from '../services/publicQuizService';

type Stage = 'loading' | 'error' | 'gate' | 'taking' | 'submitting' | 'result';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

/** Formats a seconds count as mm:ss. */
function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const PublicQuizPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const { user } = useAuth();

  const [stage, setStage] = useState<Stage>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [payload, setPayload] = useState<PublicQuizPayload | null>(null);

  // Guest identity
  const [guestName, setGuestName] = useState(getRememberedGuestName());
  const [guestContact, setGuestContact] = useState('');

  // Attempt state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<QuizSubmissionResult | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const [elapsed, setElapsed] = useState(0);

  const questions = payload?.questions ?? [];
  const quiz = payload?.quiz;
  const totalQuestions = questions.length;

  const timeLimitSeconds = useMemo(() => {
    if (!quiz) return 0;
    if (quiz.time_limit_seconds) return quiz.time_limit_seconds;
    if (quiz.time_limit_minutes) return quiz.time_limit_minutes * 60;
    return 0;
  }, [quiz]);

  // ---------------------------------------------------------------- load
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!quizId) {
        setErrorMessage('رابط الاختبار غير صالح.');
        setStage('error');
        return;
      }
      try {
        setStage('loading');
        const data = await fetchPublicQuiz(quizId);
        if (cancelled) return;
        setPayload(data);
        if (data.questions.length === 0) {
          setErrorMessage('هذا الاختبار لا يحتوي على أسئلة بعد.');
          setStage('error');
          return;
        }
        // A signed-in participant goes straight in; a guest confirms their name first.
        setStage(user ? 'taking' : 'gate');
      } catch (err: any) {
        if (cancelled) return;
        setErrorMessage(err?.message || 'تعذّر تحميل الاختبار.');
        setStage('error');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [quizId, user]);

  // -------------------------------------------------------- elapsed clock
  useEffect(() => {
    if (stage !== 'taking') return;
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  const submit = async () => {
    if (!quizId) return;
    try {
      setStage('submitting');
      const timeTaken = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const isGuest = !user;
      if (isGuest) rememberGuestName(guestName.trim());
      const res = await submitQuizAttempt(quizId, answers, {
        participantName: isGuest ? guestName.trim() : undefined,
        participantContact: isGuest && guestContact.trim() ? guestContact.trim() : undefined,
        timeTakenSeconds: timeTaken
      });
      setResult(res);
      setStage('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذّر إرسال إجاباتك. حاول مرة أخرى.');
      setStage('error');
    }
  };

  // ---------------------------------------------------------------- UI
  if (stage === 'loading') {
    return (
      <Shell>
        <GifLoader size="lg" dark label="جاري تحميل الاختبار..." className="py-20" />
      </Shell>
    );
  }

  if (stage === 'error') {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <span className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300">
            <AlertCircle className="w-7 h-7" />
          </span>
          <p className="text-sm font-black text-white">تعذّر فتح الاختبار</p>
          <p className="text-xs font-bold text-slate-400 max-w-md leading-relaxed">{errorMessage}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-1 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </button>
          <Link to="/" className="text-[11px] font-bold text-slate-500 hover:text-slate-300 mt-1">
            العودة إلى المنصة
          </Link>
        </div>
      </Shell>
    );
  }

  // Guest gate — we still store the result, tied to a per-device guest token.
  if (stage === 'gate') {
    return (
      <Shell>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
              <UserRound className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-base md:text-lg font-black text-white">أدخل اسمك لبدء الاختبار</h1>
              <p className="text-[11px] text-slate-400 mt-0.5">
                يمكنك خوض الاختبار كزائر — سيتم حفظ نتيجتك وإرسالها إلى معلمك.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-bold text-slate-300 mb-1.5">الاسم الكامل *</span>
              <input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="اكتب اسمك كما تحب أن يظهر للمعلم"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold text-slate-300 mb-1.5">
                رقم الجوال أو البريد (اختياري)
              </span>
              <input
                value={guestContact}
                onChange={(e) => setGuestContact(e.target.value)}
                placeholder="ليتمكن معلمك من التواصل معك"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
              />
            </label>
          </div>

          <button
            disabled={guestName.trim().length < 2}
            onClick={() => {
              rememberGuestName(guestName.trim());
              startedAtRef.current = Date.now();
              setStage('taking');
            }}
            className="w-full min-h-[44px] py-3 rounded-xl bg-emerald-500 disabled:opacity-40 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" />
            <span>ابدأ الاختبار الآن</span>
          </button>

          <p className="text-[10px] text-slate-500 text-center">
            بالبدء فإنك توافق على حفظ إجاباتك ونتيجتك لدى معلم الاختبار.
          </p>
        </motion.div>
      </Shell>
    );
  }

  if (stage === 'submitting') {
    return (
      <Shell>
        <GifLoader size="lg" dark label="جاري تصحيح إجاباتك وحفظ النتيجة..." className="py-20" />
      </Shell>
    );
  }

  // ------------------------------------------------------------- result
  if (stage === 'result' && result) {
    const graded = result.detail.filter((d) => d.graded);
    const correctCount = graded.filter((d) => d.is_correct).length;
    return (
      <Shell>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div
            className={`rounded-3xl p-6 md:p-8 border shadow-2xl text-center ${
              result.passed
                ? 'bg-emerald-600/20 border-emerald-500/40'
                : 'bg-amber-600/20 border-amber-500/40'
            }`}
          >
            <span
              className={`inline-flex w-16 h-16 rounded-2xl items-center justify-center mb-3 ${
                result.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {result.passed ? <Trophy className="w-8 h-8" /> : <BookOpen className="w-8 h-8" />}
            </span>
            <h1 className="text-lg md:text-xl font-black text-white">
              {result.passed ? 'أحسنت! لقد اجتزت الاختبار 🎉' : 'لم تجتز الاختبار هذه المرة'}
            </h1>
            <p className="text-[11px] text-slate-300 mt-1">تم حفظ نتيجتك وإرسالها إلى معلمك بنجاح.</p>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:justify-center sm:gap-6 mt-6">
              <div>
                <div className="text-2xl sm:text-4xl font-black text-white tabular-nums">{result.percentage}%</div>
                <div className="text-[10px] font-bold text-slate-400 mt-1">النسبة المئوية</div>
              </div>
              <div className="hidden sm:block w-px h-12 bg-white/10" />
              <div>
                <div className="text-2xl sm:text-4xl font-black text-white tabular-nums">
                  {result.score}
                  <span className="text-sm sm:text-base text-slate-400">/{result.max_score}</span>
                </div>
                <div className="text-[10px] font-bold text-slate-400 mt-1">الدرجة</div>
              </div>
              <div className="hidden sm:block w-px h-12 bg-white/10" />
              <div>
                <div className="text-2xl sm:text-4xl font-black text-white tabular-nums">
                  {correctCount}
                  <span className="text-sm sm:text-base text-slate-400">/{graded.length}</span>
                </div>
                <div className="text-[10px] font-bold text-slate-400 mt-1">إجابات صحيحة</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-950/60 border border-white/10 text-slate-300 px-3 py-1.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>نسبة النجاح المطلوبة: {result.passing_score}%</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-950/60 border border-white/10 text-slate-300 px-3 py-1.5 rounded-full">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>رقم المحاولة: {String(result.submission_id).slice(0, 8)}</span>
              </span>
            </div>
          </div>

          {/* Per-question review */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-black text-white">مراجعة الإجابات</h2>
            {result.detail.map((d, i) => {
              const q = questions.find((x) => x.question_id === d.question_id);
              return (
                <div
                  key={d.question_id}
                  className={`rounded-2xl border p-4 ${
                    !d.graded
                      ? 'bg-slate-900/60 border-white/10'
                      : d.is_correct
                        ? 'bg-emerald-500/5 border-emerald-500/30'
                        : 'bg-rose-500/5 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-black ${
                        !d.graded
                          ? 'bg-slate-800 text-slate-400'
                          : d.is_correct
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white leading-relaxed">
                        {q?.question_text || 'سؤال'}
                      </p>
                      <div className="mt-2 space-y-1 text-[11px]">
                        <p className="text-slate-400">
                          إجابتك:{' '}
                          <span className={d.is_correct ? 'text-emerald-300 font-black' : 'text-rose-300 font-black'}>
                            {d.given ? d.given : 'لم تُجب'}
                          </span>
                        </p>
                        {!d.is_correct && d.graded && (
                          <p className="text-slate-400">
                            الإجابة الصحيحة: <span className="text-emerald-300 font-black">{d.correct}</span>
                          </p>
                        )}
                        {!d.graded && (
                          <p className="text-amber-300 font-bold">سؤال مقالي — يُصحح يدوياً بواسطة المعلم.</p>
                        )}
                      </div>
                    </div>
                    {d.graded &&
                      (d.is_correct ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                      ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              onClick={() => {
                startedAtRef.current = Date.now();
                setAnswers({});
                setIndex(0);
                setResult(null);
                setStage('taking');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>محاولة أخرى</span>
            </button>
            <Link
              to="/"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>الانتقال إلى المنصة</span>
            </Link>
          </div>
        </motion.div>
      </Shell>
    );
  }

  // ------------------------------------------------------------- taking
  const question: PublicQuizQuestion | undefined = questions[index];
  if (!question) return null;
  const answeredCount = questions.filter((q) => (answers[q.question_id] || '').trim() !== '').length;
  const progress = Math.round((answeredCount / totalQuestions) * 100);
  const isLast = index === totalQuestions - 1;
  const remaining = timeLimitSeconds > 0 ? Math.max(0, timeLimitSeconds - elapsed) : 0;

  return (
    <Shell>
      <div className="space-y-4">
        {/* Quiz header — sticky so progress and the timer stay visible while a long
            question scrolls on a phone. Deliberately ONE row: a stacked header would
            eat most of a small viewport. */}
        <div className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm md:text-base font-black text-white line-clamp-1">
                {quiz?.quiz_title || 'اختبار'}
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                {quiz?.subject ? `${quiz.subject} • ` : ''}
                {quiz?.grade ? `الصف ${quiz.grade} • ` : ''}
                {totalQuestions} سؤالاً
              </p>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {timeLimitSeconds > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black tabular-nums px-2 py-1 sm:px-3 sm:py-1.5 rounded-full border ${
                    remaining <= 60
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-slate-950/60 text-slate-300 border-white/10'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatClock(remaining)}</span>
                </span>
              )}
              <span className="text-[10px] sm:text-[11px] font-black bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full whitespace-nowrap">
                {answeredCount}/{totalQuestions} مُجاب
              </span>
            </div>
          </div>

          <div className="mt-3 h-1.5 rounded-full bg-slate-950 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Question card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={question.question_id}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.18 }}
            className="bg-slate-900/80 border border-white/10 rounded-3xl p-5 md:p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <span className="text-[11px] font-black bg-slate-950 border border-white/10 text-slate-300 px-2.5 py-1 rounded-lg">
                السؤال {index + 1} من {totalQuestions}
              </span>
              <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-lg">
                {question.points} {question.points === 1 ? 'درجة' : 'درجات'}
              </span>
            </div>

            <p className="text-sm md:text-base font-bold text-white leading-relaxed">
              {question.question_text}
            </p>

            <div className="mt-5 space-y-2.5">
              {question.question_type === 'multiple_choice' &&
                (question.options || []).map((opt, i) => {
                  const selected = answers[question.question_id] === opt;
                  return (
                    <button
                      key={`${opt}-${i}`}
                      onClick={() => setAnswers((p) => ({ ...p, [question.question_id]: opt }))}
                      className={`w-full min-h-[44px] text-right flex items-center gap-3 px-4 py-3 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-cyan-500/15 border-cyan-500/50 text-white'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 ${
                          selected ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {LETTERS[i] || i + 1}
                      </span>
                      <span className="text-xs font-bold">{opt}</span>
                    </button>
                  );
                })}

              {question.question_type === 'true_false' &&
                (question.options?.length ? question.options : ['صح', 'خطأ']).map((opt, i) => {
                  const selected = answers[question.question_id] === opt;
                  return (
                    <button
                      key={`${opt}-${i}`}
                      onClick={() => setAnswers((p) => ({ ...p, [question.question_id]: opt }))}
                      className={`w-full min-h-[44px] text-right flex items-center gap-3 px-4 py-3 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {i === 0 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span className="text-xs font-bold">{opt}</span>
                    </button>
                  );
                })}

              {!['multiple_choice', 'true_false'].includes(question.question_type) && (
                <textarea
                  value={answers[question.question_id] || ''}
                  onChange={(e) => setAnswers((p) => ({ ...p, [question.question_id]: e.target.value }))}
                  rows={question.question_type === 'long_answer' ? 5 : 2}
                  placeholder="اكتب إجابتك هنا..."
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
                />
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Question jump strip */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap pt-1">
          {questions.map((q, i) => {
            const done = (answers[q.question_id] || '').trim() !== '';
            return (
              <button
                key={q.question_id}
                onClick={() => setIndex(i)}
                aria-label={`الانتقال إلى السؤال ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
                className={`min-w-[44px] min-h-[44px] rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  i === index
                    ? 'bg-cyan-500 text-slate-950'
                    : done
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-900 text-slate-500 border border-white/10'
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {/* Navigation — pinned to the bottom on phones so the thumb reaches it without
            scrolling; inline on larger screens. Safe-area padding clears the iOS home bar. */}
        <div className="sticky bottom-0 z-30 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/95 backdrop-blur-xl border-t border-white/10 flex items-center justify-between gap-2.5 sm:static sm:mx-0 sm:px-0 sm:pt-0 sm:pb-0 sm:bg-transparent sm:backdrop-blur-none sm:border-t-0">
          <button
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="min-h-[44px] px-4 py-3 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-white/10 text-slate-200 text-xs font-black flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          {isLast ? (
            <button
              onClick={submit}
              className="flex-1 sm:flex-none justify-center min-h-[44px] px-4 sm:px-5 py-3 sm:py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="sm:hidden">إرسال وحفظ</span>
              <span className="hidden sm:inline">إرسال الإجابات وحفظ النتيجة</span>
            </button>
          ) : (
            <button
              onClick={() => setIndex((i) => Math.min(totalQuestions - 1, i + 1))}
              className="flex-1 sm:flex-none justify-center min-h-[44px] px-4 py-3 sm:py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </Shell>
  );
};

/** Shared page chrome: dark, RTL, centered reading column. */
const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-slate-950 text-slate-100 font-sans" dir="rtl">
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <div className="flex items-center justify-between gap-3 mb-6">
        <Link to="/" className="flex items-center gap-2 text-slate-300 hover:text-white transition-all">
          <span className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black">
            م
          </span>
          <span className="text-xs font-black">المدرسة الرقمية الذكية</span>
        </Link>
        <span className="text-[10px] font-bold text-slate-500">الجمهورية اليمنية • المنهاج الوزاري</span>
      </div>
      {children}
    </div>
  </div>
);
