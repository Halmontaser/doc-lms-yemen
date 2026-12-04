import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  FlaskConical,
  RefreshCw,
  ExternalLink,
  Minimize2,
  Maximize2,
  Loader2,
  AlertCircle,
  Cpu
} from 'lucide-react';
import { resolveUrl } from '../../lib/r2';
import { subscriptionService } from '../../services/subscriptionService';
import { EmptyState, NoActivityAvailable } from './EmptyState';
import { isMobileApp } from '../../lib/mobileBridge';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export function SimulationViewer({ simulations = [] }: { simulations?: any[] }) {
  const { isOnline } = useNetworkStatus();
  const sims = useMemo(() => {
    const raw = Array.isArray(simulations) ? simulations : [];
    const seen = new Set<string>();
    return raw.filter((s: any) => {
      const key = s?.sim_key || s?.url || s?.title || JSON.stringify(s);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [simulations]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [pointsEarned, setPointsEarned] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const awardedSimsRef = useRef<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = sims[activeIdx] || sims[0];
  const url = active?.url || (active?.bucket_path ? resolveUrl(active.bucket_path) : '');

  const handleClaimSimPoints = async () => {
    const simId = active?.sim_key || active?.title || String(activeIdx);
    if (awardedSimsRef.current.has(simId) || claiming) return;
    setClaiming(true);
    try {
      const res = await subscriptionService.awardPoints(20, 'simulation', active?.title || 'المعمل الافتراضي', active?.sim_key);
      if (res.success) {
        awardedSimsRef.current.add(simId);
        setPointsEarned(true);
      }
    } catch (e) {
      console.error('Error awarding sim points:', e);
    } finally {
      setClaiming(false);
    }
  };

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

  useEffect(() => {
    setLoading(true);
    setLoadFailed(false);
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    loadTimerRef.current = setTimeout(() => setLoadFailed(true), 15000);
    return () => { if (loadTimerRef.current) clearTimeout(loadTimerRef.current); };
  }, [activeIdx, iframeKey, url]);

  // Points engagement: check if already claimed and award after 35s
  useEffect(() => {
    const simId = active?.sim_key || active?.title || String(activeIdx);
    setPointsEarned(awardedSimsRef.current.has(simId));

    const engagementTimer = setTimeout(() => {
      if (!awardedSimsRef.current.has(simId)) {
        handleClaimSimPoints();
      }
    }, 35000);

    return () => clearTimeout(engagementTimer);
  }, [activeIdx, url]);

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

  if (!isOnline) {
    return <NoActivityAvailable offlineBlocked />;
  }
  if (sims.length === 0 || !url) {
    return <NoActivityAvailable />;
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
            onClick={handleClaimSimPoints}
            disabled={pointsEarned || claiming}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
              pointsEarned 
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/40 text-amber-300 shadow-sm animate-pulse'
            }`}
            title="كسب 20 نقطة إنجاز للمعمل التفاعلي"
          >
            <span>{pointsEarned ? '✅ أُضيفت +20 نقطة' : claiming ? 'جارٍ الإضافة...' : '🧪 إتمام التجربة (+20 نقطة)'}</span>
            <span>💎</span>
          </button>

          <button
            onClick={() => { setLoading(true); setIframeKey((k) => k + 1); }}
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="إعادة تشغيل"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          {!isMobileApp() && (
            <>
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
            </>
          )}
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
        />
      </div>
    </div>
  );
}
