import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Brain, X, ChevronLeft, Minus, Maximize2, Minimize2, MoreVertical, Sparkles, SlidersHorizontal } from 'lucide-react';
import { DeepTutorPlugin } from './DeepTutor';
import type { CourseLessonContext } from './DeepTutor/deeptutor-types';

interface DeepTutorDockProps {
  courseData?: CourseLessonContext;
}

export function DeepTutorDock({ courseData }: DeepTutorDockProps) {
  // States: 'expanded' | 'collapsed' | 'hidden'
  const [dockState, setDockState] = useState<'expanded' | 'collapsed' | 'hidden'>('hidden');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);

  // Mobile: bottom sheet state
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  if (dockState === 'hidden') {
    return (
      <>
        {/* Desktop: hidden — show floating restore button */}
        <button
          onClick={() => setDockState('expanded')}
          className="hidden lg:flex fixed left-4 bottom-4 z-[9999] w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white items-center justify-center shadow-2xl shadow-cyan-500/30 hover:scale-110 active:scale-95 transition-all border border-white/20"
          title="إعادة فتح معلم DeepTutor"
        >
          <Brain className="w-6 h-6 animate-pulse" />
        </button>

        {/* Mobile: floating launcher button */}
        <button
          onClick={() => setIsMobileSheetOpen(true)}
          className="lg:hidden fixed left-4 bottom-4 z-[9999] w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-2xl shadow-cyan-500/30 active:scale-95 transition-all border border-white/20"
        >
          <Brain className="w-6 h-6 animate-pulse" />
        </button>

        <AnimatePresence>
          {isMobileSheetOpen && (
            <MobileDeepTutorSheet courseData={courseData} onClose={() => setIsMobileSheetOpen(false)} />
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <>
      {/* ═══ Desktop: Side Panel or Full Screen Modal ═══ */}
      <motion.div
        initial={{ width: 0, opacity: 0 }}
        animate={{
          width: isFullScreen ? '100vw' : dockState === 'expanded' ? 440 : 64,
          opacity: 1
        }}
        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
        className={`hidden lg:flex shrink-0 ${isFullScreen ? 'fixed inset-0 z-[100] h-screen w-screen p-4 bg-black/80 backdrop-blur-xl' : 'fixed left-0 top-0 bottom-0 z-[9999] h-full shadow-[20px_0_40px_rgba(0,0,0,0.5)]'}`}
      >
        <div className={`h-full bg-slate-900/95 border-r border-cyan-500/30 flex flex-col overflow-hidden w-full backdrop-blur-2xl relative ${isFullScreen ? 'ring-2 ring-cyan-500/40 rounded-3xl' : 'rounded-none'}`}>
          
          {/* Collapsed view */}
          {dockState === 'collapsed' && (
            <div className="flex flex-col items-center py-5 gap-4">
              <button
                onClick={() => setDockState('expanded')}
                className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all"
                title="فتح معلم DeepTutor الذكي"
              >
                <Brain className="w-5 h-5 animate-pulse" />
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
              <div className="flex items-center justify-between p-3.5 px-4 bg-slate-950/80 border-b border-cyan-500/20 shrink-0" dir="rtl">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md shadow-cyan-500/20">
                    <Brain className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-white flex items-center gap-1.5 leading-none">
                      DeepTutor AI
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                        معلمك الذكي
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
                    className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 transition-colors"
                    title={isFullScreen ? 'تصغير الشاشة' : 'تطبيق شاشة كاملة'}
                  >
                    {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  </button>

                  {/* Collapsible tools dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setShowToolsMenu(!showToolsMenu)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 transition-colors"
                      title="خيارات إضافية"
                    >
                      <MoreVertical size={16} />
                    </button>

                    <AnimatePresence>
                      {showToolsMenu && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: 5 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: 5 }}
                          className="absolute left-0 top-11 z-50 w-48 bg-slate-900 border border-cyan-500/30 rounded-2xl shadow-2xl p-2 space-y-1 backdrop-blur-xl"
                        >
                          <button
                            onClick={() => { setIsFullScreen(!isFullScreen); setShowToolsMenu(false); }}
                            className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 flex items-center justify-between"
                          >
                            <span>{isFullScreen ? 'عرض جانبي' : 'شاشة كاملة'}</span>
                            {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                          </button>
                          <button
                            onClick={() => { setDockState('collapsed'); setShowToolsMenu(false); }}
                            className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 flex items-center justify-between"
                          >
                            <span>تصغير الشريط</span>
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            onClick={() => { setDockState('hidden'); setShowToolsMenu(false); }}
                            className="w-full px-3 py-2 text-right rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 flex items-center justify-between"
                          >
                            <span>إخفاء المعلم</span>
                            <X size={14} />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Close / Collapse button */}
                  <button
                    onClick={() => {
                      if (isFullScreen) setIsFullScreen(false);
                      else setDockState('hidden');
                    }}
                    className="p-2 rounded-xl bg-slate-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-white/10 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Plugin content */}
              <div className="flex-1 min-h-0 overflow-hidden bg-slate-950/40">
                <DeepTutorPlugin
                  courseData={courseData}
                  mode={isFullScreen ? 'fullscreen' : 'sidebar'}
                  isOpen={true}
                />
              </div>
            </>
          )}
        </div>
      </motion.div>

      {/* ═══ Mobile: floating launcher + bottom sheet ═══ */}
      <button
        onClick={() => setIsMobileSheetOpen(true)}
        className="lg:hidden fixed left-4 bottom-4 z-40 w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-2xl shadow-cyan-500/30 active:scale-95 transition-transform border border-white/20"
      >
        <Brain className="w-6 h-6 animate-pulse" />
      </button>

      <AnimatePresence>
        {isMobileSheetOpen && (
          <MobileDeepTutorSheet courseData={courseData} onClose={() => setIsMobileSheetOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Mobile Bottom Sheet with Fullscreen & Dropdown ─────────────────
function MobileDeepTutorSheet({ courseData, onClose }: { courseData?: CourseLessonContext; onClose: () => void }) {
  const [isFullScreen, setIsFullScreen] = useState(false);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/75 z-50 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
        className={`fixed bottom-0 left-0 right-0 z-50 bg-slate-900 border-t border-cyan-500/30 rounded-t-3xl flex flex-col overflow-hidden ${isFullScreen ? 'h-screen max-h-screen rounded-none border-t-0' : 'h-[88vh] max-h-[88vh]'}`}
      >
        {/* Drag Handle */}
        {!isFullScreen && <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-2 shrink-0" />}

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950/80 border-b border-white/10 shrink-0" dir="rtl">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md">
              <Brain className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-white">DeepTutor AI</h3>
              <p className="text-[10px] text-slate-400 truncate max-w-[180px]">{courseData?.lesson_name || 'الشرح والتفاعل'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white border border-white/10"
            >
              {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white border border-white/10">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Plugin Container */}
        <div className="flex-1 min-h-0 overflow-hidden bg-slate-950/50">
          <DeepTutorPlugin
            courseData={courseData}
            mode="fullscreen"
            isOpen={true}
            onClose={onClose}
          />
        </div>
      </motion.div>
    </>
  );
}
