import React, { useState, useEffect, useRef, useCallback, Component, type ErrorInfo, type ReactNode } from 'react';
import {
  Loader2,
  RefreshCw,
  Maximize2,
  Minimize2,
  ListOrdered,
  MessageSquareQuote,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Search,
  Copy,
  Check,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  HardDrive,
} from 'lucide-react';
import { ClassroomViewer as OpenMaicEngine } from './openmaic/viewer/ClassroomViewer';
import type { ClassroomData } from './openmaic/viewer/types';
import { cleanUnitCode, cleanLessonCode } from '../../lib/utils';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { NoActivityAvailable } from '../../components/renderers/EmptyState';
import { GifLoader } from '../../components/GifLoader';
import { copyTextToClipboard } from '../../lib/clipboard';
import {
  resolveClassroomData,
  revokeLocalObjectUrls,
} from './localClassroomResolver';
import { emitCourseViewerAssetEvent } from '../../features/student-tracking/courseviewer2Bridge';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class LocalClassroomErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('[LocalClassroomPlayer] Error boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 bg-slate-950 text-center" dir="rtl">
          <div className="max-w-md p-6 bg-slate-900 border border-white/10 rounded-2xl space-y-3">
            <h3 className="text-sm font-black text-white">تعذر عرض المشهد التفاعلي</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              حدث خطأ غير متوقع أثناء تشغيل الحصة. يمكنك إعادة المحاولة.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="mt-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface LocalClassroomPlayerProps {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  title?: string;
  inClassPlayer?: boolean;
  onExitClassPlayer?: () => void;
}

export function LocalClassroomPlayer({
  subject,
  unit,
  lesson,
  classroomId,
  title,
  inClassPlayer = false,
  onExitClassPlayer,
}: LocalClassroomPlayerProps) {
  const { isOnline } = useNetworkStatus();
  const [data, setData] = useState<ClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [offlineBlocked, setOfflineBlocked] = useState(false);
  const [isOfflinePlaying, setIsOfflinePlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [activeActionIndex, setActiveActionIndex] = useState(0);
  const [navTarget, setNavTarget] = useState<{ scene: number; action: number }>({ scene: 0, action: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [showScriptPanel, setShowScriptPanel] = useState(() =>
    !inClassPlayer && (typeof window === 'undefined' || window.innerWidth >= 1024)
  );
  const [showScenesSidebar, setShowScenesSidebar] = useState(false);
  const [scriptSearch, setScriptSearch] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));

  const containerRef = useRef<HTMLDivElement>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const loadGenRef = useRef(0);
  const scriptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetScriptAutoHide = useCallback(() => {
    if (scriptTimerRef.current) {
      clearTimeout(scriptTimerRef.current);
      scriptTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      scriptTimerRef.current = setTimeout(() => {
        setShowScriptPanel(false);
        setShowScenesSidebar(false);
      }, 3000);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if ((showScriptPanel || showScenesSidebar) && isMobile) {
      resetScriptAutoHide();
    } else if (!showScriptPanel && !showScenesSidebar && scriptTimerRef.current) {
      clearTimeout(scriptTimerRef.current);
      scriptTimerRef.current = null;
    }
    return () => {
      if (scriptTimerRef.current) clearTimeout(scriptTimerRef.current);
    };
  }, [showScriptPanel, showScenesSidebar, isMobile, resetScriptAutoHide]);

  const [isMobileLandscape, setIsMobileLandscape] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
  });
  const [landscapeControlsVisible, setLandscapeControlsVisible] = useState(true);
  const landscapeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetLandscapeAutoHide = useCallback(() => {
    if (landscapeTimerRef.current) {
      clearTimeout(landscapeTimerRef.current);
      landscapeTimerRef.current = null;
    }
    if (isMobileLandscape) {
      setLandscapeControlsVisible(true);
      landscapeTimerRef.current = setTimeout(() => setLandscapeControlsVisible(false), 3000);
    }
  }, [isMobileLandscape]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
    const update = () => {
      const match = mq.matches;
      setIsMobileLandscape(match);
      if (match) {
        setLandscapeControlsVisible(true);
        resetLandscapeAutoHide();
      } else {
        setLandscapeControlsVisible(true);
      }
    };
    update();
    mq.addEventListener('change', update);
    return () => {
      mq.removeEventListener('change', update);
      if (landscapeTimerRef.current) clearTimeout(landscapeTimerRef.current);
    };
  }, [resetLandscapeAutoHide]);

  const loadClassroom = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    setOfflineBlocked(false);

    revokeLocalObjectUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];

    try {
      const res = await resolveClassroomData({
        subject,
        unit: cleanUnitCode(unit),
        lesson: cleanLessonCode(lesson),
        classroomId,
        isOnline,
      });

      if (loadGenRef.current !== gen) {
        if (res?.objectUrls) revokeLocalObjectUrls(res.objectUrls);
        return;
      }

      if (!res) {
        setData(null);
        setIsOfflinePlaying(false);
        setOfflineBlocked(!isOnline);
      } else {
        objectUrlsRef.current = res.objectUrls || [];
        setData(res.data);
        setIsOfflinePlaying(res.isOffline);
        setActiveSceneIndex(0);
        setActiveActionIndex(0);
        setNavTarget({ scene: 0, action: 0 });
      }
    } catch {
      if (loadGenRef.current === gen) {
        setData(null);
        setOfflineBlocked(!isOnline);
      }
    } finally {
      if (loadGenRef.current === gen) {
        setLoading(false);
      }
    }
  }, [subject, unit, lesson, classroomId, isOnline]);

  useEffect(() => {
    loadClassroom();
    return () => {
      loadGenRef.current += 1;
      revokeLocalObjectUrls(objectUrlsRef.current);
      objectUrlsRef.current = [];
    };
  }, [loadClassroom]);

  const scenes = data?.scenes || [];
  const totalScenes = scenes.length;
  const currentScene = scenes[activeSceneIndex];

  const handleViewerProgress = useCallback((sceneIdx: number, actionIdx: number) => {
    setActiveSceneIndex(sceneIdx);
    setActiveActionIndex(actionIdx);
    if (actionIdx === 0) {
      emitCourseViewerAssetEvent({
        activityType: 'classrooms',
        action: 'scene_played',
        subject,
        unit: cleanUnitCode(unit),
        lesson: cleanLessonCode(lesson),
        classroomId,
        isOfflinePlaying,
        sceneIndex: sceneIdx,
        metadata: { lesson_title: title },
      });
    }
  }, [subject, unit, lesson, classroomId, isOfflinePlaying, title]);

  const navigateTo = useCallback((sceneIdx: number, actionIdx = 0) => {
    setActiveSceneIndex(sceneIdx);
    setActiveActionIndex(actionIdx);
    setNavTarget({ scene: sceneIdx, action: actionIdx });
  }, []);

  const nextScene = () => {
    if (activeSceneIndex < totalScenes - 1) navigateTo(activeSceneIndex + 1, 0);
  };

  const prevScene = () => {
    if (activeSceneIndex > 0) navigateTo(activeSceneIndex - 1, 0);
  };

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

  const toggleScenesSidebar = () => {
    setShowScenesSidebar(prev => {
      const next = !prev;
      if (next) setShowScriptPanel(false);
      return next;
    });
  };

  const toggleScriptSidebar = () => {
    setShowScriptPanel(prev => {
      const next = !prev;
      if (next) setShowScenesSidebar(false);
      return next;
    });
  };

  const copySceneScript = () => {
    if (!currentScene) return;
    const texts = (currentScene.actions || [])
      .filter((a: any) => a.type === 'speech' || a.text || a.speech)
      .map((a: any) => a.text || a.speech)
      .filter(Boolean)
      .join('\n\n');
    if (texts && navigator.clipboard) {
      copyTextToClipboard(texts).then(() => {
        setCopiedScript(true);
        setTimeout(() => setCopiedScript(false), 2000);
      }).catch(() => {});
    }
  };

  if (loading) {
    return (
      <GifLoader
        size="lg"
        dark
        label="جاري تحضير الحصة التفاعلية..."
        className="w-full h-full min-h-[450px] bg-slate-950"
      />
    );
  }

  if (offlineBlocked) {
    return (
      <NoActivityAvailable
        offlineBlocked={true}
        message="هذه الحصة غير محفوظة بدون إنترنت"
        subtitle="يرجى تحميل الوحدة أولاً أو الاتصال بالإنترنت لفتح الحصة الافتراضية."
      />
    );
  }

  if (!data || totalScenes === 0) {
    return (
      <NoActivityAvailable
        message="لا يوجد نشاط متاح حالياً"
        subtitle="لا تتوفر مشاهد مسجلة لهذه الحصة في الوقت الحالي."
      />
    );
  }

  const sceneSpeeches = (currentScene?.actions || [])
    .map((a: any, idx: number) => ({ a, idx }))
    .filter(({ a }: any) => a.type === 'speech' || a.type === 'speak' || a.text || a.speech);

  const filteredSpeeches = scriptSearch.trim()
    ? sceneSpeeches.filter(({ a }: any) =>
        String(a.text || a.speech || '').toLowerCase().includes(scriptSearch.toLowerCase())
      )
    : sceneSpeeches;

  const useLandscapeSideRail = inClassPlayer && isMobileLandscape;

  return (
    <div
      ref={containerRef}
      dir="rtl"
      className={`w-full h-full ${
        inClassPlayer ? 'min-h-0' : 'min-h-[300px] sm:min-h-[540px]'
      } flex ${useLandscapeSideRail ? 'flex-row' : 'flex-col'} bg-slate-950 text-slate-100 overflow-hidden relative select-none`}
    >
      {/* Zero-Occlusion Compact Side Control Rail for Mobile Landscape ClassPlayer */}
      {useLandscapeSideRail && (
        <aside
          role="toolbar"
          aria-label="أدوات التحكم بالحصة"
          className="w-14 bg-slate-900/95 border-l border-white/10 py-2 px-1.5 flex flex-col items-center justify-between shrink-0 z-30"
        >
          <div className="flex flex-col items-center gap-1.5 w-full">
            {onExitClassPlayer && (
              <button
                type="button"
                onClick={onExitClassPlayer}
                aria-label="إغلاق مشغل الحصة والعودة"
                title="خروج من وضع العرض الكامل"
                className="w-10 h-10 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 border border-rose-500/40 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل العرض'}
              title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل العرض'}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow transition cursor-pointer ${
                isPlaying
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-0.5" />}
            </button>
            <button
              type="button"
              onClick={prevScene}
              disabled={activeSceneIndex <= 0}
              aria-label="المشهد السابق"
              title="المشهد السابق"
              className="w-10 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 disabled:opacity-30 text-slate-200 flex items-center justify-center transition cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextScene}
              disabled={activeSceneIndex >= totalScenes - 1}
              aria-label="المشهد التالي"
              title="المشهد التالي"
              className="w-10 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 disabled:opacity-30 text-slate-200 flex items-center justify-center transition cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[10px] font-mono font-black text-cyan-300 bg-slate-950/90 border border-white/10 rounded-lg px-1.5 py-0.5">
            {activeSceneIndex + 1}/{totalScenes}
          </div>

          <div className="flex flex-col items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={toggleScenesSidebar}
              aria-label="قائمة المشاهد"
              title="قائمة المشاهد"
              className={`w-10 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                showScenesSidebar
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                  : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
              }`}
            >
              <ListOrdered className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleScriptSidebar}
              aria-label={showScriptPanel ? 'إخفاء نص الشرح' : 'إظهار نص الشرح'}
              title={showScriptPanel ? 'إخفاء نص الشرح' : 'إظهار نص الشرح'}
              className={`w-10 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                showScriptPanel
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
              }`}
            >
              {showScriptPanel ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={loadClassroom}
              aria-label="إعادة التحميل"
              title="إعادة التحميل"
              className="w-10 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center justify-center transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex min-w-0 min-h-0 relative overflow-hidden">
        {/* Left/Start Scenes Sidebar */}
        {showScenesSidebar && (
          <aside className={`${isMobileLandscape ? 'w-56' : 'w-64 sm:w-72'} bg-slate-900/95 border-l border-white/10 flex flex-col shrink-0 z-20`}>
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                <ListOrdered className="w-4 h-4" />
                <span>مشاهد الحصة ({totalScenes})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowScenesSidebar(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
              {scenes.map((sc: any, idx: number) => {
                const isActive = idx === activeSceneIndex;
                return (
                  <button
                    key={sc.id || idx}
                    type="button"
                    onClick={() => {
                      navigateTo(idx, 0);
                      if (isMobile) setShowScenesSidebar(false);
                    }}
                    className={`w-full text-right p-2.5 rounded-xl border text-xs transition flex items-center gap-2 ${
                      isActive
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-white font-bold'
                        : 'bg-slate-950/60 border-white/5 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 ${
                      isActive ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {idx + 1}
                    </span>
                    <span className="truncate">{sc.title || `المشهد ${idx + 1}`}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Interactive Canvas */}
        <div
          className="flex-1 min-w-0 min-h-0 relative bg-slate-950 flex flex-col"
          onClick={() => {
            if (isMobileLandscape) {
              setLandscapeControlsVisible(v => {
                const next = !v;
                if (next) resetLandscapeAutoHide();
                return next;
              });
            }
          }}
        >
          <LocalClassroomErrorBoundary>
            <OpenMaicEngine
              data={data}
              startScene={navTarget.scene}
              startAction={navTarget.action}
              hidePlaybackBar={true}
              embed={true}
              darkMode={true}
              autoPlay={isPlaying}
              onProgress={handleViewerProgress}
              onPlayStateChange={setIsPlaying}
            />
          </LocalClassroomErrorBoundary>
        </div>

        {/* Script Side Panel (drawer overlays on mobile/ClassPlayer only when opened) */}
        {showScriptPanel && (
          <aside className={`${isMobileLandscape ? 'w-60' : 'w-64 sm:w-80'} bg-slate-900/95 border-r border-white/10 flex flex-col shrink-0 z-20`}>
            <div className="p-3 border-b border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5 truncate">
                <MessageSquareQuote className="w-4 h-4 shrink-0" />
                <span className="truncate">{title || currentScene?.title || 'نص الشرح'}</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copySceneScript}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  title="نسخ النص"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowScriptPanel(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-2 border-b border-white/5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={scriptSearch}
                  onChange={(e) => setScriptSearch(e.target.value)}
                  placeholder="بحث في الشرح..."
                  className="w-full bg-slate-950 border border-white/10 rounded-xl pr-8 pl-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
              {filteredSpeeches.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 flex flex-col items-center gap-2">
                  <BookOpen className="w-6 h-6 opacity-40" />
                  <span>لا توجد نصوص شرح في هذا المشهد</span>
                </div>
              ) : (
                filteredSpeeches.map(({ a, idx }: any) => {
                  const isCurrent = idx === activeActionIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => navigateTo(activeSceneIndex, idx)}
                      className={`w-full text-right p-3 rounded-xl border text-xs leading-relaxed transition ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-white font-bold shadow-sm'
                          : 'bg-slate-950/60 border-white/5 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Volume2 className={`w-3 h-3 ${isCurrent ? 'text-emerald-400' : 'text-slate-500'}`} />
                          <span>فقرة {idx + 1}</span>
                        </span>
                      </div>
                      <p>{a.text || a.speech}</p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Playback Controls Bar (Desktop / Portrait; in Mobile Landscape ClassPlayer the zero-occlusion side rail handles controls) */}
      {!useLandscapeSideRail && (
        <footer
          role="toolbar"
          aria-label="أدوات التحكم بالحصة"
          className={`h-14 bg-slate-900/95 border-t border-white/10 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-30 transition-all duration-200 ${
            isMobileLandscape && !landscapeControlsVisible ? 'opacity-0 translate-y-full pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleScenesSidebar}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
              showScenesSidebar
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="قائمة المشاهد"
          >
            <ListOrdered className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">المشاهد</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-slate-950 text-cyan-300 font-black">
              {activeSceneIndex + 1}/{totalScenes}
            </span>
          </button>

          <div className="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={prevScene}
              disabled={activeSceneIndex <= 0}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30 text-slate-300 transition"
              title="المشهد السابق"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextScene}
              disabled={activeSceneIndex >= totalScenes - 1}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30 text-slate-300 transition"
              title="المشهد التالي"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Play/Pause */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-all ${
              isPlaying
                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
            }`}
            title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل العرض'}
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 translate-x-0.5" />}
          </button>
          <span className="hidden md:inline text-xs font-bold text-slate-300 max-w-xs truncate">
            {currentScene?.title || `المشهد ${activeSceneIndex + 1}`}
          </span>
        </div>

        {/* Tools */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {isOfflinePlaying && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-black text-emerald-300">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">محفوظ محلياً</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleScriptSidebar}
            className={`p-2 rounded-xl border transition ${
              showScriptPanel
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                : 'bg-slate-800 text-slate-400 hover:text-white border-slate-700'
            }`}
            title={showScriptPanel ? 'إخفاء نص الشرح' : 'إظهار نص الشرح'}
          >
            {showScriptPanel ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={loadClassroom}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="إعادة التحميل"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {!inClassPlayer && (
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              title="ملء الشاشة"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </footer>
      )}
    </div>
  );
}
