import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { NoActivityAvailable } from './EmptyState';

// ─── Content Reader ───────────────────────────────────────────────
export function ContentReader({ pages, data, customBuckets = {} }: { pages: any[]; data: any; customBuckets?: Record<string, string> }) {
  const { isOnline } = useNetworkStatus();
  const [viewType, setViewType] = useState<'content' | 'gallery'>('content');

  if (!isOnline) {
    return <NoActivityAvailable offlineBlocked />;
  }

  if (!data?.subject_code || !data?.unit_code || !data?.lesson_code) {
    return <NoActivityAvailable />;
  }

  const contentUrl = `/api/content-html?subject=${encodeURIComponent(data?.subject_code || '')}&unit=${encodeURIComponent(data?.unit_code || '')}&lesson=${encodeURIComponent(data?.lesson_code || '')}&bucket=${encodeURIComponent(customBuckets.images || '')}`;
  const galleryUrl = `/pages/${encodeURIComponent(data?.subject_code || '')}/${encodeURIComponent(data?.unit_code || '')}/${encodeURIComponent(data?.lesson_code || '')}/`;

  return (
    <div className="w-full h-full min-h-full flex flex-col bg-slate-950 border-0 overflow-hidden" dir="rtl">
      <div className="h-10 bg-slate-900/90 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
        <div className="flex items-center gap-2">
          <BookOpen size={16} className="text-emerald-400" />
          <span>محتوى ومعرض الدرس</span>
        </div>
        <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setViewType('content')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${viewType === 'content' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
          >
            المحتوى المنسق
          </button>
          <button
            onClick={() => setViewType('gallery')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${viewType === 'gallery' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
          >
            معرض الصور
          </button>
        </div>
      </div>
      <div className="flex-1 w-full h-full relative bg-slate-950">
        <iframe src={viewType === 'content' ? contentUrl : galleryUrl} className="w-full h-full border-0" title="Content Reader" />
      </div>
    </div>
  );
}
