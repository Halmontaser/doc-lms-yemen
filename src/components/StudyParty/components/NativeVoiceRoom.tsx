import React, { useState, useEffect } from 'react';
import { 
  Radio, 
  Activity, 
  Signal, 
  Mic, 
  MicOff, 
  Zap 
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Peer } from '../types';
import { useAuth } from '../../../context/AuthContext';

interface NativeVoiceRoomProps {
  peers: Peer[];
  sessionSpeedKbps: number;
  sessionPingMs: number;
  sessionBytes: number;
}

export const NativeVoiceRoom: React.FC<NativeVoiceRoomProps> = ({
  peers,
  sessionSpeedKbps,
  sessionPingMs,
  sessionBytes
}) => {
  const { profile } = useAuth();
  const [isTalking, setIsTalking] = useState<boolean>(false);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);

  // Spacebar Push-To-Talk for Native Voice & Low-Speed mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setIsTalking(true);
        setActiveSpeaker('me');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsTalking(false);
        setActiveSpeaker(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Simulated peer audio activity in native voice room
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() > 0.65 && !isTalking && peers.length > 0) {
        const randomPeer = peers[Math.floor(Math.random() * peers.length)];
        setActiveSpeaker(randomPeer.id);
        setTimeout(() => {
          setActiveSpeaker(null);
        }, 3000 + Math.random() * 2500);
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [isTalking, peers]);

  return (
    <div className="w-full flex-1 flex flex-col justify-between p-4 sm:p-6 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(16,185,129,0.06)_0%,_transparent_70%)] pointer-events-none" />

      {/* Top Voice Header with Live Data & Codec Status */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-900/80 p-4 rounded-2xl border border-slate-800 backdrop-blur z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-white text-sm">غرفة الصوت المباشرة فائقة الخفة</h4>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                Opus Low-Bandwidth 12 kbps
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              مصممة خصيصاً للعمل بسلاسة على شبكات الجيل الثاني (2G/EDGE) وباقات يمن موبايل وسبأفون
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 text-emerald-400 font-bold">
            <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>{sessionSpeedKbps} KB/s</span>
          </div>
          <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 text-slate-300">
            <Signal className="w-3.5 h-3.5 text-emerald-400" />
            <span>{sessionPingMs} ms</span>
          </div>
        </div>
      </div>

      {/* Participant Voice Avatars Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-6 z-10">
        {/* Current User Card */}
        <div className={cn(
          "p-4 rounded-2xl border transition-all flex flex-col items-center text-center relative",
          isTalking || activeSpeaker === 'me'
            ? "bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-950/50 ring-2 ring-emerald-500/40"
            : "bg-slate-900/60 border-slate-800/80"
        )}>
          <div className="relative">
            <div className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center font-black text-xl border-2 transition-all",
              isTalking || activeSpeaker === 'me'
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 scale-105"
                : "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
            )}>
              {profile?.full_name?.[0] || 'أ'}
            </div>
            <span className={cn(
              "absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] border border-slate-900",
              isMicMuted ? "bg-rose-500 text-white" : isTalking ? "bg-emerald-500 text-white animate-pulse" : "bg-slate-700 text-slate-300"
            )}>
              {isMicMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            </span>
          </div>
          <h5 className="font-bold text-white text-xs mt-3 flex items-center gap-1">
            <span>{profile?.full_name || 'أنت'}</span>
            <span className="text-[10px] text-indigo-400">(أنت)</span>
          </h5>
          <div className="mt-1 flex items-center gap-1">
            {isTalking ? (
              <span className="text-[10px] text-emerald-400 font-black animate-pulse flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                يتحدث الآن...
              </span>
            ) : isMicMuted ? (
              <span className="text-[10px] text-rose-400 font-bold">الميكروفون مكتوم</span>
            ) : (
              <span className="text-[10px] text-slate-400">جاهز للتحدث</span>
            )}
          </div>
        </div>

        {/* Peer Cards */}
        {peers.map(p => {
          const isSpeaking = activeSpeaker === p.id;
          return (
            <div key={p.id} className={cn(
              "p-4 rounded-2xl border transition-all flex flex-col items-center text-center relative",
              isSpeaking
                ? "bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-950/50 ring-2 ring-emerald-500/40"
                : "bg-slate-900/60 border-slate-800/80"
            )}>
              <div className="relative">
                <div className={cn(
                  "w-16 h-16 rounded-full flex items-center justify-center font-black text-xl border-2 transition-all",
                  isSpeaking
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 scale-105"
                    : "bg-slate-800 border-slate-700 text-slate-300"
                )}>
                  {p.name[0]}
                </div>
                <span className={cn(
                  "absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] border border-slate-900",
                  p.isMuted ? "bg-rose-500 text-white" : isSpeaking ? "bg-emerald-500 text-white animate-pulse" : "bg-slate-700 text-slate-300"
                )}>
                  {p.isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                </span>
              </div>
              <h5 className="font-bold text-white text-xs mt-3">{p.name}</h5>
              <div className="mt-1">
                {isSpeaking ? (
                  <span className="text-[10px] text-emerald-400 font-black animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    يتحدث الآن...
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500">مستمع في الجلسة</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Push-to-Talk Interactive Console */}
      <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 z-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMicMuted(!isMicMuted)}
            className={cn(
              "p-3 rounded-xl border font-bold text-xs flex items-center gap-2 transition-all",
              isMicMuted 
                ? "bg-rose-600/20 border-rose-500/40 text-rose-300 hover:bg-rose-600/30"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:text-white"
            )}
            title={isMicMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
          >
            {isMicMuted ? <MicOff className="w-4 h-4 text-rose-400" /> : <Mic className="w-4 h-4 text-emerald-400" />}
            <span>{isMicMuted ? 'الصوت مكتوم' : 'الصوت نشط'}</span>
          </button>

          <div className="text-xs text-slate-400 hidden sm:block">
            <span>اختصار: </span>
            <kbd className="bg-slate-800 px-2 py-1 rounded text-[11px] text-slate-200 border border-slate-700 font-mono">Space</kbd>
            <span> للتحدث الفوري</span>
          </div>
        </div>

        {/* Big Push-to-Talk Button */}
        <button
          type="button"
          onMouseDown={() => { setIsTalking(true); setActiveSpeaker('me'); }}
          onMouseUp={() => { setIsTalking(false); setActiveSpeaker(null); }}
          onTouchStart={() => { setIsTalking(true); setActiveSpeaker('me'); }}
          onTouchEnd={() => { setIsTalking(false); setActiveSpeaker(null); }}
          className={cn(
            "w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 transition-all select-none shadow-lg",
            isTalking
              ? "bg-emerald-500 text-slate-950 scale-95 shadow-emerald-500/50 ring-4 ring-emerald-500/40"
              : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/40"
          )}
        >
          <Mic className={cn("w-5 h-5", isTalking && "animate-bounce")} />
          <span>{isTalking ? 'جارِ بث صوتك الآن...' : 'اضغط مطولاً للتحدث (PTT)'}</span>
        </button>

        {/* Data Saver Badge */}
        <div className="text-xs text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-emerald-400" />
          <span>مستهلك: {((sessionBytes / 1024) / 1024).toFixed(2)} MB (توفير 95%)</span>
        </div>
      </div>
    </div>
  );
};
