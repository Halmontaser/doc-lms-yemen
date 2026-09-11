import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText, Monitor, MonitorPlay, Video, Sparkles, Presentation, Layers,
  Dices, Cpu, PenTool, HelpCircle, Award, ClipboardCheck, Users,
  BookOpen, Wand2, X, Loader2, Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw,
  Printer, ChevronRight, ChevronLeft, Columns, Image, Star
} from 'lucide-react';
import {
  generatePrintedPagesUrl, generateHtmlUrl, generateClassroomUrl,
  generateImageUrl, generatePageImageUrl, getHtmlUrlCandidates, getPageImageCandidates, cleanUnitCode, cleanLessonCode
} from '../lib/utils';
import { ClassroomIframeViewer } from './ClassroomIframeViewer';
import { supabase } from '../lib/supabase';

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

// ─── Enhanced Printed Pages Viewer ────────────────────────────────
function PrintedPageImage({ data, pageNum, width, baseImageUrl, className, alt }: {
  data: any;
  pageNum: number;
  width: number;
  baseImageUrl: string;
  className: string;
  alt: string;
}) {
  const candidates = useMemo(
    () => getPageImageCandidates(data, pageNum, width, baseImageUrl),
    [baseImageUrl, data, pageNum, width],
  );
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setUnavailable(false);
  }, [candidates]);

  if (unavailable || !candidates[candidateIndex]) {
    return <div className="p-6 text-center text-xs font-bold text-slate-500">الصفحة {pageNum} غير متوفرة</div>;
  }

  return (
    <img
      src={candidates[candidateIndex]}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => {
        if (candidateIndex + 1 < candidates.length) setCandidateIndex(candidateIndex + 1);
        else setUnavailable(true);
      }}
    />
  );
}

export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<'reader' | 'thumbnails' | 'split'>('reader');
  const [activePageIndex, setActivePageIndex] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  if (!data?.subject_code || !data?.unit_code || !data?.lesson_code) {
    return <EmptyState icon={FileText} message="لا توجد صفحات للكتاب في هذا الدرس" color="text-slate-400" />;
  }

  const startPage = data.start_page || 1;
  const endPage = data.end_page || (data.total_pages ? (startPage + data.total_pages - 1) : 10);
  const pagesList: number[] = [];
  for (let p = startPage; p <= endPage; p++) pagesList.push(p);

  const workerBase = customBuckets.printed || import.meta.env.VITE_WORKER_URL || '';
  const iframeUrl = generatePrintedPagesUrl(data, workerBase);
  const htmlLessonUrl = generateHtmlUrl(data, customBuckets.html || '');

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
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden border border-white/10 shadow-2xl transition-all ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'min-h-[calc(100vh-140px)]'}`}
      dir="rtl"
    >
      {/* Top Toolbar */}
      <div className="h-12 bg-slate-900/95 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-cyan-400 font-extrabold">
            <BookOpen size={18} />
            <span className="hidden sm:inline">كتاب الطالب المدرسي</span>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-cyan-300">
            صفحة {activePageIndex} من {pagesList.length} (الصفحات {startPage} - {endPage})
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setViewMode('reader')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${viewMode === 'reader' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
              title="عرض القراءة الكامل"
            >
              <BookOpen size={13} />
              <span className="hidden md:inline">القراءة</span>
            </button>
            <button
              onClick={() => setViewMode('thumbnails')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${viewMode === 'thumbnails' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
              title="معرض الصفحات المصغرة"
            >
              <Image size={13} />
              <span className="hidden md:inline">المصغرات</span>
            </button>
            {htmlLessonUrl && (
              <button
                onClick={() => setViewMode('split')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${viewMode === 'split' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                title="عرض جانبي: الكتاب + الدرس التفاعلي"
              >
                <Columns size={13} />
                <span className="hidden md:inline">شاشة مزدوجة</span>
              </button>
            )}
          </div>

          {/* Zoom buttons */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-950 px-2 py-1 rounded-xl border border-white/10">
            <button onClick={() => setZoom(z => Math.max(70, z - 15))} className="p-1 hover:text-white text-slate-400" title="تصغير">
              <ZoomOut size={14} />
            </button>
            <span className="font-mono text-[11px] px-1 text-cyan-300">{zoom}%</span>
            <button onClick={() => setZoom(z => Math.min(160, z + 15))} className="p-1 hover:text-white text-slate-400" title="تكبير">
              <ZoomIn size={14} />
            </button>
            <button onClick={() => setZoom(100)} className="p-1 hover:text-white text-slate-500" title="إعادة ضبط الحجم">
              <RotateCcw size={12} />
            </button>
          </div>

          {/* Print / Fullscreen */}
          <button
            onClick={() => window.print()}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl border border-white/10 text-slate-300 hover:text-white transition-colors"
            title="طباعة صفحات الدرس"
          >
            <Printer size={15} />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-slate-950 flex">
        {viewMode === 'split' ? (
          <div className="w-full h-full grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-white/10">
            {/* Left: Printed Pages */}
            <div className="w-full h-full relative overflow-hidden bg-slate-950 flex flex-col">
              <div className="bg-slate-900/60 px-3 py-1.5 border-b border-white/5 text-[11px] font-bold text-cyan-400 flex items-center gap-1.5">
                <BookOpen size={12} /> صفحات الكتاب المطبوع
              </div>
              <iframe
                key={`split-left-${reloadKey}`}
                src={iframeUrl}
                className="w-full flex-1 border-0"
                title="Printed Pages Split"
              />
            </div>

            {/* Right: Interactive HTML Lesson */}
            <div className="w-full h-full relative overflow-hidden bg-slate-900 flex flex-col">
              <div className="bg-slate-900/60 px-3 py-1.5 border-b border-white/5 text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                <Monitor size={12} /> الدرس التفاعلي الموازي
              </div>
              <iframe
                key={`split-right-${reloadKey}`}
                src={htmlLessonUrl}
                className="w-full flex-1 border-0 bg-white"
                title="Interactive Lesson Split"
              />
            </div>
          </div>
        ) : viewMode === 'thumbnails' ? (
          <div className="w-full h-full p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 bg-slate-950/90">
            {pagesList.map((pageNum, idx) => {
              return (
                <motion.div
                  key={pageNum}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setActivePageIndex(idx + 1);
                    setViewMode('reader');
                  }}
                  className="cursor-pointer bg-slate-900 border border-white/10 hover:border-cyan-400/60 rounded-2xl overflow-hidden shadow-lg group flex flex-col transition-all"
                >
                  <div className="aspect-[3/4] bg-slate-950 relative overflow-hidden flex items-center justify-center">
                    <PrintedPageImage
                      data={data}
                      pageNum={pageNum}
                      width={600}
                      baseImageUrl={customBuckets.images || ''}
                      alt={`صفحة ${pageNum}`}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-2.5 bg-slate-900/90 border-t border-white/5 flex items-center justify-between text-xs font-bold text-slate-300">
                    <span className="text-cyan-400">صفحة ${pageNum}</span>
                    <span className="text-[10px] text-slate-500 font-mono">#{idx + 1}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="w-full h-full overflow-y-auto custom-scrollbar p-4 sm:p-8 flex flex-col items-center gap-6 bg-slate-950">
            {pagesList.map((pageNum) => {
              const imgW1200 = generatePageImageUrl(data, pageNum, 1200, customBuckets.images || '');

              return (
                <div
                  key={pageNum}
                  id={`page-${pageNum}`}
                  style={{ width: `${Math.min(100, Math.max(50, zoom))}%`, maxWidth: '980px' }}
                  className="bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl transition-all duration-200"
                >
                  <div className="px-4 py-2 bg-slate-950/70 border-b border-white/5 flex items-center justify-between text-xs font-bold text-slate-300">
                    <span className="text-cyan-400">صفحة {pageNum}</span>
                    <a
                      href={imgW1200}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px]"
                    >
                      <ZoomIn size={12} /> تكبير فائق
                    </a>
                  </div>
                  <div className="w-full bg-black/40 flex items-center justify-center min-h-[300px] p-1 sm:p-3">
                    <PrintedPageImage
                      data={data}
                      pageNum={pageNum}
                      width={900}
                      baseImageUrl={customBuckets.images || ''}
                      alt={`صفحة ${pageNum}`}
                      className="w-full h-auto max-w-[980px] object-contain block mx-auto"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── HTML Viewer (File & View) ────────────────────────────────────
export function HtmlViewer({ data, customBuckets = {}, mode = 'file' }: { data: any; customBuckets?: Record<string, string>; mode?: 'file' | 'view' }) {
  const [loading, setLoading] = useState(true);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setErrorMsg(null);

    const loadHtml = async () => {
      // Use lms-yemen.com/courses directly as requested by the user instead of local proxy/R2
      const baseDomain = 'https://lms-yemen.com/courses';
      const rawCandidates = getHtmlUrlCandidates(data, baseDomain);
      
      const candidates = rawCandidates.map(url => {
         if (url.startsWith('/courses/')) return `https://lms-yemen.com${url}`;
         return url;
      });

      for (const url of candidates) {
        try {
          const isLmsYemen = url.includes('lms-yemen.com');
          // Bypass proxy for lms-yemen since it's same-domain or trusted
          const fetchUrl = (!isLmsYemen && (url.startsWith('http://') || url.startsWith('https://')))
            ? `/api/proxy?url=${encodeURIComponent(url)}`
            : url;

          const res = await fetch(fetchUrl, { method: 'HEAD' });
          if (res.ok && isMounted) {
            // Keep the remote document URL in the iframe. srcDoc breaks its base path,
            // causing the lesson's own CSS, media, and anchor links to resolve incorrectly.
            setResolvedUrl(url);
            setLoading(false);
            return;
          }
        } catch (_e) {
          // continue to next candidate
        }
      }

      if (isMounted) {
        if (candidates[0]) {
          // CORS can block a probe while the trusted R2 document remains iframe-renderable.
          setResolvedUrl(candidates[0]);
        } else {
          setErrorMsg('تعذر تحديد ملف HTML لهذا الدرس من مجلد المقرر');
        }
        setLoading(false);
      }
    };

    loadHtml();
    return () => { isMounted = false; };
  }, [data, customBuckets.html, iframeKey]);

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
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'min-h-[calc(100vh-140px)]'}`}
      dir="rtl"
    >
      {/* Control Bar */}
      <div className="h-12 bg-slate-900/90 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
        <div className="flex items-center gap-2">
          <Monitor size={16} className="text-cyan-400" />
          <span>{mode === 'view' ? 'العرض التفاعلي الشامل' : 'الكتاب التفاعلي HTML'}</span>
        </div>

        <div className="flex items-center gap-3">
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

      {/* Loader */}
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-xs font-bold text-slate-400">جاري تحميل المحتوى التفاعلي...</p>
        </div>
      )}

      {errorMsg ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState icon={Monitor} message={errorMsg} color="text-slate-400" />
        </div>
      ) : (
        /* HTML iframe content */
        <div className="flex-1 w-full h-full relative overflow-hidden bg-white">
          <iframe
            key={iframeKey}
            src={resolvedUrl || undefined}
            onLoad={() => setLoading(false)}
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', width: `${100 / (zoom / 100)}%`, height: `${100 / (zoom / 100)}%` }}
            className="w-full h-full border-0 transition-transform duration-200"
            title="Interactive HTML Content"
            sandbox="allow-scripts allow-same-origin allow-popups"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="no-referrer"
          />
        </div>
      )}
    </div>
  );
}

// ─── Content Reader ───────────────────────────────────────────────
export function ContentReader({ pages, data, customBuckets = {} }: { pages: any[]; data: any; customBuckets?: Record<string, string> }) {
  const [viewType, setViewType] = useState<'content' | 'gallery'>('content');

  const contentUrl = `/api/content-html?subject=${encodeURIComponent(data.subject_code || '')}&unit=${encodeURIComponent(data.unit_code || '')}&lesson=${encodeURIComponent(data.lesson_code || '')}&bucket=${encodeURIComponent(customBuckets.images || '')}`;
  const galleryUrl = `/pages/${encodeURIComponent(data.subject_code || '')}/${encodeURIComponent(data.unit_code || '')}/${encodeURIComponent(data.lesson_code || '')}/`;

  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] flex flex-col bg-slate-950 border-0 overflow-hidden" dir="rtl">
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

// ─── Video Player ─────────────────────────────────────────────────
type InteractionHandler = (action: string, detail: Record<string, unknown>) => void;

function getVideoKey(video: any, index: number): string {
  return String(video?.video_id || video?.id || video?.video_url || `video-${index}`);
}

function getYouTubeEmbedUrl(video: any): string | null {
  const value = String(video?.video_id || video?.id || video?.video_url || '');
  const directId = value.match(/^[\w-]{6,}$/)?.[0];
  const urlId = value.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{6,})/)?.[1];
  const id = directId || urlId;
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
}

export function VideoPlayer({ videos, onInteraction }: { videos: any[]; onInteraction?: InteractionHandler }) {
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lms-video-ratings');
      if (saved) setRatings(JSON.parse(saved));
    } catch {
      setRatings({});
    }
  }, []);

  const saveRating = (video: any, index: number, rating: number) => {
    const key = getVideoKey(video, index);
    setRatings((current) => {
      const next = { ...current, [key]: rating };
      localStorage.setItem('lms-video-ratings', JSON.stringify(next));
      return next;
    });
    onInteraction?.('video_rated', { videoId: key, rating });
  };

  const openVideo = (video: any, index: number) => {
    setActiveVideo(video);
    onInteraction?.('video_opened', { videoId: getVideoKey(video, index) });
  };

  if (!videos || !videos.length) return <EmptyState icon={MonitorPlay} message="لا توجد فيديوهات مرتبطة بهذه الدورة" color="text-slate-400" />;

  return (
    <div className="p-4 space-y-4" dir="rtl">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {videos.map((video, index) => {
          const key = getVideoKey(video, index);
          const rating = ratings[key] || 0;
          return (
            <motion.article key={key} whileHover={{ scale: 1.02 }} className="glass-card p-3 rounded-2xl border border-white/10 hover:border-emerald-500/40 transition-all flex flex-col gap-3 bg-slate-900/60 shadow-lg shadow-black/10">
              <button onClick={() => openVideo(video, index)} className="aspect-video bg-black rounded-xl overflow-hidden relative group text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                {video.thumbnail_url ? <img src={video.thumbnail_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" /> : <div className="w-full h-full bg-gradient-to-br from-emerald-600/70 to-slate-950" />}
                <span className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/20 transition-all">
                  <span className="w-10 h-10 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg">▶</span>
                </span>
              </button>
              <div className="flex-1">
                <h4 className="text-white font-bold text-sm line-clamp-2">{video.title}</h4>
                <p className="text-slate-400 text-xs mt-1 line-clamp-1">{video.channel_title || 'مصدر تعليمي'}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                <span className="text-[11px] text-slate-400 font-bold">قيّم الفائدة</span>
                <div className="flex items-center gap-0.5" aria-label="تقييم الفيديو">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} onClick={() => saveRating(video, index, value)} aria-label={`تقييم ${value} من 5`} className="p-1 rounded-md text-amber-400 hover:bg-amber-400/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                      <Star size={16} fill={value <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {activeVideo && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4" onClick={() => setActiveVideo(null)}>
          <div className="w-full max-w-4xl aspect-video rounded-3xl overflow-hidden bg-black relative border border-white/20 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <button onClick={() => setActiveVideo(null)} className="absolute top-3 right-3 z-10 p-2 bg-black/70 text-white rounded-full hover:bg-black"><X size={20} /></button>
            {getYouTubeEmbedUrl(activeVideo) ? <iframe src={getYouTubeEmbedUrl(activeVideo)!} className="w-full h-full border-0" title={activeVideo.title || 'فيديو الدرس'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /> : <div className="w-full h-full flex items-center justify-center p-8 text-center text-sm font-bold text-slate-300">تعذر تحديد رابط الفيديو المضمّن لهذا المورد.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Flashcard Deck ───────────────────────────────────────────────
export function FlashcardDeck({ flashcards }: { flashcards: any[] }) {
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);

  if (!flashcards || !flashcards.length) return <EmptyState icon={Layers} message="لا توجد بطاقات تعليمية متاحة" color="text-slate-400" />;

  const card = flashcards[idx];

  return (
    <div className="p-4 sm:p-8 flex flex-col items-center justify-center min-h-[450px]" dir="rtl">
      <motion.div
        animate={{ rotateY: flip ? 180 : 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md aspect-[3/2] rounded-3xl bg-gradient-to-br from-slate-800/90 via-slate-800 to-slate-900 border border-emerald-500/30 p-8 flex items-center justify-center text-center cursor-pointer shadow-2xl relative overflow-hidden"
        onClick={() => setFlip(!flip)}
      >
        <p className={"text-white text-lg sm:text-xl font-bold leading-relaxed " + (flip ? "[transform:rotateY(180deg)] text-emerald-300" : "")}>
          {flip ? card.back : card.front}
        </p>
        <span className="absolute bottom-3 right-4 text-[10px] text-slate-500 font-bold">
          {flip ? 'الوجه الخلفي (الإجابة)' : 'انقر لقلب البطاقة ↺'}
        </span>
      </motion.div>

      <div className="flex items-center gap-4 mt-6">
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx - 1 + flashcards.length) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">السابق</button>
        <span className="text-slate-400 text-xs font-bold px-3 py-1 bg-slate-900 rounded-xl border border-white/5">{idx + 1} / {flashcards.length}</span>
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx + 1) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">التالي</button>
      </div>
    </div>
  );
}

// ─── Question Bank & Interactive Test Quiz ─────────────────────────
export function QuestionBank({ questions, userRole, isTest = false, onInteraction }: { questions: any[]; userRole: string; isTest?: boolean; onInteraction?: InteractionHandler }) {
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!questions || !questions.length) {
    return <EmptyState icon={isTest ? ClipboardCheck : HelpCircle} message={isTest ? "لا يوجد اختبار تقييمي لـهذا الدرس حالياً" : "لا توجد أسئلة كتاب لهذا الدرس"} color={isTest ? "text-rose-400" : "text-slate-400"} />;
  }

  const toggleAnswer = (idx: number) => {
    setOpenAnswers(prev => ({ ...prev, [idx]: !prev[idx] }));
    onInteraction?.('question_answer_revealed', { questionIndex: idx, userRole });
  };
  const showAll = () => { const all: Record<number, boolean> = {}; questions.forEach((_, i) => (all[i] = true)); setOpenAnswers(all); };
  const hideAll = () => setOpenAnswers({});
  const allOpen = questions.every((_, i) => openAnswers[i]);

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] !== undefined && (q.options ? userAnswers[idx] === q.correct_option : true)) {
        score += 1;
      }
    });
    return Math.round((score / questions.length) * 100);
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-4xl mx-auto" dir="rtl">
      {/* Quiz Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/80 border border-white/10 p-4 rounded-2xl">
        <div>
          <h3 className="text-white font-black text-sm sm:text-base flex items-center gap-2">
            {isTest ? <ClipboardCheck className="text-rose-400" /> : <HelpCircle className="text-amber-400" />}
            {isTest ? 'الاختبار التقييمي للدرس' : 'بنك أسئلة الدرس'}
          </h3>
          <p className="text-slate-400 text-xs mt-0.5">إجمالي الأسئلة: {questions.length} سؤال</p>
        </div>

        <div className="flex items-center gap-2">
          {!isTest && (
            <button
              onClick={allOpen ? hideAll : showAll}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 transition-colors"
            >
              {allOpen ? 'إخفاء جميع الإجابات' : 'كشف جميع الإجابات'}
            </button>
          )}

          {isTest && !submitted && (
            <button
              onClick={() => {
                setSubmitted(true);
                onInteraction?.('question_test_submitted', { score: calculateScore(), questionCount: questions.length, userRole });
              }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black shadow-lg transition-all"
            >
              تسليم الإجابات والتقييم
            </button>
          )}
        </div>
      </div>

      {/* Test Score Card */}
      {isTest && submitted && (
        <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-950/80 via-slate-900 to-slate-950 border border-emerald-500/40 text-center space-y-2">
          <Award className="mx-auto text-emerald-400 w-12 h-12" />
          <h4 className="text-xl font-black text-white">درجة الإتقان: {calculateScore()}%</h4>
          <p className="text-slate-400 text-xs">أحسنت يا بطل! استمر في التعلم لتحقيق أعلى الدرجات دائماً.</p>
          <button
            onClick={() => { setSubmitted(false); setUserAnswers({}); }}
            className="mt-2 px-4 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold rounded-xl border border-emerald-500/30"
          >
            إعادة الاختبار ↺
          </button>
        </div>
      )}

      {/* Question Items */}
      <div className="space-y-4">
        {questions.map((q, idx) => {
          const isOpen = openAnswers[idx];
          const chosen = userAnswers[idx];
          const isCorrect = chosen !== undefined && q.options && chosen === q.correct_option;

          return (
            <div key={idx} className="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50 space-y-4 shadow-lg shadow-black/10">
              <div className="flex items-start justify-between gap-3">
                <span className="w-6 h-6 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-black flex items-center justify-center shrink-0 border border-cyan-500/20">
                  {idx + 1}
                </span>
                <div className="flex-1 space-y-2">
                  <p className="text-white font-bold text-sm sm:text-base leading-relaxed">{q.question || q.question_text}</p>
                  <span className="inline-flex rounded-full bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-400 border border-white/5">{q.options?.length ? 'اختيار من متعدد' : 'سؤال كتاب مفتوح'}</span>
                </div>
              </div>

              {/* Options for Multiple Choice */}
              {q.options && q.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {q.options.map((opt: string, optIdx: number) => {
                    const isSelected = chosen === optIdx;
                    let btnClass = "bg-slate-950/80 border-white/10 text-slate-300 hover:border-cyan-500/40";
                    if (isTest && submitted) {
                      if (optIdx === q.correct_option) btnClass = "bg-emerald-500/20 border-emerald-500 text-emerald-300 font-black";
                      else if (isSelected) btnClass = "bg-rose-500/20 border-rose-500 text-rose-300";
                    } else if (isSelected) {
                      btnClass = "bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => {
                          if (submitted) return;
                          setUserAnswers(prev => ({ ...prev, [idx]: optIdx }));
                          onInteraction?.('question_answer_selected', { questionIndex: idx, optionIndex: optIdx, userRole });
                        }}
                        className={`p-3 rounded-xl border text-xs font-semibold text-right transition-all flex items-center justify-between ${btnClass}`}
                      >
                        <span>{opt}</span>
                        {isTest && submitted && optIdx === q.correct_option && <span className="text-emerald-400 text-xs">✓ صحيح</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Answer Box / Reveal */}
              {!isTest && (q.answer || q.sample_answer || q.correct_answer) && (
                <div className="pt-2">
                  <button
                    onClick={() => toggleAnswer(idx)}
                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                  >
                    {isOpen ? 'إخفاء الإجابة النموذجية ▴' : 'عرض الإجابة النموذجية ▾'}
                  </button>
                  {isOpen && (
                    <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="mt-2 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 text-xs font-semibold leading-relaxed">
                      <p className="text-[10px] uppercase tracking-wide text-emerald-400 mb-1">إجابة نموذجية</p>
                      {q.answer || q.sample_answer || q.correct_answer}
                    </motion.div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Classroom Viewer ─────────────────────────────────────────────
export function ClassroomViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [mid, setMid] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function matchClassroom() {
      // 1. Direct classroom ID from lesson data
      if (data?.classroom_id || data?.classroom) {
        if (isMounted) setMid(data.classroom_id || data.classroom);
        return;
      }

      // 2. Query Supabase database for matching classroom by lesson_id or lesson_code
      if (data?.lesson_id || data?.lesson_code || data?.lesson_name) {
        try {
          // Check by lesson_id
          if (data.lesson_id) {
            const { data: byLessonId } = await supabase
              .from('classrooms')
              .select('id, name, data')
              .eq('lesson_id', data.lesson_id)
              .maybeSingle();

            if (byLessonId?.id && isMounted) {
              setMid(byLessonId.id);
              setLoading(false);
              return;
            }
          }

          // Check by lesson_code
          if (data.lesson_code) {
            const { data: byCode } = await supabase
              .from('classrooms')
              .select('id, name, data')
              .eq('lesson_code', data.lesson_code)
              .maybeSingle();

            if (byCode?.id && isMounted) {
              setMid(byCode.id);
              setLoading(false);
              return;
            }
          }
        } catch (_err) {
          // Fall through to classrooms.json index
        }
      }

      // 3. Fallback to local /classrooms.json manifest
      if (data?.lesson_name && (!data?.classrooms || data.classrooms.length === 0)) {
        setLoading(true);
        fetch('/classrooms.json')
          .then(r => r.json())
          .then(l => {
            const m = l.find((c: any) => c.name && data.lesson_name && (c.name.includes(data.lesson_name!) || data.lesson_name!.includes(c.name)));
            if (m && isMounted) setMid(m.id);
            if (isMounted) setLoading(false);
          })
          .catch(() => { if (isMounted) setLoading(false); });
      }
    }

    matchClassroom();
    return () => { isMounted = false; };
  }, [data?.lesson_id, data?.lesson_code, data?.lesson_name, data?.classroom_id]);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  const list = data.classrooms || data.classroomsid || (data.classroom_id ? [data.classroom_id] : []);
  const activeItem = list[selectedVersionIdx] || list[0];
  const id = activeItem ? (typeof activeItem === 'string' ? activeItem : (activeItem?.classroom_id || activeItem?.id)) : mid;
  const baseUrl = customBuckets.classroom || '/api/classrooms';
  const url = generateClassroomUrl(activeItem || id, data, baseUrl) || (id ? `${baseUrl}/${id}/classroom.zip` : '');

  if (!url) return <EmptyState icon={Users} message="لا توجد أنشطة فصل تفاعلية لهذا الدرس" color="text-slate-400" />;

  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] relative bg-slate-950 border-0 overflow-hidden" dir="rtl">
      <div className="absolute top-4 right-4 z-10 bg-slate-900/90 px-4 py-2 rounded-2xl text-slate-200 font-bold text-sm border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-emerald-400" />
          <span>غرفة صفية افتراضية</span>
        </div>
        {list.length > 1 && (
          <div className="flex items-center gap-1.5 border-r border-white/10 pr-3">
            <span className="text-xs text-slate-400 font-normal">الإصدار:</span>
            {list.map((_item: any, idx: number) => {
              const isSelected = selectedVersionIdx === idx;
              return (
                <button key={idx} onClick={() => setSelectedVersionIdx(idx)} className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${isSelected ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black' : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'}`}>
                  v{idx + 1}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <ClassroomIframeViewer key={id || url} classroomUrl={url} classroomId={id} data={data} customBuckets={customBuckets} />
    </div>
  );
}

// ─── Whiteboard Canvas ────────────────────────────────────────────
export function WhiteboardCanvas({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    c.width = window.innerWidth;
    c.height = window.innerHeight;
    ctx.lineCap = 'round';
    let drawing = false;

    const start = () => { drawing = true; ctx.beginPath(); };
    const draw = (e: MouseEvent) => {
      if (!drawing) return;
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.lineTo(e.clientX, e.clientY);
      ctx.stroke();
    };
    const stop = () => { drawing = false; };

    c.addEventListener('mousedown', start);
    c.addEventListener('mousemove', draw);
    c.addEventListener('mouseup', stop);

    return () => {
      c.removeEventListener('mousedown', start);
      c.removeEventListener('mousemove', draw);
      c.removeEventListener('mouseup', stop);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[150]">
      <canvas ref={ref} className="absolute inset-0 cursor-crosshair bg-black/50 backdrop-blur-sm" />
      <button onClick={onClose} className="absolute top-4 right-4 z-10 bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-xl border border-white/20">
        إغلاق السبورة
      </button>
    </div>
  );
}
