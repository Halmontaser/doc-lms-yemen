import { useEffect, useState } from 'react';
import { X, Wallet, Loader2, CheckCircle2 } from 'lucide-react';
import { aiClient } from '../../services/aiClient';

interface Pkg { id: string; kind: 'credit' | 'point'; name: string; amount: number; price_usd_micros: number; currency: string; }

const fmtUsd = (micro: number) => '$' + (micro / 1e6).toFixed(2);

export default function BuyCreditsModal({ onClose, onBalanceChanged }: { onClose: () => void; onBalanceChanged?: (balance: number) => void }) {
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    aiClient.listCreditPackages().then((res) => {
      if (res.ok) setPackages(res.data || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const buy = async (pkg: Pkg) => {
    setBusy(true); setErr('');
    try {
      const res = await aiClient.createPaymentOrder(pkg.id);
      if (res.ok && res.data?.order) setOrder({ ...res.data.order, instructions: res.data.checkout?.instructions });
      else setErr(res.data?.error || 'تعذر إنشاء الطلب');
    } catch { setErr('تعذر إنشاء الطلب'); }
    finally { setBusy(false); }
  };

  const refreshBalance = async () => {
    const res = await aiClient.fetchCredits();
    if (res.ok && typeof res.data?.balance === 'number') { onBalanceChanged?.(res.data.balance); }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" dir="rtl" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-bold"><Wallet className="h-5 w-5 text-amber-400" /> شراء رصيد ونقاط</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100" aria-label="إغلاق"><X className="h-5 w-5" /></button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> جارٍ تحميل الباقات…</div>
        ) : order ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-emerald-300"><CheckCircle2 className="h-5 w-5" /> تم إنشاء الطلب بنجاح</div>
            <p className="text-sm text-slate-300">رقم الطلب: <span className="font-mono text-xs text-cyan-300" dir="ltr">{order.id}</span></p>
            <div className="rounded-lg bg-slate-800 p-3 text-sm leading-relaxed text-slate-200">{order.instructions || 'حوّل المبلغ عبر كاش بلس ثم سيُفعَّل رصيدك بعد التأكيد.'}</div>
            <p className="text-xs text-slate-400">المبلغ: {fmtUsd(order.price_usd_micros || 0)} (يُدفع بالريال اليمني حسب سعر الصرف)</p>
            <button onClick={refreshBalance} className="w-full rounded-lg bg-cyan-500 py-2 font-semibold text-slate-900 hover:bg-cyan-400">تم الدفع — تحقق من رصيدي</button>
            <button onClick={() => setOrder(null)} className="w-full rounded-lg border border-slate-700 py-2 text-slate-300 hover:bg-slate-800">العودة للباقات</button>
          </div>
        ) : (
          <>
            {err && <p className="mb-2 rounded-lg bg-rose-500/10 p-2 text-sm text-rose-300">{err}</p>}
            <div className="grid grid-cols-2 gap-3">
              {packages.map((p) => (
                <button key={p.id} disabled={busy} onClick={() => buy(p)} className="rounded-xl border border-slate-700 bg-slate-800/60 p-3 text-right transition hover:border-amber-400/50 hover:bg-slate-800 disabled:opacity-50">
                  <div className="text-sm font-semibold text-slate-100">{p.name}</div>
                  <div className="mt-1 text-xs text-amber-300">{p.kind === 'credit' ? '⚡ رصيد AI' : '💎 نقاط'}</div>
                  <div className="mt-2 text-xs text-slate-400">{fmtUsd(p.price_usd_micros)}</div>
                </button>
              ))}
            </div>
            {packages.length === 0 && !loading && <p className="py-6 text-center text-sm text-slate-400">لا توجد باقات متاحة حالياً.</p>}
          </>
        )}
      </div>
    </div>
  );
}