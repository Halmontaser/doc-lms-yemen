import React, { useRef, useState } from 'react';
import { BookOpen, Maximize2, Minimize2 } from 'lucide-react';
import { cleanUnitCode, cleanLessonCode } from '../../lib/utils';
import { NoActivityAvailable } from './EmptyState';
import { LocalPrintedPagesPlayer } from '../../modules/local-players/LocalPrintedPagesPlayer';
import { isMobileApp } from '../../lib/mobileBridge';

// ─── Local Printed Pages Viewer ───────────────────────────────────
// Renders textbook pages directly inside the independent local player module
export function PrintedPagesViewer({ data }: { data: any; customBuckets?: Record<string, string> }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const s = (data?.subject_code || data?.course_slug || data?.course || '').trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id || '');
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id || '');
  const hasPageRange =
    data?.start_page !== undefined &&
    data?.start_page !== null &&
    String(data.start_page).trim() !== '';

  const startPage = Math.max(0, Math.trunc(Number(data?.start_page ?? 1)));
  const endPage = Math.max(startPage, Math.trunc(Number(data?.end_page ?? startPage)));

  if (!s || !u || !l || !hasPageRange) {
    return <NoActivityAvailable />;
  }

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

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all select-none ${
        isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[420px] sm:min-h-[600px]'
      }`}
      dir="rtl"
    >
      {!isMobileApp() && (
        <div className="absolute top-3 left-3 z-30 bg-slate-900/90 px-3 py-1.5 rounded-xl text-slate-200 font-bold text-xs border border-white/10 flex items-center gap-2.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <BookOpen size={14} className="text-emerald-400" />
            <span>صفحات الكتاب المدرسي</span>
          </div>
          <button
            onClick={toggleFullscreen}
            className="p-1 bg-slate-950 hover:bg-slate-800 rounded border border-white/10 transition-colors text-cyan-400 hover:text-cyan-300"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      )}

      <div className="flex-1 w-full h-full">
        <LocalPrintedPagesPlayer
          subject={s}
          unit={u}
          lesson={l}
          startPage={startPage}
          endPage={endPage}
        />
      </div>

      {/* MoE Official Textbook Copyright Banner */}
      <div className="bg-slate-900/95 border-t border-white/10 px-3 py-1.5 flex items-center justify-between text-[10px] text-slate-300 shrink-0 pointer-events-none">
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
