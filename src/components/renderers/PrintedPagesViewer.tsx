import React, { useState, useRef, useEffect } from 'react';
import { BookOpen, RotateCcw, Maximize2, Minimize2, Loader2, Zap } from 'lucide-react';
import { generatePrintedPagesUrl, CLOUDFLARE_PAGES_BASE } from '../../lib/utils';
import { EmptyState } from './EmptyState';
import { useContentToken } from '../../hooks/useContentToken';
import { getLessonOfflineStatus } from '../../services/unitOfflineManager';
import { isMobileApp } from '../../lib/mobileBridge';

// ─── Enhanced Printed Pages Viewer ────────────────────────────────
// Renders the interactive textbook pages inside a Cloudflare Pages iframe player
export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [iframeKey, setIframeKey] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const cfBase = customBuckets?.pages || customBuckets?.cloudflare || CLOUDFLARE_PAGES_BASE || 'https://courseviewer.lms-yemen.com';
  const token = useContentToken(data?.subject_code || data?.course_slug || data?.course);
  const rawUrl = generatePrintedPagesUrl(data, cfBase, token || undefined);

  const isPagesOffline = getLessonOfflineStatus(
    data?.course_slug || data?.subject_code || '',
    data?.unit_code || data?.unit_id || '',
    data?.lesson_code || data?.lesson_id || '',
    data?.start_page,
    data?.end_page
  ).hasPages;

  let url = rawUrl;
  if (url && isPagesOffline && !url.includes('offline=')) {
    url += (url.includes('?') ? '&' : '?') + 'offline=1';
  }

  useEffect(() => {
    if (!url) {
      setLoading(false);
      return;
    }
    setLoading(true);
    // Fail-safe timeout so slow networks never leave spinner permanently stuck
    const timer = setTimeout(() => setLoading(false), 12000);
    return () => clearTimeout(timer);
  }, [url, iframeKey]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (!url) {
    return <EmptyState icon={BookOpen} message="لا توجد صفحات للكتاب المدرسي لهذا الدرس" color="text-slate-400" />;
  }

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all select-none ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[420px] sm:min-h-[600px]'}`}
      dir="rtl"
    >
      {!isMobileApp() && (
      <div className="absolute top-4 right-4 z-30 bg-slate-900/90 px-3 py-1.5 rounded-xl text-slate-200 font-bold text-xs border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BookOpen size={14} className="text-emerald-400" />
          <span>الكتاب المدرسي</span>
        </div>
        {isPagesOffline && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-1">
            <Zap size={11} className="text-teal-400" />
            <span>صفحات أوفلاين 900px</span>
          </span>
        )}
        <div className="flex items-center gap-1 border-r border-white/10 pr-2 mr-1">
          <button
            onClick={() => { setLoading(true); setIframeKey(k => k + 1); }}
            className="p-1 bg-slate-950 hover:bg-slate-800 rounded border border-white/10 transition-colors text-slate-400 hover:text-white"
            title="إعادة تحميل"
          >
            <RotateCcw size={14} />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-1 bg-slate-950 hover:bg-slate-800 rounded border border-white/10 transition-colors text-cyan-400 hover:text-cyan-300"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      )}
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          <p className="text-xs font-bold text-slate-400">جاري تحميل صفحات الكتاب المطبوع...</p>
        </div>
      )}
      <iframe
        key={`${iframeKey}-${url}`}
        src={url}
        onLoad={() => setLoading(false)}
        className="w-full h-full border-none absolute inset-0"
        title="Printed Pages Reader"
        allowFullScreen
      />

      {/* MoE Official Textbook Copyright Banner */}
      <div className="absolute bottom-2 left-4 right-4 z-30 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-1.5 flex items-center justify-between text-[10px] text-slate-300 backdrop-blur-md shadow-lg pointer-events-none">
        <div className="flex items-center gap-1.5 font-bold text-slate-200">
          <span>🇾🇪</span>
          <span>© جميع حقوق المناهج والكتب المدرسية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية</span>
        </div>
        <span className="text-[9px] text-slate-400 font-medium hidden sm:inline">
          مستخرج من الكتاب المدرسي الرسمي المصرح به
        </span>
      </div>
    </div>
  );
}
