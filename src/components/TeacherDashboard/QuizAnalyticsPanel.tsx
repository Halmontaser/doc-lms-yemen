import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  Users,
  UserRound,
  Trophy,
  Target,
  Clock,
  TrendingUp,
  Download,
  BarChart3,
  HelpCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import type { TeacherQuiz } from '../../services/teacherService';
import {
  fetchQuizAnalytics,
  type QuizAnalytics,
  type QuizAnalyticsRecent
} from '../../services/publicQuizService';

interface QuizAnalyticsPanelProps {
  quiz: TeacherQuiz;
  onClose: () => void;
}

type AudienceFilter = 'all' | 'registered' | 'guest';

const BUCKET_LABELS: Array<{ key: keyof QuizAnalytics['distribution']; label: string; tone: string }> = [
  { key: 'b_0_49', label: '0 – 49%', tone: 'from-rose-600 to-rose-400' },
  { key: 'b_50_59', label: '50 – 59%', tone: 'from-orange-600 to-orange-400' },
  { key: 'b_60_69', label: '60 – 69%', tone: 'from-amber-600 to-amber-400' },
  { key: 'b_70_79', label: '70 – 79%', tone: 'from-yellow-600 to-yellow-400' },
  { key: 'b_80_89', label: '80 – 89%', tone: 'from-lime-600 to-lime-400' },
  { key: 'b_90_100', label: '90 – 100%', tone: 'from-emerald-600 to-emerald-400' }
];

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('ar-YE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return value;
  }
}

function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} د ${s} ث` : `${s} ث`;
}

export const QuizAnalyticsPanel: React.FC<QuizAnalyticsPanelProps> = ({ quiz, onClose }) => {
  const [data, setData] = useState<QuizAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audience, setAudience] = useState<AudienceFilter>('all');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchQuizAnalytics(quiz.id);
      setData(result);
    } catch (err: any) {
      setError(err?.message || 'تعذّر تحميل تحليلات الاختبار.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz.id]);

  const recent: QuizAnalyticsRecent[] = useMemo(() => {
    const rows = data?.recent || [];
    if (audience === 'all') return rows;
    return rows.filter((r) => r.participant_type === audience);
  }, [data, audience]);

  const exportCsv = () => {
    if (!data) return;
    const header = ['الاسم', 'النوع', 'الدرجة', 'من', 'النسبة %', 'النتيجة', 'الزمن (ث)', 'التاريخ'];
    const lines = recent.map((r) => [
      r.participant_name,
      r.participant_type === 'guest' ? 'زائر' : 'طالب مسجل',
      r.score,
      r.max_score,
      r.percentage,
      r.passed ? 'ناجح' : 'راسب',
      r.time_taken ?? '',
      r.submitted_at
    ]);
    const csv = [header, ...lines]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    // BOM so Excel opens the Arabic columns correctly.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-analytics-${quiz.id.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = data?.summary;
  const maxBucket = data ? Math.max(1, ...BUCKET_LABELS.map((b) => data.distribution[b.key] || 0)) : 1;
  const hardest = useMemo(() => {
    const qs = [...(data?.per_question || [])];
    return qs.filter((q) => q.attempts > 0).sort((a, b) => a.correct_rate - b.correct_rate).slice(0, 5);
  }, [data]);

  return (
    <div className="fixed inset-0 z-[100050] flex items-start justify-center p-2 sm:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-5xl bg-slate-950 border border-white/10 rounded-3xl shadow-2xl my-2 sm:my-8"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b border-white/10 sticky top-0 bg-slate-950/95 backdrop-blur-xl rounded-t-3xl z-10">
          <div className="min-w-0">
            <h2 className="text-sm md:text-base font-black text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              <span>تحليلات إجابات الطلاب</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{quiz.title}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={load}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 cursor-pointer"
              title="تحديث"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={exportCsv}
              disabled={!data || recent.length === 0}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-white/10 text-slate-300 cursor-pointer disabled:cursor-not-allowed"
              title="تصدير CSV"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-600/30 border border-white/10 text-slate-300 hover:text-rose-200 cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading && !data && (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
            <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
            <span className="text-xs font-bold">جاري تحليل الإجابات...</span>
          </div>
        )}

        {error && !loading && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center px-6">
            <span className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300">
              <AlertCircle className="w-6 h-6" />
            </span>
            <p className="text-xs font-bold text-slate-300 max-w-md">{error}</p>
            <button
              onClick={load}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {data && summary && (
          <div className="p-5 space-y-5">
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi
                icon={<Users className="w-4 h-4" />}
                tone="bg-cyan-500/10 dark:bg-cyan-500/15 border-cyan-500/20 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300"
                label="إجمالي المحاولات"
                value={summary.total_attempts}
                hint={`${summary.unique_participants} مشارك فريد`}
              />
              <Kpi
                icon={<UserRound className="w-4 h-4" />}
                tone="bg-purple-500/10 dark:bg-purple-500/15 border-purple-500/20 dark:border-purple-500/30 text-purple-700 dark:text-purple-300"
                label="زوار / طلاب"
                value={`${summary.guest_attempts} / ${summary.registered_attempts}`}
                hint="محاولات الزوار مقابل المسجلين"
              />
              <Kpi
                icon={<TrendingUp className="w-4 h-4" />}
                tone="bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/20 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                label="متوسط النسبة"
                value={`${summary.avg_percentage}%`}
                hint={`أعلى ${summary.best_percentage}% • أدنى ${summary.lowest_percentage}%`}
              />
              <Kpi
                icon={<Trophy className="w-4 h-4" />}
                tone="bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/20 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
                label="نسبة النجاح"
                value={`${summary.pass_rate}%`}
                hint={`متوسط الزمن ${formatDuration(summary.avg_time_taken)}`}
              />
            </div>

            {summary.total_attempts === 0 && (
              <div className="flex items-center gap-3 bg-slate-900/70 border border-white/10 rounded-2xl p-4">
                <HelpCircle className="w-5 h-5 text-slate-500 shrink-0" />
                <p className="text-xs font-bold text-slate-400">
                  لم يشارك أي طالب في هذا الاختبار بعد. شارك الرابط وستظهر هنا كل الإجابات والتحليلات تلقائياً.
                </p>
              </div>
            )}

            {/* Score distribution */}
            <section className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
              <h3 className="text-xs font-black text-white flex items-center gap-2 mb-3">
                <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
                <span>توزيع الدرجات</span>
              </h3>
              <div className="space-y-2">
                {BUCKET_LABELS.map((b) => {
                  const count = data.distribution[b.key] || 0;
                  const width = Math.round((count / maxBucket) * 100);
                  return (
                    <div key={b.key} className="flex items-center gap-3">
                      <span className="text-[10px] font-bold text-slate-400 w-16 shrink-0 text-left">{b.label}</span>
                      <div className="flex-1 h-5 rounded-lg bg-slate-950 border border-white/5 overflow-hidden">
                        <div
                          className={`h-full rounded-lg bg-gradient-to-r ${b.tone} transition-all duration-500`}
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-black text-white w-8 text-left shrink-0">{count}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Hardest questions */}
            {hardest.length > 0 && (
              <section className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
                <h3 className="text-xs font-black text-white flex items-center gap-2 mb-3">
                  <Target className="w-3.5 h-3.5 text-rose-400" />
                  <span>أصعب الأسئلة (الأقل إجابة صحيحة)</span>
                </h3>
                <div className="space-y-2">
                  {hardest.map((q) => (
                    <div key={q.question_id} className="bg-slate-950/60 border border-white/5 rounded-xl p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[11px] font-bold text-slate-200 leading-relaxed line-clamp-2">
                          {q.order_index + 1}. {q.question_text}
                        </p>
                        <span
                          className={`text-[11px] font-black shrink-0 px-2 py-0.5 rounded-lg border ${
                            q.correct_rate < 50
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : q.correct_rate < 75
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          {q.correct_rate}%
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              q.correct_rate < 50 ? 'bg-rose-500' : q.correct_rate < 75 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${q.correct_rate}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">
                          {q.correct_count}/{q.attempts} إجابة صحيحة
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Participants */}
            <section className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h3 className="text-xs font-black text-white flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-cyan-400" />
                  <span>نتائج المشاركين</span>
                  <span className="text-[10px] font-black bg-white/10 text-slate-300 px-2 py-0.5 rounded-full">
                    {recent.length}
                  </span>
                </h3>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                  {([
                    { id: 'all', label: 'الكل' },
                    { id: 'registered', label: 'الطلاب المسجلون' },
                    { id: 'guest', label: 'الزوار' }
                  ] as Array<{ id: AudienceFilter; label: string }>).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setAudience(f.id)}
                      className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                        audience === f.id
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-white/5'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {recent.length === 0 ? (
                <p className="text-center text-[11px] font-bold text-slate-500 py-8">
                  لا توجد نتائج في هذا التصنيف بعد.
                </p>
              ) : (
                <>
                  {/* Phones: stacked cards — a 7-column table is unusable on a small screen */}
                  <ul className="md:hidden space-y-2">
                    {recent.map((r) => (
                      <li key={r.submission_id} className="bg-slate-950/60 border border-white/5 rounded-xl p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-black text-white line-clamp-1">{r.participant_name}</div>
                            {r.participant_contact && (
                              <div className="text-[10px] text-slate-500 font-mono truncate" dir="ltr">
                                {r.participant_contact}
                              </div>
                            )}
                          </div>
                          <span
                            className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              r.participant_type === 'guest'
                                ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                                : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            }`}
                          >
                            {r.participant_type === 'guest' ? 'زائر' : 'طالب مسجل'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-white/5">
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-black text-white tabular-nums">
                              {r.score}
                              <span className="text-[10px] text-slate-500">/{r.max_score}</span>
                            </span>
                            <span className="text-[11px] font-black text-amber-300 tabular-nums">{r.percentage}%</span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                r.passed
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              }`}
                            >
                              {r.passed ? 'ناجح' : 'راسب'}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" />
                            {formatDuration(r.time_taken)}
                          </span>
                        </div>

                        <div className="text-[10px] font-bold text-slate-500 mt-1.5">
                          {formatDateTime(r.submitted_at)}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Tablet and up: full table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="text-[10px] font-black text-slate-400 border-b border-white/10">
                          <th className="py-2 px-2">المشارك</th>
                          <th className="py-2 px-2">النوع</th>
                          <th className="py-2 px-2">الدرجة</th>
                          <th className="py-2 px-2">النسبة</th>
                          <th className="py-2 px-2">النتيجة</th>
                          <th className="py-2 px-2">الزمن</th>
                          <th className="py-2 px-2">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recent.map((r) => (
                          <tr key={r.submission_id} className="border-b border-white/5">
                            <td className="py-2.5 px-2">
                              <div className="text-[11px] font-bold text-white line-clamp-1">{r.participant_name}</div>
                              {r.participant_contact && (
                                <div className="text-[10px] text-slate-500 font-mono" dir="ltr">
                                  {r.participant_contact}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  r.participant_type === 'guest'
                                    ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                                    : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                                }`}
                              >
                                {r.participant_type === 'guest' ? 'زائر' : 'طالب مسجل'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-[11px] font-black text-white tabular-nums">
                              {r.score}
                              <span className="text-slate-500 font-bold">/{r.max_score}</span>
                            </td>
                            <td className="py-2.5 px-2 text-[11px] font-black text-amber-300 tabular-nums">
                              {r.percentage}%
                            </td>
                            <td className="py-2.5 px-2">
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                  r.passed
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                }`}
                              >
                                {r.passed ? 'ناجح' : 'راسب'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-[10px] font-bold text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatDuration(r.time_taken)}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-[10px] font-bold text-slate-400 whitespace-nowrap">
                              {formatDateTime(r.submitted_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </motion.div>
    </div>
  );
};

const Kpi: React.FC<{
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: React.ReactNode;
  hint: string;
}> = ({ icon, tone, label, value, hint }) => (
  <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 rounded-2xl p-3.5 shadow-sm">
    <div className="flex items-center gap-2">
      <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${tone}`}>{icon}</span>
      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 truncate">{label}</span>
    </div>
    <div className="text-xl font-black text-slate-900 dark:text-white mt-2">{value}</div>
    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{hint}</div>
  </div>
);
