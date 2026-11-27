import React, { useState, useRef, useEffect } from 'react';
import {
  cleanUnitCode,
  cleanLessonCode,
  COURSE_FOLDERS,
  generateHtmlUrl,
  R2_COURSES_BASE,
} from '../../lib/utils';
import {
  Loader2,
  MonitorPlay,
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { isMobileApp } from '../../lib/mobileBridge';

export interface HtmlViewerProps {
  data?: any;
  customBuckets?: Record<string, string>;
  mode?: 'file' | 'view';
  onInteraction?: (action: string, detail: Record<string, unknown>) => void;
}

export function HtmlLessonIframeViewer({
  data,
  customBuckets = {},
  mode = 'file',
  onInteraction,
}: HtmlViewerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);

  const s = data?.subject_code;
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const folder = data?.htmlfolder || (s ? COURSE_FOLDERS[s] : undefined) || s;

  // Track user engagement
  useEffect(() => {
    if (onInteraction && data?.lesson_code) {
      onInteraction('html_lesson_opened', {
        lesson_code: data.lesson_code,
        subject_code: data.subject_code,
        mode: 'file',
      });
    }
  }, [data?.lesson_code, onInteraction]);

  // Resolve direct HTML URL
  const isLocalDev = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );
  const pagesBase =
    customBuckets.html ||
    customBuckets.htmlBaseUrl ||
    customBuckets.htmlbaseurl ||
    (isLocalDev ? '/courses' : R2_COURSES_BASE);

  const targetUrl = data ? generateHtmlUrl(data, pagesBase) : '';

  if (!targetUrl || (!data?.lesson_html && !data?.html_file_enabled)) {
    return (
      <div
        className="w-full flex-1 flex flex-col items-center justify-center p-12 text-center bg-slate-950 min-h-[450px]"
        dir="rtl"
      >
        <MonitorPlay size={48} className="text-slate-500 mb-3" />
        <h3 className="text-base font-bold text-slate-300">
          لا توجد صفحة درس تفاعلية لهذا الدرس
        </h3>
      </div>
    );
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleReload = () => {
    setLoading(true);
    setIframeKey((prev) => prev + 1);
  };

  const handlePrint = () => {
    const iframe = containerRef.current?.querySelector('iframe');
    iframe?.contentWindow?.print();
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[calc(100vh-140px)] bg-slate-950 text-slate-100 flex flex-col overflow-hidden relative"
      dir="rtl"
    >
      {/* ── Top Bar Controls (hidden on mobile app shell) ── */}
      {!isMobileApp() && (
        <div className="h-11 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
          <div className="flex items-center gap-2 text-cyan-400 font-bold">
            <MonitorPlay size={16} />
            <span>الدرس التفاعلي HTML (ملف تفاعلي مباشر)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReload}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="إعادة التحميل"
            >
              <RefreshCw size={14} />
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="طباعة الصفحة"
            >
              <Printer size={14} />
            </button>

            {targetUrl && (
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center"
                title="فتح في نافذة مستقلة"
              >
                <ExternalLink size={14} />
              </a>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="ملء الشاشة"
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>
      )}

      {/* ── Main Direct Iframe Container ── */}
      <div className="flex-1 w-full h-full relative bg-white">
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
            <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
            <div className="text-sm font-bold text-slate-200">
              جاري تحميل الدرس التفاعلي...
            </div>
          </div>
        )}

        <iframe
          key={iframeKey}
          src={targetUrl}
          title="Interactive HTML Lesson"
          onLoad={() => setLoading(false)}
          onError={() => setLoading(false)}
          className={`w-full h-full ${isMobileApp() ? 'min-h-[calc(100dvh-60px)]' : 'min-h-[calc(100vh-185px)]'} border-none m-0 p-0 block bg-white`}
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        />
      </div>
    </div>
  );
}

export { HtmlLessonIframeViewer as HtmlViewer };
