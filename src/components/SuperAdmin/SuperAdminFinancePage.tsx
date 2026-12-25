import React, { useState } from 'react';
import { CreditCard, Sliders, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SubscriptionManagement } from '../SubscriptionManagement';
import { SuperadminPlansStudio } from '../Subscription/SuperadminPlansStudio';
import AiBillingAdmin from '../Billing/AiBillingAdmin';

const TABS = [
  { id: 'subscriptions', label: 'الاشتراكات والباقات', icon: CreditCard },
  { id: 'plans', label: 'الخطط والأسعار والنقاط', icon: Sliders },
  { id: 'ai_billing', label: 'الذكاء الاصطناعي والمدفوعات', icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const SuperAdminFinancePage: React.FC = () => {
  const [tab, setTab] = useState<TabId>('subscriptions');
  return (
    <div className="space-y-4 text-right font-sans" dir="rtl">
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-1 text-sm font-black text-amber-300">
            <CreditCard className="h-4 w-4" /> المالية والمبيعات
          </div>
          <div className="flex-1" />
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn(
              'px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors',
              tab === t.id ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
            )}>
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <React.Suspense fallback={<div className="p-10 text-center text-slate-400">جارٍ التحميل…</div>}>
        {tab === 'subscriptions' && <SubscriptionManagement />}
        {tab === 'plans' && <SuperadminPlansStudio />}
        {tab === 'ai_billing' && <AiBillingAdmin />}
      </React.Suspense>
    </div>
  );
};