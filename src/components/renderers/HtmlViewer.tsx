import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  cleanUnitCode,
  cleanLessonCode,
  COURSE_FOLDERS,
  generateHtmlUrl,
  generateCloudflareHtmlViewerUrl,
  R2_COURSES_BASE,
  CLOUDFLARE_PAGES_BASE,
} from '../../lib/utils';
import {
  Loader2,
  MonitorPlay,
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  Printer,
  Cloud,
  FileCode,
} from 'lucide-react';
import { HtmlLessonIframeViewer } from './HtmlLessonIframeViewer';
import { HtmlLessonViewer } from './HtmlLessonViewer';

export { HtmlLessonIframeViewer, HtmlLessonViewer };

export interface HtmlViewerProps {
  data?: any;
  customBuckets?: Record<string, string>;
  mode?: 'file' | 'view';
  onInteraction?: (action: string, detail: Record<string, unknown>) => void;
}

/**
 * HtmlViewer
 * Adapted directly from courseviewer's HtmlLessonIframeViewer & HtmlLessonViewer.
 * Provides instantaneous loading with a seamless toggle between Direct File and Cloudflare Pages.
 */
export function HtmlViewer({
  data,
  customBuckets = {},
  mode = 'file',
  onInteraction,
}: HtmlViewerProps) {
  const [activeEngine, setActiveEngine] = useState<'direct' | 'cloudflare'>(
    mode === 'view' ? 'cloudflare' : 'direct'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);

  const s = data?.subject_code;
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const folder = data?.htmlfolder || (s ? COURSE_FOLDERS[s] : undefined) || s;

  // Track user engagement safely without causing re-render loops
  const onInteractionRef = useRef(onInteraction);
  onInteractionRef.current = onInteraction;
  const reportedRef = useRef<string | null>(null);

  useEffect(() => {
    const reportKey = `${data?.lesson_code}_${activeEngine}`;
    if (data?.lesson_code && reportedRef.current !== reportKey) {
      reportedRef.current = reportKey;
      onInteractionRef.current?.('html_lesson_opened', {
        lesson_code: data.lesson_code,
        subject_code: data.subject_code,
        engine: activeEngine,
      });
    }
  }, [data?.lesson_code, data?.subject_code, activeEngine]);

  // Direct HTML URL
  const isLocalDev = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.endsWith('.local')
  );
  
  const pagesBase =
    customBuckets?.html ||
    customBuckets?.htmlBaseUrl ||
    customBuckets?.htmlbaseurl ||
    (isLocalDev ? '/courses' : R2_COURSES_BASE);

  let directUrl = '';
  if (data?.lesson_html) {
    if (data.lesson_html.startsWith('http://') || data.lesson_html.startsWith('https://')) {
      directUrl = data.lesson_html;
    } else {
      const cleanPath = data.lesson_html.replace(/^\/?(courses\/|course\/)/i, '').replace(/^\/+/, '');
      directUrl = `${pagesBase.replace(/\/$/, '')}/${cleanPath}`;
    }
  } else if (data) {
    directUrl = generateHtmlUrl(data, pagesBase);
  }

  // Cloudflare Pages Player URL
  const cfPagesBase =
    customBuckets?.html ||
    customBuckets?.pages ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CLOUDFLARE_PAGES_URL) ||
    CLOUDFLARE_PAGES_BASE;

  const cloudflareUrl = data
    ? generateCloudflareHtmlViewerUrl(data, cfPagesBase) || `${cfPagesBase}/html`
    : '';

  const currentUrl = activeEngine === 'cloudflare' ? cloudflareUrl : directUrl;

  // Reset loading whenever lesson changes
  const lessonKey = `${data?.subject_code}_${data?.unit_code}_${data?.lesson_code}`;
  useEffect(() => {
    setLoading(true);
  }, [lessonKey]);

  if (!s && !data?.lesson_html) {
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
      {/* ── Top Bar Controls ── */}
      <div className="h-11 bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
        <div className="flex items-center gap-2 text-cyan-400 font-bold">
          <MonitorPlay size={16} />
          <span className="hidden sm:inline">الدرس التفاعلي HTML</span>

          {/* Engine Selector Toggle */}
          <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 text-[11px] mr-2">
            <button
              type="button"
              onClick={() => {
                setActiveEngine('direct');
                setLoading(true);
              }}
              className={`px-2 py-0.5 rounded-md transition-all flex items-center gap-1 ${
                activeEngine === 'direct'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="عرض ملف HTML المباشر"
            >
              <FileCode size={12} />
              <span>مباشر</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveEngine('cloudflare');
                setLoading(true);
              }}
              className={`px-2 py-0.5 rounded-md transition-all flex items-center gap-1 ${
                activeEngine === 'cloudflare'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="المشغل السحابي Cloudflare Pages"
            >
              <Cloud size={12} />
              <span>سحابي</span>
            </button>
          </div>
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

          {currentUrl && (
            <a
              href={currentUrl}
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

      {/* ── Main Iframe Container ── */}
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
          key={`${iframeKey}_${activeEngine}_${currentUrl}`}
          src={currentUrl}
          title="Interactive HTML Lesson"
          onLoad={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            if (activeEngine === 'direct' && cloudflareUrl) {
              setActiveEngine('cloudflare');
            }
          }}
          className="w-full h-full min-h-[calc(100vh-185px)] border-none m-0 p-0 block bg-white"
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        />
      </div>
    </div>
  );
}
