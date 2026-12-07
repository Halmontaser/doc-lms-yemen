import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  LayoutList,
  Columns,
  Square,
  Printer,
  ImageOff,
  X,
  HardDrive,
  Loader2,
} from 'lucide-react';
import {
  cleanUnitCode,
  cleanLessonCode,
  generatePageImageCandidates,
} from '../../lib/utils';
import { GifLoader } from '../../components/GifLoader';
import {
  checkCvPagesRangeCached,
  getCvPageImageObjectUrl,
} from '../../lib/courseviewerStorage';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { NoActivityAvailable } from '../../components/renderers/EmptyState';
import { emitCourseViewerAssetEvent } from '../../features/student-tracking/courseviewer2Bridge';

export interface LocalPrintedPagesPlayerProps {
  subject: string;
  unit: string;
  lesson: string;
  startPage: number;
  endPage: number;
}

export function LocalPrintedPagesPlayer({
  subject,
  unit,
  lesson,
  startPage: rawStart,
  endPage: rawEnd,
}: LocalPrintedPagesPlayerProps) {
  const { isOnline } = useNetworkStatus();
  const s = (subject || '').trim();
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  const parsedStart = rawStart !== undefined && rawStart !== null && String(rawStart).trim() !== '' ? Number(rawStart) : NaN;
  const startPage = Number.isFinite(parsedStart) && parsedStart >= 0 ? Math.trunc(parsedStart) : 1;
  const parsedEnd = rawEnd !== undefined && rawEnd !== null && String(rawEnd).trim() !== '' ? Number(rawEnd) : NaN;
  const endPage = Number.isFinite(parsedEnd) && parsedEnd >= startPage ? Math.trunc(parsedEnd) : startPage;
  const totalPages = Math.max(1, endPage - startPage + 1);

  const [currentPage, setCurrentPage] = useState(startPage);
  const [layoutMode, setLayoutMode] = useState<'vertical' | 'horizontal'>('vertical');
  const [spreadMode, setSpreadMode] = useState<'single' | 'dual'>('single');
  const [imgWidth, setImgWidth] = useState<600 | 900 | 1200>(900);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [lightboxPage, setLightboxPage] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(100);

  const [candidateIdx, setCandidateIdx] = useState<Record<number, number>>({});
  const [failedPages, setFailedPages] = useState<Record<number, boolean>>({});
  const [localPageUrls, setLocalPageUrls] = useState<Map<number, string>>(new Map());
  const [isOfflinePlaying, setIsOfflinePlaying] = useState(false);
  const [checkingCache, setCheckingCache] = useState(true);

  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const toolbarTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLElement>>(new Map());
  const activeObjectUrlsRef = useRef<string[]>([]);
  const loadGenRef = useRef(0);
  const localPageUrlsRef = useRef(localPageUrls);
  localPageUrlsRef.current = localPageUrls;
  const lastReportedPageKeyRef = useRef<string | null>(null);

  const resetToolbarAutoHide = useCallback(() => {
    if (toolbarTimerRef.current) {
      clearTimeout(toolbarTimerRef.current);
      toolbarTimerRef.current = null;
    }
    setToolbarVisible(true);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      toolbarTimerRef.current = setTimeout(() => setToolbarVisible(false), 3000);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setCurrentPage(startPage);
    setCandidateIdx({});
    setFailedPages({});
  }, [s, u, l, startPage, endPage]);

  useEffect(() => {
    if (isOnline) {
      setCandidateIdx({});
      setFailedPages({});
    }
  }, [isOnline]);

  const loadLocalPages = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setCheckingCache(true);
    for (const url of activeObjectUrlsRef.current) {
      try {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      } catch {}
    }
    activeObjectUrlsRef.current = [];

    const created: string[] = [];
    try {
      if (!s) {
        if (gen === loadGenRef.current) {
          setLocalPageUrls(new Map());
          setIsOfflinePlaying(false);
        }
        return;
      }
      const status = await checkCvPagesRangeCached(s, u, l, startPage, endPage);
      if (gen !== loadGenRef.current) return;

      const map = new Map<number, string>();
      for (const p of status.cachedPages) {
        if (gen !== loadGenRef.current) {
          for (const uUrl of created) {
            try {
              if (uUrl.startsWith('blob:')) URL.revokeObjectURL(uUrl);
            } catch {}
          }
          return;
        }
        const objUrl = await getCvPageImageObjectUrl(s, u, l, p);
        if (objUrl) {
          created.push(objUrl);
          if (gen !== loadGenRef.current) {
            for (const uUrl of created) {
              try {
                if (uUrl.startsWith('blob:')) URL.revokeObjectURL(uUrl);
              } catch {}
            }
            return;
          }
          map.set(p, objUrl);
        }
      }
      if (gen !== loadGenRef.current) {
        for (const uUrl of created) {
          try {
            if (uUrl.startsWith('blob:')) URL.revokeObjectURL(uUrl);
          } catch {}
        }
        return;
      }
      activeObjectUrlsRef.current = created;
      setLocalPageUrls(map);
      setIsOfflinePlaying(map.size > 0);
    } catch {
      for (const uUrl of created) {
        try {
          if (uUrl.startsWith('blob:')) URL.revokeObjectURL(uUrl);
        } catch {}
      }
      if (gen === loadGenRef.current) {
        setLocalPageUrls(new Map());
        setIsOfflinePlaying(false);
      }
    } finally {
      if (gen === loadGenRef.current) {
        setCheckingCache(false);
      }
    }
  }, [s, u, l, startPage, endPage]);

  useEffect(() => {
    loadLocalPages();
    return () => {
      for (const url of activeObjectUrlsRef.current) {
        try {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        } catch {}
      }
      activeObjectUrlsRef.current = [];
    };
  }, [loadLocalPages]);

  const goToNextPage = useCallback(() => {
    setCurrentPage((prev) => Math.min(endPage, prev + (spreadMode === 'dual' ? 2 : 1)));
  }, [endPage, spreadMode]);

  const goToPrevPage = useCallback(() => {
    setCurrentPage((prev) => Math.max(startPage, prev - (spreadMode === 'dual' ? 2 : 1)));
  }, [startPage, spreadMode]);

  useEffect(() => {
    if (layoutMode !== 'vertical' || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageNum = Number(entry.target.getAttribute('data-page-num'));
            if (!isNaN(pageNum)) setCurrentPage(pageNum);
          }
        });
      },
      { root: scrollContainerRef.current, threshold: 0.4 }
    );
    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [layoutMode, totalPages, startPage]);

  useEffect(() => {
    if (!s || checkingCache) return;
    const reportKey = `${s}/${u}/${l}:${currentPage}`;
    if (lastReportedPageKeyRef.current === reportKey) return;
    lastReportedPageKeyRef.current = reportKey;

    emitCourseViewerAssetEvent({
      activityType: 'printed',
      action: 'page_viewed',
      subject: s,
      unit: u,
      lesson: l,
      isOfflinePlaying: isOfflinePlaying || localPageUrlsRef.current.has(currentPage),
      pageNumber: currentPage,
    });
  }, [s, u, l, currentPage, checkingCache, isOfflinePlaying]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxPage !== null) {
        if (e.key === 'Escape') setLightboxPage(null);
        else if (e.key === 'ArrowLeft') setLightboxPage((p) => (p !== null ? Math.min(endPage, p + 1) : null));
        else if (e.key === 'ArrowRight') setLightboxPage((p) => (p !== null ? Math.max(startPage, p - 1) : null));
        return;
      }
      if (layoutMode === 'horizontal') {
        if (e.key === 'ArrowLeft') goToNextPage();
        else if (e.key === 'ArrowRight') goToPrevPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [layoutMode, lightboxPage, endPage, startPage, goToNextPage, goToPrevPage]);

  const getOnlineCandidates = (pageNum: number, widthOverride?: 600 | 900 | 1200) => {
    // Strictly direct R2 URLs (no /pages/ worker path)
    return generatePageImageCandidates(s, u, l, pageNum, startPage, widthOverride || imgWidth)
      .filter((c) => c.startsWith('https://'));
  };

  const handleImageError = (pageNum: number) => {
    if (!isOnline) {
      setFailedPages((prev) => ({ ...prev, [pageNum]: true }));
      return;
    }
    const candidates = getOnlineCandidates(pageNum);
    const currentIdx = candidateIdx[pageNum] || 0;
    if (currentIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => ({ ...prev, [pageNum]: currentIdx + 1 }));
    } else {
      setFailedPages((prev) => ({ ...prev, [pageNum]: true }));
    }
  };

  const getPageSrc = (pageNum: number, widthOverride?: 600 | 900 | 1200): string | null => {
    if (localPageUrls.has(pageNum)) {
      return localPageUrls.get(pageNum)!;
    }
    if (!isOnline) return null;
    const candidates = getOnlineCandidates(pageNum, widthOverride);
    const idx = candidateIdx[pageNum] || 0;
    return candidates[Math.min(idx, candidates.length - 1)] || null;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
    }
    resetToolbarAutoHide();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
    const diffY = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX > 0) goToPrevPage();
      else goToNextPage();
    }
  };

  if (!s) {
    return <NoActivityAvailable message="لا يوجد نشاط متاح حالياً" />;
  }

  if (checkingCache) {
    return (
      <GifLoader
        size="lg"
        dark
        label="جاري تجهيز صفحات الكتاب..."
        className="w-full h-full min-h-[450px] bg-slate-950"
      />
    );
  }

  // Strictly block opening if offline and no cached pages exist
  if (!isOnline && localPageUrls.size === 0) {
    return (
      <NoActivityAvailable
        offlineBlocked={true}
        message="صفحات الكتاب غير محفوظة بدون إنترنت"
        subtitle="يرجى تحميل الوحدة أولاً أو الاتصال بالإنترنت لعرض صفحات الكتاب المدرسي."
      />
    );
  }

  const pagesList = Array.from({ length: totalPages }, (_, i) => startPage + i);
  const allPagesFailed = pagesList.every((p) => failedPages[p] || !getPageSrc(p));

  if (allPagesFailed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] bg-slate-950 gap-3" dir="rtl">
        <NoActivityAvailable
          message="لا يوجد نشاط متاح حالياً"
          subtitle="لا تتوفر صفحات مطبوعة لهذا الدرس في الوقت الحالي."
        />
        {isOnline && (
          <button
            type="button"
            onClick={() => {
              setCandidateIdx({});
              setFailedPages({});
              loadLocalPages();
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg"
          >
            إعادة المحاولة
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onPointerDown={resetToolbarAutoHide}
      onScroll={resetToolbarAutoHide}
      className="flex flex-col h-full min-h-[540px] w-full bg-slate-950 text-slate-100 select-none overflow-hidden relative"
      dir="rtl"
    >
      {/* Floating Toolbar */}
      <aside
        onPointerDown={resetToolbarAutoHide}
        className={`fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 sm:gap-1.5 px-3 py-1.5 bg-slate-900/90 backdrop-blur-xl border border-slate-700/60 shadow-2xl rounded-2xl transition-all duration-300 max-w-[95vw] overflow-x-auto ${
          isMobile && !toolbarVisible ? 'opacity-0 -translate-y-12 pointer-events-none' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLayoutMode('vertical')}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'vertical' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="عرض رأسي متصل"
          >
            <LayoutList className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">متصل</span>
          </button>

          <button
            type="button"
            onClick={() => { setLayoutMode('horizontal'); setSpreadMode('single'); }}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'horizontal' && spreadMode === 'single' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="صفحة واحدة"
          >
            <Square className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">صفحة</span>
          </button>

          <button
            type="button"
            onClick={() => { setLayoutMode('horizontal'); setSpreadMode('dual'); }}
            className={`p-1.5 rounded-lg text-xs transition flex items-center gap-1 ${
              layoutMode === 'horizontal' && spreadMode === 'dual' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            title="صفحتان متقابلتان"
          >
            <Columns className="w-4 h-4" />
            <span className="text-[11px] font-bold hidden md:inline">صفحتان</span>
          </button>
        </div>

        <div className="h-4 w-px bg-slate-700/70 mx-0.5" />

        <div className="px-2 py-0.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] font-mono font-bold text-cyan-400 flex items-center gap-1 shrink-0">
          <span>صفحة</span>
          <span className="text-white">{currentPage}</span>
          <span className="text-slate-500">/</span>
          <span className="text-slate-400">{endPage}</span>
        </div>

        <div className="h-4 w-px bg-slate-700/70 mx-0.5" />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            title="تصغير"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel(100)}
            className="text-[10px] font-mono px-1 py-0.5 text-slate-300 hover:text-white rounded transition"
            title="إعادة ضبط"
          >
            {zoomLevel}%
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(200, z + 10))}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            title="تكبير"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {isOnline && (
          <>
            <div className="h-4 w-px bg-slate-700/70 mx-0.5" />
            <select
              value={imgWidth}
              onChange={(e) => setImgWidth(Number(e.target.value) as 600 | 900 | 1200)}
              className="text-[11px] bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-1.5 py-1 outline-none focus:border-cyan-500 cursor-pointer"
              title="جودة العرض"
            >
              <option value={600}>جودة قياسية</option>
              <option value={900}>جودة متوسطة</option>
              <option value={1200}>جودة عالية</option>
            </select>
          </>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition hidden sm:inline-flex"
          title="طباعة"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          title="ملء الشاشة"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {isOfflinePlaying && (
          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-bold text-emerald-300 shrink-0"
            title="متاح بدون إنترنت"
          >
            <HardDrive className="w-3 h-3 text-emerald-400" />
            <span className="hidden sm:inline">محفوظ محلياً</span>
          </div>
        )}
      </aside>

      {/* Main Canvas */}
      <main
        ref={scrollContainerRef}
        className="flex-1 overflow-auto bg-slate-950 relative w-full h-full custom-scrollbar"
      >
        {layoutMode === 'vertical' && (
          <div
            className="w-full max-w-4xl mx-auto flex flex-col items-center pt-14 pb-20 transition-transform duration-200"
            style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
          >
            {pagesList.map((pageNum) => {
              const src = getPageSrc(pageNum);
              return (
                <div
                  key={pageNum}
                  id={`page-${pageNum}`}
                  data-page-num={pageNum}
                  ref={(el) => {
                    if (el) pageRefs.current.set(pageNum, el);
                    else pageRefs.current.delete(pageNum);
                  }}
                  className="w-full relative group border-b border-slate-900/50 flex flex-col items-center justify-center"
                >
                  <div className="absolute top-3 right-4 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-mono font-bold text-slate-300 border border-white/10 opacity-60 group-hover:opacity-100 transition-opacity pointer-events-none">
                    صفحة {pageNum}
                  </div>
                  <div
                    onDoubleClick={() => setLightboxPage(pageNum)}
                    className="w-full flex items-center justify-center bg-slate-950 cursor-zoom-in overflow-hidden"
                  >
                    {failedPages[pageNum] || !src ? (
                      <div className="p-16 flex flex-col items-center justify-center text-slate-500 gap-2 text-center">
                        <ImageOff className="w-12 h-12 text-slate-600" />
                        <span className="text-xs font-bold">صفحة {pageNum} غير متوفرة حالياً</span>
                      </div>
                    ) : (
                      <img
                        src={src}
                        alt={`صفحة ${pageNum}`}
                        className="w-full h-auto max-w-full object-contain block shadow-xl"
                        loading="eager"
                        onError={() => handleImageError(pageNum)}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {layoutMode === 'horizontal' && (
          <div className="w-full h-full flex items-center justify-center p-4 sm:p-8 pt-14 pb-16 relative overflow-hidden">
            <button
              type="button"
              onClick={goToPrevPage}
              disabled={currentPage <= startPage}
              className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 p-3 rounded-2xl bg-black/40 hover:bg-black/75 text-white border border-white/10 backdrop-blur-md shadow-2xl transition-all disabled:opacity-0 disabled:pointer-events-none"
              title="الصفحة السابقة"
            >
              <ChevronRight className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={goToNextPage}
              disabled={currentPage >= endPage}
              className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-30 p-3 rounded-2xl bg-black/40 hover:bg-black/75 text-white border border-white/10 backdrop-blur-md shadow-2xl transition-all disabled:opacity-0 disabled:pointer-events-none"
              title="الصفحة التالية"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <div
              className="flex items-center justify-center gap-2 sm:gap-4 transition-transform duration-200"
              style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'center center' }}
            >
              {[currentPage, ...(spreadMode === 'dual' && currentPage + 1 <= endPage ? [currentPage + 1] : [])].map((pageNum) => {
                const src = getPageSrc(pageNum);
                return (
                  <div
                    key={pageNum}
                    onDoubleClick={() => setLightboxPage(pageNum)}
                    className="relative bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden max-w-[90vw] sm:max-w-2xl min-h-[420px] flex items-center justify-center cursor-zoom-in group"
                  >
                    <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur text-xs font-mono font-bold text-cyan-400 border border-white/10">
                      صفحة {pageNum}
                    </div>
                    {failedPages[pageNum] || !src ? (
                      <div className="p-12 flex flex-col items-center justify-center text-slate-500 gap-2 text-center">
                        <ImageOff className="w-12 h-12 text-slate-600" />
                        <span className="text-xs font-bold">صفحة {pageNum} غير متوفرة حالياً</span>
                      </div>
                    ) : (
                      <img
                        src={src}
                        alt={`صفحة ${pageNum}`}
                        className="max-h-[78vh] w-auto object-contain block"
                        onError={() => handleImageError(pageNum)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Lightbox Modal */}
      {lightboxPage !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setLightboxPage(null); }}
        >
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-2xl">
            <span className="text-xs font-mono font-bold text-cyan-400">
              صفحة {lightboxPage} من {endPage}
            </span>
            <button
              type="button"
              onClick={() => setLightboxZoom((z) => (z === 100 ? 160 : 100))}
              className="p-1 text-slate-300 hover:text-white rounded text-xs font-bold flex items-center gap-1"
            >
              {lightboxZoom === 100 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
              <span>{lightboxZoom}%</span>
            </button>
            <button
              type="button"
              onClick={() => setLightboxPage(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {getPageSrc(lightboxPage, 1200) && (
            <div
              onDoubleClick={() => setLightboxZoom((z) => (z === 100 ? 160 : 100))}
              className="max-w-[95vw] max-h-[90vh] overflow-auto flex items-center justify-center p-2 cursor-zoom-in"
            >
              <img
                src={getPageSrc(lightboxPage, 1200)!}
                alt={`صفحة ${lightboxPage}`}
                className="max-h-[88vh] max-w-[92vw] w-auto object-contain block rounded-lg shadow-2xl transition-transform"
                style={{ transform: `scale(${lightboxZoom / 100})` }}
              />
            </div>
          )}
        </div>
      )}

      {/* MoE Official Textbook Copyright Banner */}
      <div className="absolute bottom-2 left-4 right-4 z-30 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-1.5 flex items-center justify-between text-[10px] text-slate-300 backdrop-blur-md shadow-lg pointer-events-none">
        <div className="flex items-center gap-1.5 font-bold text-slate-200">
          <span>🇾🇪</span>
          <span>© جميع حقوق المناهج والكتب المدرسية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية</span>
        </div>
      </div>
    </div>
  );
}
