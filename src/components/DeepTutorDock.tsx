import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Brain, X, ChevronLeft, Minus, Maximize2, Minimize2, MoreVertical, Lock } from 'lucide-react';
import type { CourseLessonContext } from './DeepTutor/deeptutor-types';
import { FeatureGuard, useDynamicFeature, useUiSetting } from '../features/core';

const DeepTutorPlugin = lazy(() => 
  import('./DeepTutor').then(m => ({ default: m.DeepTutorPlugin }))
);

const DeepTutorLoading = () => (
  <div className="flex flex-col items-center justify-center h-full p-6 text-center">
    <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white mb-3">
      <Brain className="w-6 h-6" />
    </div>
    <p className="text-xs font-bold text-sky-300">جاري تحميل المعلم الذكي AI...</p>
    <p className="text-[10px] text-slate-400 mt-1">تحميل عند الطلب لتوفير استهلاك البيانات</p>
  </div>
);

interface DeepTutorDockProps {
  courseData?: CourseLessonContext;
}

export function DeepTutorDock({ courseData }: DeepTutorDockProps) {
  const deeptutorAccess = useDynamicFeature('deeptutor');
  const mobilePlacement = useUiSetting('deeptutorMobilePlacement');
  // States: 'expanded' | 'collapsed' | 'hidden'
  const [dockState, setDockState] = useState<'expanded' | 'collapsed' | 'hidden'>('hidden');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);

  // Mobile: bottom sheet state
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  useEffect(() => {
    const onOpenMobileSheet = () => setIsMobileSheetOpen(true);
    window.addEventListener('lms:open-mobile-deeptutor', onOpenMobileSheet);
    return () => window.removeEventListener('lms:open-mobile-deeptutor', onOpenMobileSheet);
  }, []);

  if (deeptutorAccess.isHidden) {
    return null;
  }

  if (dockState === 'hidden') {
    return (
      <>
        {/* Desktop: restore button */}
        <button
          onClick={() => setDockState('expanded')}
          aria-label="إعادة فتح المعلم الذكي AI"
          className="hidden lg:flex fixed left-4 bottom-4 z-[9999] w-12 h-12 rounded-2xl bg-indigo-600 text-white items-center justify-center hover:scale-110 active:scale-95 transition-all border border-white/20 cursor-pointer"
          title="إعادة فتح المعلم الذكي AI"
        >
          <Brain className="w-6 h-6" />
          {deeptutorAccess.isLocked && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center border border-slate-900 shadow-sm">
              <Lock className="w-3 h-3" />
            </span>
          )}
        </button>

        {/* Mobile: clean floating launcher button only when mobilePlacement === 'floating' */}
        {mobilePlacement === 'floating' && (
          <button
            onClick={() => setIsMobileSheetOpen(true)}
            aria-label="فتح المعلم الذكي AI"
            className="lg:hidden fixed left-4 bottom-5 z-40 min-h-[44px] h-12 px-3.5 rounded-2xl bg-indigo-600 text-white flex items-center justify-center gap-2 active:scale-95 transition-transform border border-white/25 cursor-pointer shadow-lg shadow-indigo-950/50"
          >
            <Brain className="w-6 h-6" />
            <span className="text-[11px] font-black whitespace-nowrap">اسأل المعلم الذكي</span>
            {deeptutorAccess.isLocked && (
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center border border-slate-900 shadow-sm">
                <Lock className="w-3 h-3" />
              </span>
            )}
          </button>
        )}

        {isMobileSheetOpen && (
          <MobileDeepTutorSheet courseData={courseData} onClose={() => setIsMobileSheetOpen(false)} />
        )}
      </>
    );
  }

  return (
    <>
      {/* ═══ Desktop: Side Panel or Full Screen Modal ═══ */}
      <div
        className={`hidden lg:flex shrink-0 ${
          isFullScreen
            ? 'fixed inset-0 z-[100] h-screen w-screen p-4 bg-slate-950/90'
            : `fixed left-0 top-0 bottom-0 z-[9999] h-full shadow-2xl ${dockState === 'expanded' ? 'w-[440px]' : 'w-16'}`
        }`}
      >
        <div className={`h-full bg-slate-900 border-r border-cyan-500/30 flex flex-col overflow-hidden w-full relative ${isFullScreen ? 'ring-2 ring-cyan-500/40 rounded-3xl' : 'rounded-none'}`}>
          
          {/* Collapsed view */}
          {dockState === 'collapsed' && (
            <div className="flex flex-col items-center py-5 gap-4">
              <button
                onClick={() => setDockState('expanded')}
                className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-all"
                title="فتح المعلم الذكي AI"
              >
                <Brain className="w-5 h-5" />
              </button>
              <button
                onClick={() => setDockState('hidden')}
                className="w-8 h-8 rounded-xl bg-white/5 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title="إخفاء"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Expanded / Full Screen view */}
          {(dockState === 'expanded' || isFullScreen) && (
            <>
              {/* Header bar */}
              <div className="flex items-center justify-between p-3.5 px-4 bg-white dark:bg-slate-950/80 border-b border-slate-200 dark:border-cyan-500/20 shrink-0" dir="rtl">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
                    <Brain className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 leading-none">
                      المعلم الذكي AI
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                        مساعدك الذكي
                      </span>
                    </h3>
                    <p className="text-[10px] text-slate-400 font-medium truncate max-w-[200px] mt-1">
                      {courseData?.lesson_name || 'الشرح والتفاعل المباشر'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Full screen toggle */}
                  <button
                    onClick={() => setIsFullScreen(!isFullScreen)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                    title={isFullScreen ? 'تصغير الشاشة' : 'تطبيق شاشة كاملة'}
                  >
                    {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  </button>

                  {/* Collapsible tools dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setShowToolsMenu(!showToolsMenu)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                      title="خيارات إضافية"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {showToolsMenu && (
                      <div
                        className="absolute left-0 top-11 z-50 w-48 bg-white dark:bg-slate-900 border border-cyan-500/30 rounded-2xl shadow-2xl p-2 space-y-1"
                      >
                        <button
                          onClick={() => { setIsFullScreen(!isFullScreen); setShowToolsMenu(false); }}
                          className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                        >
                          <span>{isFullScreen ? 'عرض جانبي' : 'شاشة كاملة'}</span>
                          {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                        </button>
                        <button
                          onClick={() => { setDockState('collapsed'); setShowToolsMenu(false); }}
                          className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                        >
                          <span>تصغير الشريط</span>
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          onClick={() => { setDockState('hidden'); setShowToolsMenu(false); }}
                          className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center justify-between cursor-pointer"
                        >
                          <span>إخفاء المعلم</span>
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Close / Collapse button */}
                  <button
                    onClick={() => {
                      if (isFullScreen) setIsFullScreen(false);
                      else setDockState('hidden');
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-rose-500/20 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Plugin content */}
              <div className="flex-1 min-h-0 overflow-hidden bg-slate-50/70 dark:bg-slate-950/40">
                <FeatureGuard feature="deeptutor" mode="inline">
                  <Suspense fallback={<DeepTutorLoading />}>
                    <DeepTutorPlugin
                      courseData={courseData}
                      mode="embed"
                      isOpen={true}
                    />
                  </Suspense>
                </FeatureGuard>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ═══ Mobile: floating launcher + bottom sheet ═══ */}
      {mobilePlacement === 'floating' && (
        <button
          onClick={() => setIsMobileSheetOpen(true)}
          aria-label="فتح المعلم الذكي AI"
          className="lg:hidden fixed left-4 bottom-5 z-40 min-h-[44px] h-12 px-3.5 rounded-2xl bg-indigo-600 text-white flex items-center justify-center gap-2 active:scale-95 transition-transform border border-white/25 cursor-pointer shadow-lg shadow-indigo-950/50"
        >
          <Brain className="w-6 h-6" />
          <span className="text-[11px] font-black whitespace-nowrap">اسأل المعلم الذكي</span>
        </button>
      )}

      {isMobileSheetOpen && (
        <MobileDeepTutorSheet courseData={courseData} onClose={() => setIsMobileSheetOpen(false)} />
      )}
    </>
  );
}

// ─── Mobile Bottom Sheet: Clean, focused, decluttered ─────────────────
function MobileDeepTutorSheet({ courseData, onClose }: { courseData?: CourseLessonContext; onClose: () => void }) {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const touchStartY = useRef<number | null>(null);

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/80 z-50"
      />
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 bg-slate-900 border-t border-sky-500/30 rounded-t-3xl flex flex-col overflow-hidden shadow-2xl ${
          isFullScreen ? 'h-screen max-h-screen rounded-none border-t-0' : 'h-[88dvh] max-h-[88dvh]'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)', transform: dragY > 0 ? 'translateY(' + dragY + 'px)' : undefined, transition: dragY > 0 ? 'none' : 'transform 180ms ease' }}
      >
        {/* Drag Handle — swipe down to close */}
        {!isFullScreen && (
          <div
            className="shrink-0 pt-2.5 pb-1 flex justify-center touch-none"
            onTouchStart={(e) => { touchStartY.current = e.touches[0].clientY; }}
            onTouchMove={(e) => { if (touchStartY.current !== null) { setDragY(Math.max(0, e.touches[0].clientY - touchStartY.current)); } }}
            onTouchEnd={() => { const d = dragY; touchStartY.current = null; setDragY(0); if (d > 90) onClose(); }}
          >
            <div className="w-10 h-1.5 bg-white/25 rounded-full" />
          </div>
        )}

        {/* Clean, decluttered Header Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-slate-950/90 border-b border-slate-200 dark:border-white/10 shrink-0" dir="rtl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-white leading-tight">المعلم الذكي AI</h3>
              <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                {courseData?.lesson_name || 'مساعد المذاكرة والشرح'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsFullScreen(!isFullScreen)}
              aria-label={isFullScreen ? 'تصغير الشاشة' : 'تكبير الشاشة'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 hover:text-white border border-white/10 active:scale-95 transition-all"
            >
              {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              onClick={onClose}
              aria-label="إغلاق المعلم الذكي"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 hover:text-rose-400 border border-white/10 active:scale-95 transition-all"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Plugin Container */}
        <div className="flex-1 min-h-0 overflow-hidden bg-slate-950/50">
          <FeatureGuard feature="deeptutor" mode="inline">
            <Suspense fallback={<DeepTutorLoading />}>
              <DeepTutorPlugin
                courseData={courseData}
                mode="embed"
                isOpen={true}
                onClose={onClose}
              />
            </Suspense>
          </FeatureGuard>
        </div>
      </div>
    </>
  );
}
