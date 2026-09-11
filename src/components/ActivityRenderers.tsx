import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText, Monitor, MonitorPlay, Video, Sparkles, Presentation, Layers,
  Dices, Cpu, PenTool, HelpCircle, Award, ClipboardCheck, Users,
  BookOpen, Wand2, X, Loader2, Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw,
  Printer, ChevronRight, ChevronLeft, Columns, Image, LayoutList, Square, ImageOff,
  CheckCircle, Check, AlertCircle, Star, CheckCircle2, Smartphone, RotateCw, ThumbsUp,
  ExternalLink, RefreshCw, FlaskConical, ChevronDown, GraduationCap, Sigma
} from 'lucide-react';
import {
  generatePrintedPagesUrl, generateHtmlUrl, generateClassroomUrl, generateCloudflareClassroomUrl,
  generateImageUrl, generatePageImageUrl, generatePageImageCandidates, cleanUnitCode, cleanLessonCode,
  R2_IMAGES_BASE, CLOUDFLARE_PAGES_BASE
} from '../lib/utils';
import { ClassroomIframeViewer } from './ClassroomIframeViewer';
import { resolveUrl } from '../lib/r2';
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
export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [currentPage, setCurrentPage] = useState(data?.start_page || 1);

  // Layout mode: 'vertical' (seamless continuous flow) or 'horizontal' (page flip)
  const [layoutMode, setLayoutMode] = useState<'vertical' | 'horizontal'>('vertical');
  const [spreadMode, setSpreadMode] = useState<'single' | 'dual'>('single');
  const [imgWidth, setImgWidth] = useState<600 | 900 | 1200>(900);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // In-page fullscreen lightbox modal for double-click viewing
  const [lightboxPage, setLightboxPage] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(100);

  // Candidate index tracking for error fallbacks
  const [candidateIdx, setCandidateIdx] = useState<Record<number, number>>({});
  const [failedPages, setFailedPages] = useState<Record<number, boolean>>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLElement>>(new Map());

  // Parse URL search parameters on mount
  
  // Use data props
  const subject = data?.subject_code || 'adb10p1';
  const unit = cleanUnitCode(data?.unit_code || data?.unit_id);
  const lesson = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const startPage = data?.start_page || 1;
  const endPage = data?.end_page || (data?.total_pages ? startPage + data.total_pages - 1 : 10);

  const totalPages = Math.max(1, endPage - startPage + 1);

  const goToNextPage = useCallback(() => {
    setCurrentPage((prev) => {
      const step = spreadMode === 'dual' ? 2 : 1;
      return Math.min(endPage, prev + step);
    });
  }, [endPage, spreadMode]);

  const goToPrevPage = useCallback(() => {
    setCurrentPage((prev) => {
      const step = spreadMode === 'dual' ? 2 : 1;
      return Math.max(startPage, prev - step);
    });
  }, [startPage, spreadMode]);

  // Track active page in vertical continuous mode via IntersectionObserver
  useEffect(() => {
    if (layoutMode !== 'vertical') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageNum = Number(entry.target.getAttribute('data-page-num'));
            if (pageNum) {
              setCurrentPage(pageNum);
            }
          }
        });
      },
      {
        root: scrollContainerRef.current,
        threshold: 0.4,
      }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [layoutMode, totalPages, startPage]);

  // Keyboard navigation & Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxPage !== null) {
        if (e.key === 'Escape') setLightboxPage(null);
        else if (e.key === 'ArrowLeft') {
          setLightboxPage((p) => (p !== null ? Math.min(endPage, p + 1) : null));
        } else if (e.key === 'ArrowRight') {
          setLightboxPage((p) => (p !== null ? Math.max(startPage, p - 1) : null));
        }
        return;
      }

      if (layoutMode === 'horizontal') {
        if (e.key === 'ArrowLeft') goToNextPage();
        else if (e.key === 'ArrowRight') goToPrevPage();
      }
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [layoutMode, lightboxPage, endPage, startPage, goToNextPage, goToPrevPage]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleImageError = (pageNum: number) => {
    const candidates = generatePageImageCandidates(subject, unit, lesson, pageNum, startPage, imgWidth);
    const currentIdx = candidateIdx[pageNum] || 0;
    if (currentIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => ({ ...prev, [pageNum]: currentIdx + 1 }));
    } else {
      setFailedPages((prev) => ({ ...prev, [pageNum]: true }));
    }
  };

  const getPageSrc = (pageNum: number, widthOverride?: 600 | 900 | 1200) => {
    const candidates = generatePageImageCandidates(
      subject,
      unit,
      lesson,
      pageNum,
      startPage,
      widthOverride || imgWidth
    );
    const idx = candidateIdx[pageNum] || 0;
    return candidates[Math.min(idx, candidates.length - 1)];
  };

  const pagesList = Array.from({ length: totalPages }, (_, i) => startPage + i);

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-screen w-full bg-slate-950 text-slate-100 select-none overflow-hidden relative"
      dir="rtl"
    >
      {/* ── Sleek Floating Toolbar (Glassmorphic pill at top-center with small icons) ── */}
      <aside className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 sm:gap-1.5 px-3 py-1.5 bg-slate-900/85 backdrop-blur-xl border border-slate-700/60 shadow-2xl rounded-2xl transition-all hover:bg-slate-900/95 max-w-[95vw] overflow-x-auto">
        {/* Layout Modes */}
        <div className="flex items-center gap-1">
          {/* Vertical Continuous Mode */}
          <button
            onClick={() => setLayoutMode('vertical')}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'vertical'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="عرض رأسي متصل بدون فواصل"
          >
            <LayoutList className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">متصل</span>
          </button>

          {/* Horizontal Single Page */}
          <button
            onClick={() => {
              setLayoutMode('horizontal');
              setSpreadMode('single');
            }}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'horizontal' && spreadMode === 'single'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="عرض أفقي صفحة واحدة"
          >
            <Square className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">صفحة</span>
          </button>

          {/* Horizontal Double Pages (Spread) */}
          <button
            onClick={() => {
              setLayoutMode('horizontal');
              setSpreadMode('dual');
            }}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'horizontal' && spreadMode === 'dual'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="عرض أفقي صفحتان متقابلتان"
          >
            <Columns className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">صفحتان</span>
          </button>
        </div>

        <div className="h-4 w-px bg-slate-700/70 mx-0.5"></div>

        {/* Page Counter Badge */}
        <div className="px-2 py-0.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] font-mono font-bold text-cyan-400 flex items-center gap-1 shrink-0">
          <span>صفحة</span>
          <span className="text-white">{currentPage}</span>
          <span className="text-slate-500">/</span>
          <span className="text-slate-400">{endPage}</span>
        </div>

        <div className="h-4 w-px bg-slate-700/70 mx-0.5"></div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            title="تصغير"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoomLevel(100)}
            className="text-[10px] font-mono px-1 py-0.5 text-slate-300 hover:text-white rounded transition"
            title="إعادة ضبط 100%"
          >
            {zoomLevel}%
          </button>
          <button
            onClick={() => setZoomLevel((z) => Math.min(200, z + 10))}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            title="تكبير"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-4 w-px bg-slate-700/70 mx-0.5"></div>

        {/* Resolution Dropdown */}
        <select
          value={imgWidth}
          onChange={(e) => setImgWidth(Number(e.target.value) as any)}
          className="text-[11px] bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-1.5 py-1 outline-none focus:border-cyan-500 cursor-pointer"
          title="دقة الصور الممسوحة"
        >
          <option value={600}>600px</option>
          <option value={900}>900px</option>
          <option value={1200}>1200px (عالي)</option>
        </select>

        {/* Print Button */}
        <button
          onClick={() => window.print()}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          title="طباعة الصفحات"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>

        {/* Fullscreen Button */}
        <button
          onClick={toggleFullscreen}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          title="ملء الشاشة (F)"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </aside>

      {/* ── Main Book Reader Canvas ── */}
      <main
        ref={scrollContainerRef}
        className="flex-1 overflow-auto bg-slate-950 relative w-full h-full custom-scrollbar"
      >
        {/* ── Mode 1: Continuous Vertical Seamless Flow (Zero Gap) ── */}
        {layoutMode === 'vertical' && (
          <div
            className="w-full max-w-4xl mx-auto flex flex-col items-center pt-16 pb-20 transition-transform duration-200"
            style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
          >
            {pagesList.map((pageNum) => (
              <div
                key={pageNum}
                id={`page-${pageNum}`}
                data-page-num={pageNum}
                ref={(el) => {
                  if (el) pageRefs.current.set(pageNum, el);
                  else pageRefs.current.delete(pageNum);
                }}
                className="w-full relative group border-b border-slate-900/50 flex flex-col items-center justify-center p-0 m-0"
              >
                {/* Floating Discreet Page Badge */}
                <div className="absolute top-3 right-4 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-mono font-bold text-slate-300 border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity pointer-events-none">
                  صفحة {pageNum}
                </div>

                {/* Page Image (Double-click to open in full page) */}
                <div
                  onDoubleClick={() => setLightboxPage(pageNum)}
                  className="w-full flex items-center justify-center bg-slate-950 cursor-zoom-in overflow-hidden"
                  title="انقر نقرًا مزدوجًا (Double Click) لعرض الصفحة بحجم كامل"
                >
                  {failedPages[pageNum] ? (
                    <div className="p-16 flex flex-col items-center justify-center text-slate-500 gap-2 text-center">
                      <ImageOff className="w-12 h-12 text-slate-600" />
                      <span className="text-xs font-bold">لا توجد صورة ممسوحة لصفحة {pageNum}</span>
                    </div>
                  ) : (
                    <img
                      src={getPageSrc(pageNum)}
                      srcSet={`${generatePageImageUrl(data, pageNum, 600, customBuckets?.images)} 600w, ${generatePageImageUrl(data, pageNum, 900, customBuckets?.images)} 900w, ${generatePageImageUrl(data, pageNum, 1200, customBuckets?.images)} 1200w`}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 90vw, 950px"
                      alt={`صفحة ${pageNum}`}
                      className="w-full h-auto max-w-full object-contain block shadow-xl transition-transform hover:brightness-105"
                      loading="lazy"
                      onError={() => handleImageError(pageNum)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Mode 2: Horizontal Page-Flip & Dual-Spread Mode ── */}
        {layoutMode === 'horizontal' && (
          <div className="w-full h-full flex items-center justify-center p-4 sm:p-8 pt-16 relative overflow-hidden">
            {/* Floating Transparent Navigation Buttons (Fixed on Left & Right) */}
            {/* Right Button (Previous in RTL) */}
            <button
              onClick={goToPrevPage}
              disabled={currentPage <= startPage}
              className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 p-3 sm:p-4 rounded-2xl bg-black/25 hover:bg-black/75 text-white/60 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md shadow-2xl transition-all hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none"
              title="الصفحة السابقة"
            >
              <ChevronRight className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>

            {/* Left Button (Next in RTL) */}
            <button
              onClick={goToNextPage}
              disabled={currentPage >= endPage}
              className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-30 p-3 sm:p-4 rounded-2xl bg-black/25 hover:bg-black/75 text-white/60 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md shadow-2xl transition-all hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none"
              title="الصفحة التالية"
            >
              <ChevronLeft className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>

            {/* Pages Canvas */}
            <div
              className="flex items-center justify-center gap-2 sm:gap-4 transition-transform duration-200"
              style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'center center' }}
            >
              {/* Page 1 */}
              <div
                onDoubleClick={() => setLightboxPage(currentPage)}
                className="relative bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden max-w-[90vw] sm:max-w-2xl min-h-[500px] flex items-center justify-center cursor-zoom-in group"
                title="انقر نقرًا مزدوجًا (Double Click) لعرض الصفحة بحجم كامل"
              >
                <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur text-xs font-mono font-bold text-cyan-400 border border-white/10 opacity-70 group-hover:opacity-100 transition-opacity">
                  صفحة {currentPage}
                </div>

                {failedPages[currentPage] ? (
                  <div className="p-12 flex flex-col items-center justify-center text-slate-500 gap-2 text-center">
                    <ImageOff className="w-12 h-12 text-slate-600" />
                    <span className="text-xs font-bold">لا توجد صورة لصفحة {currentPage}</span>
                  </div>
                ) : (
                  <img
                    src={getPageSrc(currentPage)}
                    alt={`صفحة ${currentPage}`}
                    className="max-h-[82vh] w-auto object-contain block hover:brightness-105 transition"
                    onError={() => handleImageError(currentPage)}
                  />
                )}
              </div>

              {/* Page 2 (Dual Spread) */}
              {spreadMode === 'dual' && currentPage + 1 <= endPage && (
                <div
                  onDoubleClick={() => setLightboxPage(currentPage + 1)}
                  className="relative bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden max-w-[90vw] sm:max-w-2xl min-h-[500px] flex items-center justify-center cursor-zoom-in group"
                  title="انقر نقرًا مزدوجًا (Double Click) لعرض الصفحة بحجم كامل"
                >
                  <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur text-xs font-mono font-bold text-emerald-400 border border-white/10 opacity-70 group-hover:opacity-100 transition-opacity">
                    صفحة {currentPage + 1}
                  </div>

                  {failedPages[currentPage + 1] ? (
                    <div className="p-12 flex flex-col items-center justify-center text-slate-500 gap-2 text-center">
                      <ImageOff className="w-12 h-12 text-slate-600" />
                      <span className="text-xs font-bold">لا توجد صورة لصفحة {currentPage + 1}</span>
                    </div>
                  ) : (
                    <img
                      src={getPageSrc(currentPage + 1)}
                      alt={`صفحة ${currentPage + 1}`}
                      className="max-h-[82vh] w-auto object-contain block hover:brightness-105 transition"
                      onError={() => handleImageError(currentPage + 1)}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── In-Page Fullscreen Image Lightbox (Triggered on Double-Click) ── */}
      {lightboxPage !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxPage(null);
          }}
        >
          {/* Lightbox Topbar */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-2xl backdrop-blur-md">
            <span className="text-xs font-mono font-bold text-cyan-400">
              صفحة {lightboxPage} من {endPage}
            </span>

            <div className="h-4 w-px bg-slate-700"></div>

            <button
              onClick={() => setLightboxZoom((z) => (z === 100 ? 160 : 100))}
              className="p-1 text-slate-300 hover:text-white rounded text-xs font-bold flex items-center gap-1 transition"
              title="تكبير / تصغير"
            >
              {lightboxZoom === 100 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
              <span>{lightboxZoom}%</span>
            </button>

            <div className="h-4 w-px bg-slate-700"></div>

            <button
              onClick={() => setLightboxPage(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="إغلاق العرض الكامل (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Floating Transparent Lightbox Navigation */}
          <button
            onClick={() => setLightboxPage((p) => (p !== null ? Math.max(startPage, p - 1) : null))}
            disabled={lightboxPage <= startPage}
            className="fixed right-4 top-1/2 -translate-y-1/2 z-50 p-4 rounded-2xl bg-black/30 hover:bg-black/80 text-white/60 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md shadow-2xl transition-all hover:scale-110 disabled:opacity-0 disabled:pointer-events-none"
            title="الصفحة السابقة"
          >
            <ChevronRight className="w-8 h-8" />
          </button>

          <button
            onClick={() => setLightboxPage((p) => (p !== null ? Math.min(endPage, p + 1) : null))}
            disabled={lightboxPage >= endPage}
            className="fixed left-4 top-1/2 -translate-y-1/2 z-50 p-4 rounded-2xl bg-black/30 hover:bg-black/80 text-white/60 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md shadow-2xl transition-all hover:scale-110 disabled:opacity-0 disabled:pointer-events-none"
            title="الصفحة التالية"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>

          {/* Fullscreen High-Res Image */}
          <div
            onDoubleClick={() => setLightboxZoom((z) => (z === 100 ? 160 : 100))}
            className="max-w-[95vw] max-h-[92vh] overflow-auto flex items-center justify-center p-2 cursor-zoom-in custom-scrollbar"
            title="انقر نقرًا مزدوجًا لتكبير/تصغير الصورة"
          >
            <img
              src={getPageSrc(lightboxPage, 1200)}
              alt={`صفحة ${lightboxPage}`}
              className="max-h-[90vh] max-w-[92vw] w-auto object-contain block rounded-lg shadow-2xl transition-transform duration-200"
              style={{ transform: `scale(${lightboxZoom / 100})` }}
              onError={() => handleImageError(lightboxPage)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HTML Viewer (File & View) ────────────────────────────────────
export function HtmlViewer({ data, customBuckets = {}, mode = 'file' }: { data: any; customBuckets?: Record<string, string>; mode?: 'file' | 'view' }) {
  const [loading, setLoading] = useState(true);
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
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
      const candidates: string[] = [];

      // 1. Priority: Production LMS Yemen courses HTML files
      if (data?.subject_code) {
        const u = cleanUnitCode(data.unit_code || data.unit_id);
        const l = cleanLessonCode(data.lesson_code || data.lesson_id);
        candidates.push(`https://lms-yemen.com/courses/${data.subject_code}/${data.subject_code}_${u}${l}.html`);
        if (data.htmlfolder) {
          candidates.push(`https://lms-yemen.com/courses/${data.htmlfolder}/${data.htmlfolder}_${u}${l}.html`);
        }
      }

      // 2. Direct custom or generated URL
      const directUrl = generateHtmlUrl(data, customBuckets.html || '');
      if (directUrl) candidates.push(directUrl);

      // 3. Fallbacks: External worker and API routes
      if (data?.subject_code) {
        const u = cleanUnitCode(data.unit_code || data.unit_id);
        const l = cleanLessonCode(data.lesson_code || data.lesson_id);
        const worker = (customBuckets.worker || import.meta.env.VITE_WORKER_URL || '').replace(/\/$/, '');
        
        if (worker) {
          candidates.push(`${worker}/api/lesson-html?subject=${data.subject_code}&unit=${u}&lesson=${l}&lesson_title=${encodeURIComponent(data.lesson_name || '')}`);
        }
        candidates.push(`/api/content-html?subject=${data.subject_code}&unit=${u}&lesson=${l}`);
        candidates.push(`/api/html/${data.subject_code}/${data.subject_code}_${u}${l}.html`);
        candidates.push(`/api/html-by-id?subject=${data.subject_code}&unit=${data.unit_code || u}&lesson=${data.lesson_code || l}`);
        if (data.htmlfolder) {
          candidates.push(`/api/html/${data.htmlfolder}/${data.htmlfolder}_${u}${l}.html`);
        }
      }

      for (const url of candidates) {
        try {
          const isLocal = url.startsWith('/courses/') || url.startsWith('https://lms-yemen.com/courses/');
          const fetchUrl = (url.startsWith('http://') || url.startsWith('https://')) && !url.startsWith('https://lms-yemen.com/courses/')
            ? `/api/proxy?url=${encodeURIComponent(url)}`
            : url;

          const res = await fetch(fetchUrl, { method: isLocal ? 'HEAD' : 'GET' });
          if (res.ok) {
            if (isLocal) {
              if (isMounted) {
                setResolvedUrl(url);
                setLoading(false);
                return;
              }
            } else {
              let html = await res.text();
              if (html && html.trim().length > 0 && !html.includes('404 Not Found') && !html.includes('Error')) {
                // Inject base tag so relative assets resolve natively
                const publicBaseUrl = url.substring(0, url.lastIndexOf('/') + 1);
                
                if (!html.includes('<base ') && !html.includes('<base>')) {
                  if (html.includes('<head>')) {
                    html = html.replace('<head>', `<head><base href="${publicBaseUrl}">`);
                  } else {
                    html = `<base href="${publicBaseUrl}">` + html;
                  }
                }

                if (isMounted) {
                  setHtmlContent(html);
                  setLoading(false);
                  return;
                }
              }
            }
          }
        } catch (_e) {
          // continue to next candidate
        }
      }

      if (isMounted) {
        if (directUrl) {
          // Fallback to direct src if fetch was blocked
          setHtmlContent(null);
        } else {
          setErrorMsg('تعذر العثور على ملف HTML التفاعلي لهذا الدرس');
        }
        setLoading(false);
      }
    };

    loadHtml();
    return () => { isMounted = false; };
  }, [data, customBuckets.html, iframeKey]);

  const targetDirectUrl = generateHtmlUrl(data, customBuckets.html || '');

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
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full'}`}
      dir="rtl"
    >
      {/* Control Bar - Hidden on mobile for cleaner view */}
      <div className="hidden md:flex h-12 bg-slate-900/90 border-b border-white/10 px-4 items-center justify-between shrink-0 text-xs font-bold text-slate-300">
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
            srcDoc={htmlContent || undefined}
            src={!htmlContent ? targetDirectUrl : undefined}
            onLoad={() => setLoading(false)}
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', width: `${100 / (zoom / 100)}%`, height: `${100 / (zoom / 100)}%` }}
            className="w-full h-full border-0 absolute top-0 left-0"
            allowFullScreen
            title="Interactive HTML Content"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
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

// ─── Enhanced Video Player with Mobile Landscape & Rating Check ──
interface VideoRatingData {
  rating: number; // 1-5
  checked: boolean;
  feedback?: string;
  timestamp: number;
}

export function VideoPlayer({ videos }: { videos: any[] }) {
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [ratings, setRatings] = useState<Record<string, VideoRatingData>>({});
  
  // Rating states for active video
  const [currentRating, setCurrentRating] = useState<number>(5);
  const [currentFeedback, setCurrentFeedback] = useState<string>('شرح واضح وممتاز');
  const [isChecked, setIsChecked] = useState<boolean>(true);
  const [showRatingSuccess, setShowRatingSuccess] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Load saved ratings on mount
  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    const loaded: Record<string, VideoRatingData> = {};
    videos?.forEach((v) => {
      const vid = v.video_id || v.id;
      if (vid) {
        const raw = localStorage.getItem(`video_rating_${vid}`);
        if (raw) {
          try {
            loaded[vid] = JSON.parse(raw);
          } catch {}
        }
      }
    });
    setRatings(loaded);
  }, [videos]);

  // Sync orientation & fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    handleResize();
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // When active video changes, sync rating form
  useEffect(() => {
    if (!activeVideo) return;
    const vid = activeVideo.video_id || activeVideo.id;
    const saved = ratings[vid];
    if (saved) {
      setCurrentRating(saved.rating || 5);
      setCurrentFeedback(saved.feedback || 'شرح واضح وممتاز');
      setIsChecked(saved.checked ?? true);
    } else {
      setCurrentRating(5);
      setCurrentFeedback('شرح واضح وممتاز');
      setIsChecked(true);
    }
    setShowRatingSuccess(false);
  }, [activeVideo, ratings]);

  const toggleFullscreenLandscape = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      try {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
        if (screen.orientation && 'lock' in screen.orientation) {
          await (screen.orientation as any).lock('landscape').catch(() => {});
        }
      } catch {
        setIsFullscreen(true);
      }
    } else {
      try {
        await document.exitFullscreen();
        setIsFullscreen(false);
        if (screen.orientation && 'unlock' in screen.orientation) {
          (screen.orientation as any).unlock();
        }
      } catch {
        setIsFullscreen(false);
      }
    }
  };

  const handleSaveRating = () => {
    if (!activeVideo) return;
    const vid = activeVideo.video_id || activeVideo.id;
    if (!vid) return;

    const data: VideoRatingData = {
      rating: currentRating,
      checked: isChecked,
      feedback: currentFeedback,
      timestamp: Date.now(),
    };

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`video_rating_${vid}`, JSON.stringify(data));
    }

    setRatings(prev => ({ ...prev, [vid]: data }));
    setShowRatingSuccess(true);
    setTimeout(() => setShowRatingSuccess(false), 2500);
  };

  if (!videos || !videos.length) {
    return <EmptyState icon={MonitorPlay} message="لا توجد شروحات فيديو متاحة لهذا الدرس" color="text-slate-400" />;
  }

  const activeVideoId = activeVideo ? (activeVideo.video_id || activeVideo.id) : null;
  const activeRating = activeVideoId ? ratings[activeVideoId] : null;

  return (
    <div className="p-2 sm:p-4 space-y-4" dir="rtl">
      {/* Videos List Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        {videos.map((v, i) => {
          const vid = v.video_id || v.id;
          const userRating = ratings[vid];
          return (
            <motion.div
              key={vid || i}
              whileHover={{ scale: 1.02 }}
              onClick={() => setActiveVideo(v)}
              className="glass-surface p-3 rounded-2xl cursor-pointer border border-white/10 hover:border-emerald-500/40 transition-all flex flex-col gap-2.5 bg-slate-900/60 shadow-lg group"
            >
              <div className="aspect-video bg-black rounded-xl overflow-hidden relative group">
                <img
                  src={v.thumbnail_url}
                  alt={v.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/20 transition-all">
                  <div className="w-11 h-11 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform font-black">
                    ▶
                  </div>
                </div>
                {userRating?.checked && (
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 text-[10px] font-black flex items-center gap-1 shadow-md">
                    <CheckCircle2 size={12} />
                    <span>تم الفهم</span>
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-white font-bold text-xs sm:text-sm line-clamp-2 leading-snug">
                    {v.title}
                  </h4>
                  <p className="text-slate-400 text-[11px] mt-1 truncate">{v.channel_title}</p>
                </div>

                {/* Rating & Verification Footer */}
                <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                  {userRating ? (
                    <div className="flex items-center gap-1 text-amber-400 font-black">
                      <Star size={13} className="fill-amber-400" />
                      <span>{userRating.rating}/5</span>
                      <span className="text-[10px] text-slate-400 font-normal mr-1">({userRating.feedback || 'مفهوم'})</span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-500 font-bold">لم يتم التقييم بعد</span>
                  )}
                  <span className="text-[11px] font-bold text-emerald-400 group-hover:underline">مشاهدة وتدقيق ←</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Video Player Modal / Fullscreen Container */}
      {activeVideo && (
        <div
          ref={containerRef}
          className={`fixed inset-0 z-50 bg-black/95 flex flex-col justify-between overflow-y-auto transition-all ${
            isFullscreen || isLandscape ? 'p-0' : 'p-2 sm:p-4 md:p-6'
          }`}
          onClick={() => setActiveVideo(null)}
        >
          <div
            className={`w-full max-w-5xl mx-auto rounded-none sm:rounded-3xl overflow-hidden bg-slate-950 border border-white/10 shadow-2xl flex flex-col ${
              isFullscreen ? 'h-full max-w-none rounded-none border-none' : ''
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Control Header */}
            <div className="px-3 sm:px-4 py-2 sm:py-3 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 z-10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black text-white truncate">
                  {activeVideo.title}
                </h3>
              </div>

              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                {/* Rotate / Fullscreen to Landscape button for mobile */}
                <button
                  onClick={toggleFullscreenLandscape}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                  title="عرض أفقي بكامل الشاشة (Landscape)"
                >
                  <Smartphone className="w-3.5 h-3.5 rotate-90" />
                  <span className="hidden sm:inline">{isFullscreen ? 'تصغير' : 'عرض أفقي ملء الشاشة'}</span>
                </button>

                {/* Standard Fullscreen Button */}
                <button
                  onClick={toggleFullscreenLandscape}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                  title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                >
                  {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>

                {/* Close Button */}
                <button
                  onClick={() => setActiveVideo(null)}
                  className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 transition-colors"
                  title="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Video Iframe — Fills height dynamically on mobile landscape */}
            <div className={`w-full bg-black relative ${isFullscreen ? 'flex-1 min-h-[50vh]' : 'aspect-video max-h-[65vh]'}`}>
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.video_id || activeVideo.id}?autoplay=1`}
                className="w-full h-full border-0 absolute inset-0"
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
                title={activeVideo.title}
              />
            </div>

            {/* Video Evaluation, Rating & Comprehension Check Section */}
            {(!isFullscreen || !isLandscape) && (
              <div className="p-4 sm:p-5 bg-slate-900/90 border-t border-white/10 space-y-3 shrink-0">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span>تقييم الشرح والتحقق من الاستيعاب</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      قيم مدى وضوح الشرح لتسجيل إنجازك ومساعدتنا في تحسين التوصيات الذكية
                    </p>
                  </div>

                  {/* 5-Star Interactive Rating */}
                  <div className="flex items-center gap-1.5 bg-slate-950/80 px-3 py-1.5 rounded-2xl border border-white/5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setCurrentRating(star)}
                        className="p-1 hover:scale-125 transition-transform"
                        title={`${star} من 5`}
                      >
                        <Star
                          size={18}
                          className={`transition-colors ${
                            star <= currentRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs font-black text-amber-400 mr-2">{currentRating} / 5</span>
                  </div>
                </div>

                {/* Comprehension feedback chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 ml-1">انطباعك:</span>
                  {[
                    'شرح واضح وممتاز 🎯',
                    'أمثلة تطبيقية كافية 💡',
                    'مفهوم وسلس 👍',
                    'يحتاج إعادة مراجعة 🔁',
                    'صعب بعض الشيء ⚠️',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCurrentFeedback(chip)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all ${
                        currentFeedback === chip
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black shadow-sm'
                          : 'bg-slate-950/50 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Verification Checkbox & Save Action */}
                <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => setIsChecked(e.target.checked)}
                      className="w-4 h-4 rounded-lg bg-slate-950 border-white/20 text-emerald-500 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-emerald-500"
                    />
                    <span className="text-xs font-bold text-slate-300">
                      تأكيد مشاهدة الشرح والتحقق من فهم المفاهيم الأساسية
                    </span>
                  </label>

                  <div className="flex items-center gap-2">
                    {showRatingSuccess && (
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 animate-fadeIn">
                        <CheckCircle2 size={14} />
                        <span>تم حفظ التقييم!</span>
                      </span>
                    )}
                    <button
                      onClick={handleSaveRating}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
                    >
                      تأكيد وحفظ
                    </button>
                  </div>
                </div>
              </div>
            )}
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
const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

export function QuestionBank({ questions, userRole, isTest = false }: { questions: any[]; userRole: string; isTest?: boolean }) {
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!questions || !questions.length) {
    return <EmptyState icon={isTest ? ClipboardCheck : HelpCircle} message={isTest ? "لا يوجد اختبار تقييمي لـهذا الدرس حالياً" : "لا توجد أسئلة كتاب لهذا الدرس"} color={isTest ? "text-rose-400" : "text-slate-400"} />;
  }

  const toggleAnswer = (idx: number) => setOpenAnswers(prev => ({ ...prev, [idx]: !prev[idx] }));
  const showAll = () => { const all: Record<number, boolean> = {}; questions.forEach((_, i) => (all[i] = true)); setOpenAnswers(all); };
  const hideAll = () => setOpenAnswers({});
  const allOpen = questions.every((_, i) => openAnswers[i]);

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      const correctOpt = q.correct_option !== undefined ? q.correct_option : q.correctAnswer !== undefined ? q.correctAnswer : q.correct_answer;
      if (userAnswers[idx] !== undefined) {
        if (!q.options || q.options.length === 0) {
          score += 1; // Mark as correct if it's an open question and user has answered
        } else if (
          userAnswers[idx] === correctOpt ||
          String(userAnswers[idx]) === String(correctOpt) ||
          (typeof correctOpt === 'string' && q.options[userAnswers[idx]] === correctOpt)
        ) {
          score += 1;
        }
      }
    });
    return Math.round((score / Math.max(1, questions.length)) * 100);
  };

  return (
    <div className="w-full max-w-5xl mx-auto p-2 sm:p-6 space-y-6" dir="rtl">
      {/* Quiz Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/90 backdrop-blur-xl border border-white/20 shadow-2xl p-5 rounded-3xl">
        <div>
          <h3 className="text-white font-black text-base sm:text-lg flex items-center gap-2">
            {isTest ? <ClipboardCheck className="text-rose-400 w-6 h-6" /> : <HelpCircle className="text-amber-400 w-6 h-6" />}
            {isTest ? 'الاختبار التقييمي للدرس' : 'بنك أسئلة الدرس'}
          </h3>
          <p className="text-slate-200 text-sm mt-1.5 font-medium">إجمالي الأسئلة: <span className="text-white font-black bg-white/10 px-2 py-0.5 rounded-lg mr-1">{questions.length}</span> سؤال</p>
        </div>

        <div className="flex items-center gap-3">
          {!isTest && (
            <button
              onClick={allOpen ? hideAll : showAll}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-black border border-white/20 transition-all shadow-md focus:ring-2 focus:ring-white/50 active:scale-95"
            >
              {allOpen ? 'إخفاء جميع الإجابات' : 'كشف جميع الإجابات'}
            </button>
          )}

          {isTest && !submitted && (
            <button
              onClick={() => setSubmitted(true)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 text-sm font-black shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-all focus:ring-4 focus:ring-emerald-400/50 active:scale-95"
            >
              تسليم الإجابات والتقييم
            </button>
          )}
        </div>
      </div>

      {/* Test Score Card */}
      {isTest && submitted && (
        <div className="p-8 rounded-3xl bg-slate-900/95 backdrop-blur-xl border-2 border-emerald-500 text-center space-y-4 shadow-[0_0_40px_rgba(16,185,129,0.3)]">
          <Award className="mx-auto text-emerald-400 w-16 h-16 drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]" />
          <h4 className="text-3xl font-black text-white tracking-wide">درجة الإتقان: <span className="text-emerald-400 font-extrabold">{calculateScore()}%</span></h4>
          <p className="text-slate-100 text-base font-medium leading-relaxed">أحسنت يا بطل! استمر في التعلم لتحقيق أعلى الدرجات دائماً.</p>
          <div className="pt-4">
            <button
              onClick={() => { setSubmitted(false); setUserAnswers({}); }}
              className="px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black rounded-2xl border border-emerald-400 focus:ring-4 focus:ring-emerald-500/50 shadow-lg transition-all active:scale-95"
            >
              إعادة الاختبار ↺
            </button>
          </div>
        </div>
      )}

      {/* Question Items */}
      <div className="space-y-6">
        {questions.map((q, idx) => {
          const isOpen = openAnswers[idx];
          const chosen = userAnswers[idx];
          
          // Normalize question fields
          const qText = q.question || q.question_text || q.text || 'سؤال غير متوفر';
          const qCorrect = q.correct_option !== undefined ? q.correct_option : q.correctAnswer !== undefined ? q.correctAnswer : q.correct_answer;
          const qAnswer = q.answer || q.modelAnswer || q.sample_answer || q.explanation || (typeof qCorrect === 'string' && (!q.options || q.options.length === 0) ? qCorrect : null);
          
          return (
            <div key={idx} className="glass-card rounded-3xl p-6 sm:p-8 border border-slate-600 bg-slate-900 shadow-xl space-y-5 relative overflow-hidden focus-within:border-indigo-500">
              <div className="absolute top-0 right-0 w-40 h-40 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
              
              <div className="flex items-start gap-4">
                <span className="w-9 h-9 rounded-2xl bg-slate-800 border border-slate-600 text-slate-100 text-sm font-black flex items-center justify-center shrink-0 shadow-md">
                  {idx + 1}
                </span>
                <p className="text-white font-black text-base sm:text-xl flex-1 leading-relaxed tracking-wide pt-0.5">{qText}</p>
              </div>

              {/* Options for Multiple Choice */}
              {q.options && q.options.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-3">
                  {q.options.map((opt: string, optIdx: number) => {
                    const isSelected = chosen === optIdx;
                    const letter = ARABIC_LETTERS[optIdx] || String(optIdx + 1);
                    const isThisOptionCorrect = optIdx === qCorrect || String(optIdx) === String(qCorrect) || (typeof qCorrect === 'string' && opt === qCorrect);

                    let btnContainerClass = "bg-slate-900 border-slate-600 text-slate-100 hover:bg-slate-800 hover:border-indigo-400 hover:text-white";
                    let badgeClass = "bg-slate-700 text-slate-100 border-slate-600";
                    let statusLabel = null;

                    if (isTest && submitted) {
                      if (isThisOptionCorrect) {
                        btnContainerClass = "bg-emerald-950 border-emerald-500 text-emerald-50 font-black shadow-md";
                        badgeClass = "bg-emerald-700 text-white border-emerald-800";
                        statusLabel = <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-black shadow-sm"><CheckCircle className="w-4 h-4" /><span>إجابة صحيحة</span></span>;
                      } else if (isSelected) {
                        btnContainerClass = "bg-rose-950 border-rose-500 text-rose-50 font-black shadow-md";
                        badgeClass = "bg-rose-700 text-white border-rose-800";
                        statusLabel = <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-700 text-white text-xs font-black shadow-sm"><X className="w-4 h-4" /><span>إجابة خاطئة</span></span>;
                      }
                    } else if (isSelected) {
                      btnContainerClass = "bg-indigo-950 border-indigo-400 text-indigo-50 font-black shadow-md";
                      badgeClass = "bg-indigo-600 text-white border-indigo-700";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => !submitted && setUserAnswers(prev => ({ ...prev, [idx]: optIdx }))}
                        className={`p-4 rounded-2xl border-2 text-sm sm:text-base font-bold text-right transition-all flex items-center justify-between gap-3 ${btnContainerClass}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 border ${badgeClass} transition-colors`}>
                            {letter}
                          </span>
                          <span className="leading-relaxed truncate-3-lines">{opt}</span>
                        </div>
                        {statusLabel}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="pt-2">
                  <label htmlFor={`q-open-${idx}`} className="sr-only">إجابتك</label>
                  <textarea
                    id={`q-open-${idx}`}
                    rows={4}
                    disabled={submitted}
                    value={(chosen as unknown as string) || ''}
                    onChange={e => setUserAnswers(prev => ({ ...prev, [idx]: e.target.value as unknown as number }))}
                    placeholder="اكتب إجابتك هنا..."
                    className="w-full text-right p-4 sm:p-5 rounded-2xl border-2 border-slate-600 bg-slate-950 text-white font-medium text-base sm:text-lg outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/25 transition-colors disabled:bg-slate-900 disabled:text-slate-400 disabled:cursor-not-allowed placeholder:text-slate-500"
                  />
                </div>
              )}

              {/* Answer Box / Reveal */}
              {qAnswer && (!isTest || submitted) && (
                <div className="pt-4 border-t border-slate-700 mt-4">
                  {!isTest && (
                    <button
                      onClick={() => toggleAnswer(idx)}
                      className="text-sm font-black text-indigo-300 hover:text-indigo-200 flex items-center gap-2 transition-colors py-1 px-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 hover:bg-indigo-900/50"
                    >
                      <span>{isOpen ? 'إخفاء الإجابة النموذجية ▴' : 'عرض الإجابة النموذجية ▾'}</span>
                    </button>
                  )}
                  {(isOpen || (isTest && submitted)) && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-5 rounded-2xl bg-emerald-950/80 border-2 border-emerald-500 text-emerald-50 text-sm sm:text-base font-bold leading-relaxed shadow-xl">
                      <div className="flex items-center gap-2 mb-2 text-emerald-400 font-black text-xs sm:text-sm">
                        <CheckCircle className="w-4 h-4" />
                        <span>الإجابة النموذجية المعتمدة:</span>
                      </div>
                      <p className="font-extrabold pr-6">{qAnswer}</p>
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
  const pagesBase = customBuckets.classrooms || customBuckets.classroom || CLOUDFLARE_PAGES_BASE || 'https://courseviewer-cf-pages.pages.dev';
  const url = generateCloudflareClassroomUrl(activeItem || id, data, pagesBase);

  if (!url) return <EmptyState icon={Users} message="لا توجد أنشطة فصل تفاعلية لهذا الدرس" color="text-slate-400" />;

  return (
    <div className="w-full h-full min-h-full relative bg-slate-950 border-0 overflow-hidden" dir="rtl">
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

// ─── Simulations / External Lab Viewer ────────────────────────────
export function SimulationViewer({ simulations = [] }: { simulations?: any[] }) {
  const sims = Array.isArray(simulations) ? simulations : [];
  const [activeIdx, setActiveIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showDocs, setShowDocs] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = sims[activeIdx] || sims[0];
  const url = active?.url || (active?.bucket_path ? resolveUrl(active.bucket_path) : '');
  const hasDocs = !!(active?.doc_url || active?.learning_goals || active?.description);

  // Subject + grade metadata for badges
  const GRADES = ['ابتدائي', 'متوسط', 'ثانوي', 'جامعي'];
  const SUBJECT_STYLE: Record<string, { label: string; color: string; bg: string; border: string }> = {
    physics: { label: 'فيزياء', color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' },
    chemistry: { label: 'كيمياء', color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' },
    biology: { label: 'أحياء', color: 'text-green-400', bg: 'bg-green-500/15', border: 'border-green-500/30' },
    math: { label: 'رياضيات', color: 'text-indigo-400', bg: 'bg-indigo-500/15', border: 'border-indigo-500/30' },
  };
  const primarySubject = (active?.subject || '').split(',')[0].trim();
  const st = SUBJECT_STYLE[primarySubject] || { label: 'محاكاة', color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' };
  const gradeLabel = (() => {
    if (active?.grade_label) return active.grade_label;
    const lo = active?.grade_low, hi = active?.grade_high;
    if (lo !== undefined && hi !== undefined) {
      return lo === hi ? (GRADES[lo] || '') : `${GRADES[lo] || lo} – ${GRADES[hi] || hi}`;
    }
    return '';
  })();

  useEffect(() => {
    const handleFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  useEffect(() => {
    setActiveIdx(0);
    setLoading(true);
    setLoadFailed(false);
  }, [sims.length]);

  // Timeout-based load-failure detection (external site blocked / slow)
  useEffect(() => {
    setLoading(true);
    setLoadFailed(false);
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    loadTimerRef.current = setTimeout(() => setLoadFailed(true), 15000);
    return () => { if (loadTimerRef.current) clearTimeout(loadTimerRef.current); };
  }, [activeIdx, iframeKey, url]);

  const handleLoad = () => {
    setLoading(false);
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      try {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
        if (screen.orientation && 'lock' in screen.orientation) {
          await (screen.orientation as any).lock('landscape').catch(() => {});
        }
      } catch { setIsFullscreen(true); }
    } else {
      try {
        await document.exitFullscreen();
        setIsFullscreen(false);
        if (screen.orientation && 'unlock' in screen.orientation) {
          (screen.orientation as any).unlock();
        }
      } catch { setIsFullscreen(false); }
    }
  };

  if (sims.length === 0) {
    return <EmptyState icon={Cpu} message="لا توجد محاكاة تفاعلية لهذا الدرس" color="text-slate-400" />;
  }
  if (!url) {
    return <EmptyState icon={Cpu} message="تعذر تحميل رابط المحاكاة" color="text-slate-400" />;
  }

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all select-none ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full'}`}
      dir="rtl"
    >
      {/* ── Toolbar ── */}
      <div className="h-12 bg-slate-900/95 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300 z-30">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <div className={`p-1.5 rounded-lg ${st.bg} ${st.color}`}>
              <FlaskConical size={15} />
            </div>
            <span className="font-extrabold text-white truncate max-w-[160px] sm:max-w-[300px]">{active.title || 'محاكاة تفاعلية'}</span>
          </div>
          {sims.length > 1 && (
            <div className="flex items-center gap-1.5 border-r border-white/10 pr-3 mr-1 overflow-x-auto no-scrollbar">
              <span className="text-[11px] text-slate-400 font-normal shrink-0">المحاكاة:</span>
              {sims.map((s: any, idx: number) => {
                const isSel = activeIdx === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => { setActiveIdx(idx); setLoading(true); }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border whitespace-nowrap ${isSel ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-black' : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'}`}
                  >
                    {s.title || `محاكاة ${idx + 1}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => { setLoading(true); setIframeKey((k) => k + 1); }}
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="إعادة تشغيل"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="فتح في نافذة مستقلة"
          >
            <ExternalLink size={14} />
          </a>
          <button
            onClick={toggleFullscreen}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* ── Simulation Iframe ── */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-slate-950">
        {loading && !loadFailed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-sm space-y-3">
            <Loader2 className="w-9 h-9 text-cyan-400 animate-spin" />
            <p className="text-xs font-bold text-slate-300">جاري تحميل المحاكاة...</p>
          </div>
        )}
        {loading && loadFailed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/95 space-y-3 px-6 text-center">
            <AlertCircle className="w-10 h-10 text-amber-400" />
            <p className="text-sm font-bold text-slate-200">تعذّر تحميل المحاكاة داخل التطبيق</p>
            <p className="text-xs text-slate-400 max-w-sm">قد يكون الموقع الخارجي محجوبًا أو بطيئًا. جرّب فتحها في نافذة مستقلة.</p>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 px-3 py-2 rounded-xl transition-colors"
              >
                <ExternalLink size={14} /> فتح في نافذة مستقلة
              </a>
              <button
                onClick={() => { setLoading(true); setLoadFailed(false); setIframeKey((k) => k + 1); }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-white/10 px-3 py-2 rounded-xl transition-colors"
              >
                <RefreshCw size={14} /> إعادة المحاولة
              </button>
            </div>
          </div>
        )}
        <iframe
          key={iframeKey}
          src={url}
          title={active.title || 'Simulation'}
          onLoad={handleLoad}
          className="w-full h-full border-0 absolute top-0 left-0 block bg-slate-950"
          allow="autoplay; encrypted-media; fullscreen; microphone; camera; clipboard-write"
          allowFullScreen
        />
      </div>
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

export function EngyupLesson({
  lessonId,
  userId,
  displayName,
  unitCode,
  courseSlug,
  onComplete,
  onActivityComplete,
  onExit,
}: {
  lessonId: string;
  userId: string;
  displayName: string;
  unitCode?: string;
  courseSlug?: string;
  onComplete?: (lessonId: string) => void;
  onActivityComplete?: (activityId: string) => void;
  onExit?: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchEmbedToken() {
      try {
        setLoading(true);
        // Calls the backend which holds the API key securely and resolves the lesson mapping
        const res = await fetch('/api/engyup/embed-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lesson_id: lessonId,
            user_id: userId,
            display_name: displayName,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to fetch embed token');
        }

        const data = await res.json();
        setEmbedUrl(data.embed_url || data.embedUrl || null);
        setActivities(data.activities || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    if (lessonId && userId) {
      fetchEmbedToken();
    }
  }, [lessonId, userId, displayName]);

  // Send the lesson activities + context into the Engyup iframe via postMessage.
  const sendInit = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({
        type: 'ENGYUP_INIT',
        payload: {
          context: { lessonId, unitCode, courseSlug },
          data: { activities },
        },
      }, '*');
    }
  }, [activities, lessonId, unitCode, courseSlug]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { type, payload } = event.data || {};

      switch (type) {
        case 'ENGYUP_READY':
          sendInit();
          break;
        case 'ENGYUP_ACTIVITY_COMPLETE':
          onActivityComplete?.(payload?.activityId);
          break;
        case 'ENGYUP_COMPLETED':
          onComplete?.(payload?.lessonId);
          break;
        case 'ENGYUP_EXIT':
          onExit?.();
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [sendInit, onComplete, onActivityComplete, onExit]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[600px] bg-slate-900 rounded-xl border border-white/10">
        <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error || !embedUrl) {
    return (
      <div className="flex items-center justify-center h-[600px] bg-red-950/30 rounded-xl border border-red-500/20">
        <p className="text-red-400 font-semibold">{error || 'Something went wrong'}</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-full relative bg-slate-950 border-0 overflow-hidden" dir="rtl">
      {/* Header bar (classroom-view style) */}
      <div className="absolute top-4 right-4 z-10 bg-slate-900/90 px-4 py-2 rounded-2xl text-slate-200 font-bold text-sm border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Dices size={16} className="text-cyan-400" />
          <span>الأنشطة اللغوية التفاعلية (Engyup)</span>
        </div>
        {activities.length > 0 && (
          <span className="text-xs text-slate-400 font-normal bg-slate-800/80 border border-white/5 px-2 py-0.5 rounded-full">{activities.length} نشاط</span>
        )}
      </div>

      {onExit && (
        <div className="absolute top-4 left-4 z-10">
          <button
            onClick={onExit}
            className="bg-slate-800/80 hover:bg-slate-700 text-white px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur transition-colors border border-white/10"
          >
            إغلاق التطبيق
          </button>
        </div>
      )}

      <iframe
        ref={iframeRef}
        src={embedUrl}
        onLoad={sendInit}
        className="w-full h-full min-h-[600px] border-0"
        allow="autoplay; microphone"
        title="Engyup Lesson Player"
      />
    </div>
  );
}

// ─── Engyup activity cards (renders the engyup lesson's activities as tiles) ───

const ENGYUP_ACTIVITY_META: Record<string, { label: string; icon: any; color: string }> = {
  mcq: { label: 'اختيار من متعدد', icon: HelpCircle, color: 'sky' },
  flashcard: { label: 'بطاقات تعليمية', icon: Layers, color: 'amber' },
  'gap-fill': { label: 'أكمل الفراغ', icon: PenTool, color: 'emerald' },
  gap_fill: { label: 'أكمل الفراغ', icon: PenTool, color: 'emerald' },
  'true-false': { label: 'صح أم خطأ', icon: CheckCircle, color: 'rose' },
  true_false: { label: 'صح أم خطأ', icon: CheckCircle, color: 'rose' },
  'match-pairs': { label: 'طابق الأزواج', icon: LayoutList, color: 'purple' },
  match_pairs: { label: 'طابق الأزواج', icon: LayoutList, color: 'purple' },
  'word-order': { label: 'ترتيب الكلمات', icon: LayoutList, color: 'indigo' },
  word_order: { label: 'ترتيب الكلمات', icon: LayoutList, color: 'indigo' },
  'reading-passage': { label: 'قراءة النص', icon: BookOpen, color: 'cyan' },
  reading_passage: { label: 'قراءة النص', icon: BookOpen, color: 'cyan' },
  'category-sort': { label: 'تصنيف الكلمات', icon: LayoutList, color: 'emerald' },
  category_sort: { label: 'تصنيف الكلمات', icon: LayoutList, color: 'emerald' },
  'dialogue-read': { label: 'قراءة الحوار', icon: Users, color: 'sky' },
  dialogue_read: { label: 'قراءة الحوار', icon: Users, color: 'sky' },
  'transform-sentence': { label: 'تحويل الجملة', icon: PenTool, color: 'purple' },
  transform_sentence: { label: 'تحويل الجملة', icon: PenTool, color: 'purple' },
  'image-label': { label: 'تسمية الصورة', icon: Image, color: 'rose' },
  image_label: { label: 'تسمية الصورة', icon: Image, color: 'rose' },
  'guessing-game': { label: 'لعبة التخمين', icon: Dices, color: 'amber' },
  guessing_game: { label: 'لعبة التخمين', icon: Dices, color: 'amber' },
  'reading-sequence': { label: 'تسلسل القراءة', icon: BookOpen, color: 'indigo' },
  reading_sequence: { label: 'تسلسل القراءة', icon: BookOpen, color: 'indigo' },
  'sentence-builder': { label: 'بناء الجمل', icon: PenTool, color: 'cyan' },
  sentence_builder: { label: 'بناء الجمل', icon: PenTool, color: 'cyan' },
  'word-association': { label: 'ترابط الكلمات', icon: Sparkles, color: 'purple' },
  word_association: { label: 'ترابط الكلمات', icon: Sparkles, color: 'purple' },
  'pronunciation-practice': { label: 'تدريب النطق', icon: MonitorPlay, color: 'emerald' },
  pronunciation_practice: { label: 'تدريب النطق', icon: MonitorPlay, color: 'emerald' },
  'listening-comprehension': { label: 'فهم الاستماع', icon: MonitorPlay, color: 'sky' },
  listening_comprehension: { label: 'فهم الاستماع', icon: MonitorPlay, color: 'sky' },
  'spelling-bee': { label: 'تحدي التهجئة', icon: Star, color: 'amber' },
  spelling_bee: { label: 'تحدي التهجئة', icon: Star, color: 'amber' },
  dictation: { label: 'الإملاء', icon: PenTool, color: 'rose' },
  'conversation-sim': { label: 'محادثة تفاعلية', icon: Users, color: 'cyan' },
  conversation_sim: { label: 'محادثة تفاعلية', icon: Users, color: 'cyan' },
  'picture-description': { label: 'وصف الصورة', icon: Image, color: 'indigo' },
  picture_description: { label: 'وصف الصورة', icon: Image, color: 'indigo' },
};

const ENGYUP_COLORS: Record<string, { card: string; icon: string }> = {
  emerald: { card: 'from-emerald-500/20 to-emerald-600/5 border-emerald-400/30', icon: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
  sky: { card: 'from-sky-500/20 to-sky-600/5 border-sky-400/30', icon: 'bg-sky-500/20 text-sky-300 border-sky-400/30' },
  cyan: { card: 'from-cyan-500/20 to-cyan-600/5 border-cyan-400/30', icon: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30' },
  amber: { card: 'from-amber-500/20 to-amber-600/5 border-amber-400/30', icon: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
  rose: { card: 'from-rose-500/20 to-rose-600/5 border-rose-400/30', icon: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
  purple: { card: 'from-purple-500/20 to-purple-600/5 border-purple-400/30', icon: 'bg-purple-500/20 text-purple-300 border-purple-400/30' },
  indigo: { card: 'from-indigo-500/20 to-indigo-600/5 border-indigo-400/30', icon: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30' },
};

export function EngyupActivities({ activities }: { activities: any[] }) {
  if (!activities || !activities.length) {
    return <EmptyState icon={Dices} message="لا توجد أنشطة لغوية تفاعلية لهذا الدرس" color="text-slate-400" />;
  }

  return (
    <div className="p-4 sm:p-6" dir="rtl">
      <div className="flex items-center gap-2 mb-4">
        <Dices className="text-cyan-400 w-5 h-5" />
        <h3 className="text-white font-black text-sm sm:text-base">الأنشطة اللغوية التفاعلية (Engyup)</h3>
        <span className="text-slate-400 text-xs font-bold bg-slate-800/80 border border-white/10 px-2 py-0.5 rounded-full">{activities.length} نشاط</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {activities.map((act, i) => {
          const type = act.type || act.activity_type || 'other';
          const meta = ENGYUP_ACTIVITY_META[type] || { label: type || 'نشاط', icon: Dices, color: 'cyan' };
          const Icon = meta.icon;
          const col = ENGYUP_COLORS[meta.color] || ENGYUP_COLORS.cyan;
          const d = act.difficulty;
          const difficultyLabel = d === 'beginner' || d === 'easy' ? 'مبتدئ' : d === 'intermediate' || d === 'medium' ? 'متوسط' : d === 'advanced' || d === 'hard' ? 'متقدم' : '';

          return (
            <div
              key={act.id || i}
              className={`group relative rounded-2xl border bg-gradient-to-br ${col.card} p-4 flex flex-col gap-2 shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl`}
            >
              <div className="flex items-center justify-between">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${col.icon}`}>
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2.2} />
                </div>
                <span className="text-[10px] font-black text-white bg-black/30 px-2 py-0.5 rounded-full">{act.xp_reward ?? 10} XP</span>
              </div>

              <div className="flex-1">
                <p className="text-white text-xs sm:text-sm font-black leading-snug">{act.title || meta.label}</p>
                {act.instruction && <p className="text-slate-400 text-[10px] sm:text-xs mt-1 leading-relaxed line-clamp-2">{act.instruction}</p>}
              </div>

              {difficultyLabel && (
                <span className="text-[10px] font-bold text-white/70 bg-black/20 px-2 py-0.5 rounded-full w-fit">{difficultyLabel}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
