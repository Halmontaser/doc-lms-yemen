import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  MonitorPlay,
  CheckCircle2,
  Star,
  Smartphone,
  Minimize2,
  Maximize2,
  X
} from 'lucide-react';
import { EmptyState, NoActivityAvailable } from './EmptyState';
import { isMobileApp } from '../../lib/mobileBridge';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

// ─── Enhanced Video Player with Mobile Landscape & Rating Check ──
export interface VideoRatingData {
  rating: number; // 1-5
  checked: boolean;
  feedback?: string;
  timestamp: number;
}

export function VideoPlayer({ videos, onInteraction }: { videos: any[], onInteraction?: (action: string, detail: Record<string, unknown>) => void }) {
  const { isOnline } = useNetworkStatus();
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
    onInteraction?.('rate_video', { videoId: vid, rating: currentRating, feedback: currentFeedback });
  };

  if (!isOnline) {
    return <NoActivityAvailable offlineBlocked />;
  }

  if (!videos || !videos.length) {
    return <NoActivityAvailable />;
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
                  {v.is_custom && (
                    <span className="text-[9px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded-full inline-block mb-1">
                      ⭐ مضاف بواسطة {v.added_by_name || 'المعلم'}
                    </span>
                  )}
                  <h4 className="text-white font-bold text-xs sm:text-sm line-clamp-2 leading-snug">
                    {v.title}
                  </h4>
                  <p className="text-slate-400 text-[11px] mt-1 truncate">{v.channel_title || v.description}</p>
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
                {!isMobileApp() && (
                  <>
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
                  </>
                )}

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
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black active:scale-95 transition-all"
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
