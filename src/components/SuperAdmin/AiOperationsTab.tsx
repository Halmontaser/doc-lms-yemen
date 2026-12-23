import React, { useEffect, useState } from 'react';
import { Sparkles, Ticket, Database, Cpu, Plus, Copy, Check, RefreshCw } from 'lucide-react';
import { aiClient } from '../../services/aiClient';
import { copyTextToClipboard } from '../../lib/clipboard';

export const AiOperationsTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<{
    chunksCount: number;
    jobsCount: number;
    vouchersTotal: number;
    vouchersRedeemed: number;
    buildRuns: any[];
    recentVouchers: any[];
    feedbackSummary?: {
      total: number;
      helpful: number;
      too_hard: number;
      too_easy: number;
      inaccurate: number;
    };
  }>({
    chunksCount: 0,
    jobsCount: 0,
    vouchersTotal: 0,
    vouchersRedeemed: 0,
    buildRuns: [],
    recentVouchers: [],
    feedbackSummary: { total: 0, helpful: 0, too_hard: 0, too_easy: 0, inaccurate: 0 },
  });

  const [count, setCount] = useState(5);
  const [credits, setCredits] = useState(100);
  const [prefix, setPrefix] = useState('LMS-AI');
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await aiClient.getAdminOverview();
      if (res.ok && res.data) {
        setOverview(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleGenerateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      const res = await aiClient.createAdminVouchers({ count, credits, prefix });
      if (res.ok && Array.isArray(res.data?.vouchers)) {
        setNotice(`تم إصدار ${res.data.vouchers.length} قسيمة ذكاء اصطناعي بقيمة ${credits} نقطة لكل قسيمة ✅`);
        await loadOverview();
      } else {
        setNotice(res.data?.error || 'تعذر إصدار القسائم حالياً.');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = (code: string) => {
    copyTextToClipboard(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            مقاطع المناهج المفهرسة
          </div>
          <div className="text-2xl font-black text-white">{overview.chunksCount.toLocaleString('ar-EG')}</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            مهام التوليد المنفذة
          </div>
          <div className="text-2xl font-black text-white">{overview.jobsCount.toLocaleString('ar-EG')}</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5 text-amber-400" />
            أحدث قسائم الذكاء المصدرة
          </div>
          <div className="text-2xl font-black text-white">{overview.vouchersTotal}</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            القسائم المفعّلة
          </div>
          <div className="text-2xl font-black text-emerald-400">{overview.vouchersRedeemed}</div>
        </div>
      </div>

      {/* Voucher Generator Form */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Ticket className="w-4 h-4 text-amber-400" />
            إصدار دفعة قسائم رصيد الذكاء الاصطناعي (AI Credit Vouchers)
          </h3>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            تحديث
          </button>
        </div>

        <form onSubmit={handleGenerateVouchers} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">عدد القسائم (1-50)</label>
            <input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">النقاط لكل قسيمة</label>
            <input
              type="number"
              min={1}
              max={5000}
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">بادئة الرمز</label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'جاري الإصدار...' : 'إصدار القسائم'}
          </button>
        </form>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-bold">
            {notice}
          </div>
        )}
      </div>

      {/* K-12 Student Feedback Telemetry */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black text-white">مؤشرات جودة وتكيّف ردود المعلم الذكي (K–12 Feedback)</h4>
          <span className="text-[11px] text-slate-400">
            الإجمالي: {Number(overview.feedbackSummary?.total ?? 0).toLocaleString('ar-EG')}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="text-[10px] text-emerald-300 font-bold">مفيد 👍</div>
            <div className="text-lg font-black text-white mt-0.5">{Number(overview.feedbackSummary?.helpful ?? 0).toLocaleString('ar-EG')}</div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
            <div className="text-[10px] text-amber-300 font-bold">صعب جداً (معايرة لتمهيدي)</div>
            <div className="text-lg font-black text-white mt-0.5">{Number(overview.feedbackSummary?.too_hard ?? 0).toLocaleString('ar-EG')}</div>
          </div>
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20">
            <div className="text-[10px] text-cyan-300 font-bold">سهل جداً (معايرة لمتقدم)</div>
            <div className="text-lg font-black text-white mt-0.5">{Number(overview.feedbackSummary?.too_easy ?? 0).toLocaleString('ar-EG')}</div>
          </div>
          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20">
            <div className="text-[10px] text-rose-300 font-bold">غير دقيق / بلاغ</div>
            <div className="text-lg font-black text-white mt-0.5">{Number(overview.feedbackSummary?.inaccurate ?? 0).toLocaleString('ar-EG')}</div>
          </div>
        </div>
      </div>

      {/* Recent Vouchers & Build Runs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
          <h4 className="text-xs font-black text-white">أحدث قسائم الذكاء الاصطناعي</h4>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {overview.recentVouchers.map((v) => (
              <div key={v.id || v.code} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <code className="font-mono font-bold text-amber-300" dir="ltr">{v.code}</code>
                  <span className="text-slate-400">({v.credits} نقطة)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${v.is_redeemed ? 'bg-slate-800 text-slate-400' : 'bg-emerald-500/15 text-emerald-300'}`}>
                    {v.is_redeemed ? 'مستخدمة' : 'متاحة'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(v.code)}
                    className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
                    title="نسخ الرمز"
                  >
                    {copiedCode === v.code ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
          <h4 className="text-xs font-black text-white">سجل فهرسة المناهج (`curriculum_build_runs`)</h4>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {overview.buildRuns.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد عمليات فهرسة مسجلة بعد.</p>
            ) : (
              overview.buildRuns.map((run) => (
                <div key={run.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
                  <div>
                    <div className="font-bold text-slate-200">{run.course_slug || 'كامل المنهج'}</div>
                    <div className="text-[10px] text-slate-400">مقاطع مكتوبة: {run.chunks_written ?? 0}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${run.status === 'succeeded' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                    {run.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
