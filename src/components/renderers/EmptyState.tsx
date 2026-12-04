import React from 'react';
import { BookOpen, WifiOff } from 'lucide-react';

export function EmptyState({ icon: Icon, message, color = "text-slate-400" }: { icon: any; message: string; color?: string }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[450px] text-center space-y-4" dir="rtl">
      <Icon size={52} className={color} />
      <p className="text-lg font-bold text-slate-300">{message}</p>
    </div>
  );
}

export function NoActivityAvailable({
  message = 'لا يوجد نشاط متاح حالياً',
  subtitle = 'لا يتوفر محتوى لهذا النشاط في الوقت الحالي.',
  offlineBlocked = false,
}: {
  message?: string;
  subtitle?: string;
  offlineBlocked?: boolean;
}) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[420px] text-center space-y-4 bg-slate-950" dir="rtl">
      <div className={`w-20 h-20 rounded-3xl flex items-center justify-center border shadow-xl ${
        offlineBlocked
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          : 'bg-slate-900 border-white/10 text-slate-400'
      }`}>
        {offlineBlocked ? <WifiOff size={38} /> : <BookOpen size={38} />}
      </div>
      <h3 className="text-lg font-black text-white">{message}</h3>
      <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">{subtitle}</p>
    </div>
  );
}

export function PlaceholderSection({ icon: Icon, title, message, color }: { icon: any; title: string; message: string; color: string }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[450px] text-center space-y-4" dir="rtl">
      <div className={"w-24 h-24 rounded-3xl flex items-center justify-center bg-slate-800/80 border border-white/10 shadow-xl " + color}>
        <Icon size={48} />
      </div>
      <h2 className="text-xl font-black text-white">{title}</h2>
      <p className="text-slate-400 text-sm max-w-md">{message}</p>
    </div>
  );
}
