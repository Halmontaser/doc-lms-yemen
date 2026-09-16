import React, { useState, useEffect, useRef } from 'react';
import { Monitor, RotateCcw, Maximize2, Minimize2, Loader2 } from 'lucide-react';
import { resolveValidHtmlUrl, generateHtmlUrl } from '../../lib/utils';
import { EmptyState } from './EmptyState';

// ─── Interactive HTML Viewer ──────────────────────────────────────
// Renders local interactive HTML lessons from public/courses/ with async URL probing
// Probes all naming candidates ({folder}_u{N}l{M}.html, {folder}u{N}l{M}.html, etc.)
// and validates real HTML content before rendering to avoid SPA fallback pages.
export function HtmlViewer({ data, customBuckets = {}, mode = 'file' }: { data: any; customBuckets?: Record<string, string>; mode?: 'file' | 'view' }) {
  const [loading, setLoading] = useState(true);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [probing, setProbing] = useState(true);
  const [iframeKey, setIframeKey] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Resolve the actual HTML URL by probing all candidate paths in public/courses/
  useEffect(() => {
    if (!data) {
      setResolvedUrl(null);
      setProbing(false);
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    setProbing(true);
    setLoading(true);

    const customBase = (
      customBuckets.html ||
      customBuckets.htmlBaseUrl ||
      customBuckets.htmlbaseurl ||
      data?.htmlbaseurl ||
      data?.html_base_url ||
      ''
    ).replace(/\/$/, '');

    // Async probe: tries all naming patterns and validates real HTML (rejects SPA fallback)
    resolveValidHtmlUrl(data, customBase, controller.signal)
      .then((url) => {
        if (!isMounted) return;
        if (url) {
          setResolvedUrl(url);
        } else {
          // Fallback to synchronous best-guess URL
          const baseUrl = customBase || '/courses';
          const fallback = generateHtmlUrl(data, baseUrl);
          setResolvedUrl(fallback || null);
        }
        setProbing(false);
      })
      .catch(() => {
        if (!isMounted) return;
        // On error (e.g. abort), fall back to sync URL
        const baseUrl = customBase || '/courses';
        const fallback = generateHtmlUrl(data, baseUrl);
        setResolvedUrl(fallback || null);
        setProbing(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [data, customBuckets.html, customBuckets.htmlBaseUrl, customBuckets.htmlbaseurl]);

  // Safety timeout: dismiss loading spinner if iframe load takes too long
  useEffect(() => {
    if (probing) return; // Don't start timeout while still probing
    const timer = setTimeout(() => setLoading(false), 5000);
    return () => clearTimeout(timer);
  }, [resolvedUrl, iframeKey, probing]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[600px]'}`}
      dir="rtl"
    >
      {/* Control Bar */}
      <div className="flex h-12 bg-slate-900/90 border-b border-white/10 px-4 items-center justify-between shrink-0 text-xs font-bold text-slate-300">
        <div className="flex items-center gap-2">
          <Monitor size={16} className="text-cyan-400" />
          <span>{mode === 'view' ? 'العرض التفاعلي الشامل' : 'الكتاب التفاعلي HTML'}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-950 px-2 py-1 rounded-xl border border-white/10">
            <button onClick={() => setZoom(z => Math.max(75, z - 10))} className="hover:text-white px-1">-</button>
            <span className="font-mono text-[11px] px-1 text-cyan-300">{zoom}%</span>
            <button onClick={() => setZoom(z => Math.min(150, z + 10))} className="hover:text-white px-1">+</button>
          </div>

          {/* Refresh button */}
          <button
            onClick={() => { setLoading(true); setIframeKey(k => k + 1); }}
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="إعادة تحميل المحتوى"
          >
            <RotateCcw size={14} />
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Loader — shown during probing or iframe loading */}
      {(probing || loading) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-xs font-bold text-slate-400">
            {probing ? 'جاري البحث عن ملف الدرس...' : 'جاري تحميل المحتوى التفاعلي...'}
          </p>
        </div>
      )}

      {/* Content */}
      {!probing && !resolvedUrl ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState icon={Monitor} message="تعذر العثور على ملف HTML التفاعلي لهذا الدرس" color="text-slate-400" />
        </div>
      ) : (
        /* HTML iframe content — rendered once a valid URL is resolved */
        <div className="flex-1 w-full h-full relative overflow-hidden bg-white">
          {resolvedUrl && (
            <iframe
              key={`${iframeKey}-${resolvedUrl}`}
              src={resolvedUrl}
              loading="lazy"
              onLoad={() => setLoading(false)}
              style={{
                transform: `scale(${zoom / 100})`,
                transformOrigin: 'top center',
                width: `${100 / (zoom / 100)}%`,
                height: `${100 / (zoom / 100)}%`
              }}
              className="w-full h-full border-0 absolute top-0 left-0"
              title="Interactive HTML Content"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            />
          )}
        </div>
      )}
    </div>
  );
}
