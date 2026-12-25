import { useEffect, useState } from 'react';
import { Wallet, KeyRound, RefreshCw, Plus, Check } from 'lucide-react';
import { aiClient } from '../../services/aiClient';

const fmtUsd = (micro: number) => '$' + ((micro || 0) / 1e6).toFixed(2);

export default function AiBillingAdmin() {
  const [tab, setTab] = useState<'accounts' | 'payments'>('accounts');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [ledger, setLedger] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = async () => {
    const [a, p, pk, o] = await Promise.all([
      aiClient.listServiceAccounts(),
      aiClient.listPaymentProviders(),
      aiClient.listCreditPackages(),
      aiClient.listPaymentOrders('pending'),
    ]);
    if (a.ok) setAccounts(a.data || []);
    if (p.ok) setProviders(p.data || []);
    if (pk.ok) setPackages(pk.data || []);
    if (o.ok) setOrders(o.data || []);
  };

  useEffect(() => { reload(); }, []);

  const selectAccount = async (acc: any) => {
    setSelected(acc);
    const r = await aiClient.listServiceLedger(acc.id);
    if (r.ok) setLedger(r.data || []);
  };

  const createAccount = async () => {
    if (!name.trim()) return;
    setBusy(true); setMsg('');
    const r = await aiClient.createServiceAccount({ name: name.trim(), provider: 'deepseek' });
    setBusy(false);
    if (r.ok) { setName(''); setMsg('تم إنشاء الحساب'); await reload(); }
    else setMsg(r.data?.error || 'فشل الإنشاء');
  };

  const confirmOrder = async (id: string) => {
    setBusy(true);
    const r = await aiClient.confirmPaymentOrder(id);
    setBusy(false);
    setMsg(r.ok ? 'تم تأكيد الدفع ومنح الرصيد' : (r.data?.error || r.data?.reason || 'فشل التأكيد'));
    await reload();
  };

  const setProvider = async (p: any, enabled: boolean) => {
    const r = await aiClient.savePaymentProvider({ code: p.code, name: p.name, enabled, isSandbox: p.is_sandbox });
    if (r.ok) await reload();
  };

  const addPackage = async () => {
    const r = await aiClient.saveCreditPackage({ kind: 'credit', name: 'باقة جديدة', amount: 100, priceUsdMicros: 500000, currency: 'YER' });
    if (r.ok) await reload();
  };

  return (
    <div className="space-y-4 p-4 text-slate-100" dir="rtl">
      <div className="flex gap-2">
        <button onClick={() => setTab('accounts')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === 'accounts' ? 'bg-cyan-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>حسابات الخدمات</button>
        <button onClick={() => setTab('payments')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === 'payments' ? 'bg-cyan-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>المدفوعات</button>
        <button onClick={reload} className="ml-auto rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700" aria-label="تحديث"><RefreshCw className="h-4 w-4" /></button>
      </div>
      {msg && <p className="rounded-lg bg-slate-800 p-2 text-sm text-amber-300">{msg}</p>}

      {tab === 'accounts' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
            <h4 className="mb-3 flex items-center gap-2 font-bold"><Wallet className="h-4 w-4 text-amber-400" /> حسابات الخدمات</h4>
            <div className="mb-3 flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الحساب" className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm" />
              <button onClick={createAccount} disabled={busy} className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-900"><Plus className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2">
              {accounts.map((a) => (
                <button key={a.id} onClick={() => selectAccount(a)} className={`w-full rounded-lg border p-3 text-right ${selected?.id === a.id ? 'border-amber-400 bg-slate-800' : 'border-slate-700 bg-slate-800/40'}`}>
                  <div className="text-sm font-semibold">{a.name} <span className="text-xs text-slate-400">({a.provider})</span></div>
                  <div className="mt-1 text-xs text-slate-400">رصيد: <span className="text-amber-300">{a.balance_credits} ⚡</span> · نقاط: <span className="text-cyan-300">{a.balance_points} 💎</span></div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
            <h4 className="mb-3 font-bold">تفاصيل الحساب المحدد</h4>
            {selected ? (
              <div className="space-y-3 text-sm">
                <p className="text-slate-300">اسم الحساب: <span className="text-slate-100">{selected.name}</span></p>
                <p className="text-slate-300">معرّف الحساب: <span className="font-mono text-xs text-cyan-300" dir="ltr">{selected.id}</span></p>
                <KeyRow serviceAccountId={selected.id} />
                <p className="text-slate-400">سجل العمليات (آخر {ledger.length}):</p>
                <div className="max-h-48 space-y-1 overflow-auto">
                  {ledger.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded bg-slate-800/60 px-2 py-1 text-xs">
                      <span className={r.direction === 'buy' ? 'text-emerald-300' : 'text-amber-300'}>{r.direction === 'buy' ? 'شراء' : 'بيع'} {r.unit === 'point' ? '💎' : '⚡'} {r.credits}</span>
                      <span className="text-slate-400">{fmtUsd(r.amount_usd_micros)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : <p className="text-sm text-slate-400">اختر حساباً لعرض التفاصيل.</p>}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
            <h4 className="mb-3 font-bold">مزوّدو الدفع</h4>
            <div className="space-y-2">
              {providers.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2 text-sm">
                  <span className="font-semibold">{p.name} <span className="text-xs text-slate-400">({p.code}{p.hasSecret ? ' · 🔑' : ''})</span></span>
                  <button onClick={() => setProvider(p, !p.enabled)} className={`rounded px-2 py-1 text-xs font-semibold ${p.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'}`}>{p.enabled ? 'مفعّل' : 'معطّل'}</button>
                </div>
              ))}
              {providers.length === 0 && <p className="text-xs text-slate-400">لا يوجد مزوّدون. فعّل المزوّد وأدخل السر عبر PUT /api/payments/providers.</p>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-bold">طلبات بانتظار التأكيد</h4>
              <button onClick={addPackage} className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-300"><Plus className="h-3 w-3" /> باقة</button>
            </div>
            <div className="space-y-2">
              {orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2 text-xs">
                  <span className="text-slate-300">{o.kind === 'point' ? '💎' : '⚡'} {o.amount} · {fmtUsd(o.price_usd_micros)}</span>
                  <button onClick={() => confirmOrder(o.id)} disabled={busy} className="rounded bg-emerald-500 px-2 py-1 font-semibold text-slate-900"><Check className="h-3 w-3" /></button>
                </div>
              ))}
              {orders.length === 0 && <p className="text-xs text-slate-400">لا توجد طلبات معلّقة.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KeyRow({ serviceAccountId }: { serviceAccountId: string }) {
  const [key, setKey] = useState('');
  const [hint, setHint] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!key.trim()) return;
    setSaving(true);
    const r = await aiClient.setServiceProviderKey({ serviceAccountId, provider: 'deepseek', apiKey: key.trim() });
    setSaving(false);
    if (r.ok) { setHint(r.data?.keyHint || ''); setKey(''); }
  };
  return (
    <div className="space-y-1">
      <p className="text-slate-300">مفتاح مزوّد الذكاء (DeepSeek/OpenAI) — يُخزَّن مشفَّراً:</p>
      <div className="flex gap-2">
        <input value={key} onChange={(e) => setKey(e.target.value)} type="password" placeholder="sk-…" className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm" dir="ltr" />
        <button onClick={save} disabled={saving} className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-900"><KeyRound className="h-4 w-4" /></button>
      </div>
      {hint && <p className="text-xs text-emerald-300">تم الحفظ (آخر 4: {hint})</p>}
    </div>
  );
}