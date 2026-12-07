import React, { useState, useRef, useEffect } from 'react';
import {
  cleanUnitCode,
  cleanLessonCode,
  generateHtmlUrl,
  R2_COURSES_BASE,
} from '../../lib/utils';
import {
  Loader2,
  MonitorPlay,
  RefreshCw,
  Maximize2,
  Minimize2,
  Printer,
} from 'lucide-react';
import { HtmlLessonIframeViewer } from './HtmlLessonIframeViewer';
import { HtmlLessonViewer } from './HtmlLessonViewer';
import { isMobileApp } from '../../lib/mobileBridge';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { getCvMediaBlob } from '../../lib/courseviewerStorage';
import { emitCourseViewerAssetEvent } from '../../features/student-tracking/courseviewer2Bridge';
import { NoActivityAvailable } from './EmptyState';
import { GifLoader } from '../GifLoader';

export { HtmlLessonIframeViewer, HtmlLessonViewer };

export interface HtmlViewerProps {
  data?: any;
  customBuckets?: Record<string, string>;
  mode?: 'file' | 'view';
  onInteraction?: (action: string, detail: Record<string, unknown>) => void;
}

/**
 * HtmlViewer
 * Renders interactive lesson pages cleanly from offline cache or direct origin
 * without relying on any external proxy player or revealing system architecture.
 */
export function HtmlViewer({
  data,
  customBuckets = {},
  mode = 'file',
  onInteraction,
}: HtmlViewerProps) {
  const { isOnline } = useNetworkStatus();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offlineHtmlDoc, setOfflineHtmlDoc] = useState<string | null>(null);
  const [cacheChecked, setCacheChecked] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const s = (data?.subject_code || data?.course_slug || data?.course || '').trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id);
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id);

  // Track user engagement safely without causing re-render loops
  const onInteractionRef = useRef(onInteraction);
  onInteractionRef.current = onInteraction;
  const reportedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!cacheChecked) return;
    const reportKey = `${data?.lesson_code}_${mode}`;
    if (data?.lesson_code && reportedRef.current !== reportKey) {
      reportedRef.current = reportKey;
      emitCourseViewerAssetEvent({
        activityType: 'html_file',
        action: 'html_lesson_opened',
        subject: s,
        unit: u,
        lesson: l,
        isOfflinePlaying: Boolean(offlineHtmlDoc),
        metadata: { mode, lesson_title: data.lesson_name },
      });
      onInteractionRef.current?.('html_lesson_opened', {
        lesson_code: data.lesson_code,
        subject_code: data.subject_code,
        mode,
        isOfflinePlaying: Boolean(offlineHtmlDoc),
      });
    }
  }, [cacheChecked, data?.lesson_code, data?.subject_code, mode, offlineHtmlDoc, s, u, l, data?.lesson_name]);

  const isLocalDev =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local'));

  const pagesBase =
    customBuckets?.html ||
    customBuckets?.htmlBaseUrl ||
    customBuckets?.htmlbaseurl ||
    (isLocalDev ? '/courses' : R2_COURSES_BASE);

  const directUrl = data ? generateHtmlUrl(data, pagesBase) : '';

  const lessonKey = `${s}_${u}_${l}_${directUrl}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCacheChecked(false);
    setOfflineHtmlDoc(null);

    async function checkLocalHtml() {
      try {
        const candidateKeys = [
          directUrl,
          s && u && l ? `html/${s}/${u}/${l}` : '',
        ].filter(Boolean);

        for (const key of candidateKeys) {
          const cached = await getCvMediaBlob(key);
          if (cached) {
            const text = await cached.text();
            if (active && text.trim()) {
              setOfflineHtmlDoc(text);
              setCacheChecked(true);
              setLoading(false);
              return;
            }
          }
        }

        if (typeof caches !== 'undefined' && directUrl) {
          const match = await caches.match(directUrl);
          if (match) {
            const text = await match.text();
            if (active && text.trim()) {
              setOfflineHtmlDoc(text);
              setCacheChecked(true);
              setLoading(false);
              return;
            }
          }
        }
      } catch {
        // ignore storage errors
      }
      if (active) {
        setCacheChecked(true);
        if (!isOnline) setLoading(false);
      }
    }

    checkLocalHtml();
    return () => {
      active = false;
    };
  }, [lessonKey, directUrl, s, u, l, isOnline, iframeKey]);

  const hasFlag = Boolean(data?.lesson_html || data?.html_file_enabled || data?.html_url);

  if (!directUrl || !hasFlag) {
    return <NoActivityAvailable />;
  }

  if (cacheChecked && !offlineHtmlDoc && !isOnline) {
    return <NoActivityAvailable offlineBlocked />;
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
        <div className="h-11 bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
          <div className="flex items-center gap-2 text-cyan-400 font-bold">
            <MonitorPlay size={16} />
            <span className="hidden sm:inline">الدرس التفاعلي</span>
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

      {/* ── Main Iframe Container ── */}
      <div className="flex-1 w-full h-full relative bg-white">
        {loading && (
          <GifLoader
            overlay
            size="lg"
            dark
            label="جاري تحميل الدرس التفاعلي..."
            className="z-10 bg-slate-950"
          />
        )}

        {offlineHtmlDoc ? (
          <iframe
            key={`${iframeKey}_offline_${lessonKey}_${isOnline ? 'on' : 'off'}`}
            srcDoc={(() => {
              let html = offlineHtmlDoc;
              const storageShim = `<script>(function(){var mk=function(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}};try{window.localStorage}catch(e){try{Object.defineProperty(window,'localStorage',{configurable:true,value:mk()})}catch(_){}}try{window.sessionStorage}catch(e){try{Object.defineProperty(window,'sessionStorage',{configurable:true,value:mk()})}catch(_){}}})();</script>`;
              const injectTags: string[] = [storageShim];
              if (isOnline && directUrl && !/<base\b/i.test(html)) {
                const resolvedDirect = typeof window !== 'undefined' && window.location?.href
                  ? (() => { try { return new URL(directUrl, window.location.href).href; } catch { return directUrl; } })()
                  : directUrl;
                const slashIdx = resolvedDirect.lastIndexOf('/');
                const dir = slashIdx >= 0 ? resolvedDirect.slice(0, slashIdx + 1).replace(/["<>]/g, '') : '';
                if (dir) {
                  injectTags.unshift(`<base href="${dir}" />`);
                }
              }
              const headBlock = injectTags.join('\n');
              if (/<head\b[^>]*>/i.test(html)) {
                return html.replace(/<head\b[^>]*>/i, (m) => `${m}\n${headBlock}`);
              }
              if (/^\s*<!doctype\b[^>]*>/i.test(html)) {
                return html.replace(/^\s*<!doctype\b[^>]*>/i, (m) => `${m}\n${headBlock}`);
              }
              if (/<html\b[^>]*>/i.test(html)) {
                return html.replace(/<html\b[^>]*>/i, (m) => `${m}\n${headBlock}`);
              }
              return `${headBlock}\n${html}`;
            })()}
            title="الدرس التفاعلي"
            onLoad={() => setLoading(false)}
            className="w-full h-full min-h-[calc(100vh-185px)] border-none m-0 p-0 block bg-white"
            allowFullScreen
            sandbox="allow-scripts allow-forms allow-popups"
          />
        ) : (
          <iframe
            key={`${iframeKey}_direct_${directUrl}`}
            src={directUrl}
            title="الدرس التفاعلي"
            onLoad={() => setLoading(false)}
            onError={() => setLoading(false)}
            className="w-full h-full min-h-[calc(100vh-185px)] border-none m-0 p-0 block bg-white"
            allowFullScreen
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          />
        )}
      </div>
    </div>
  );
}
