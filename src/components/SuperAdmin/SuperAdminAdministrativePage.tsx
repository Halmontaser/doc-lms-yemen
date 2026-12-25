import React, { useState } from 'react';
import { Sliders, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';

const FeatureControllerTab = React.lazy(() => import('./FeatureControllerTab').then((m) => ({ default: m.FeatureControllerTab })));
const AiOperationsTab = React.lazy(() => import('./AiOperationsTab').then((m) => ({ default: m.AiOperationsTab })));

const TABS = [
  { id: 'features', label: 'التحكم بالميزات والصلاحيات', icon: Sliders },
  { id: 'ai_ops', label: 'عمليات الذكاء الاصطناعي', icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const SuperAdminAdministrativePage: React.FC = () => {
  const [tab, setTab] = useState<TabId>('features');
  return (
    <div className="space-y-4 text-right font-sans" dir="rtl">
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-1 text-sm font-black text-cyan-300">
            <Sliders className="h-4 w-4" /> الإدارة والمنظومة
          </div>
          <div className="flex-1" />
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn(
              'px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors',
              tab === t.id ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40' : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
            )}>
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <React.Suspense fallback={<div className="p-10 text-center text-slate-400">جارٍ التحميل…</div>}>
        {tab === 'features' && <FeatureControllerTab />}
        {tab === 'ai_ops' && <AiOperationsTab />}
      </React.Suspense>
    </div>
  );
};