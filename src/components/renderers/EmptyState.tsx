import React from 'react';

export function EmptyState({ icon: Icon, message, color = "text-slate-400" }: { icon: any; message: string; color?: string }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[450px] text-center space-y-4">
      <Icon size={52} className={color} />
      <p className="text-lg font-bold text-slate-400">{message}</p>
    </div>
  );
}

export function PlaceholderSection({ icon: Icon, title, message, color }: { icon: any; title: string; message: string; color: string }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[450px] text-center space-y-4">
      <div className={"w-24 h-24 rounded-3xl flex items-center justify-center bg-slate-800/80 border border-white/10 shadow-xl " + color}>
        <Icon size={48} />
      </div>
      <h2 className="text-xl font-black text-white">{title}</h2>
      <p className="text-slate-400 text-sm max-w-md">{message}</p>
    </div>
  );
}
