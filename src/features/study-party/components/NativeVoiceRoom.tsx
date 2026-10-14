import React, { useState, useEffect } from 'react';
import { 
  Radio, 
  Activity, 
  Signal, 
  Mic, 
  MicOff, 
  Zap, 
  Volume2, 
  Sparkles, 
  ShieldCheck, 
  Users 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
      if (
        e.code === 'Space' && 
        !e.repeat && 
        document.activeElement?.tagName !== 'INPUT' && 
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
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
      if (Math.random() > 0.6 && !isTalking && peers.length > 0) {
        const randomPeer = peers[Math.floor(Math.random() * peers.length)];
        setActiveSpeaker(randomPeer.id);
        setTimeout(() => {
          setActiveSpeaker(null);
        }, 2800 + Math.random() * 2000);
      }
    }, 7000);

    return () => clearInterval(interval);
  }, [isTalking, peers]);

  const activeSpeakerName = activeSpeaker === 'me' 
    ? (profile?.full_name || 'أنت') 
    : peers.find(p => p.id === activeSpeaker)?.name || null;

  return (
    <div className="w-full flex-1 flex flex-col justify-between p-4 sm:p-6 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden text-right">
      {/* Background ambient radio radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(16,185,129,0.08)_0%,_transparent_65%)] pointer-events-none" />

      {/* Top Header: Codec, Data & Connection Quality */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-900/90 p-4 rounded-2xl border border-slate-800/80 backdrop-blur z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-white text-sm">الراديو الصوتي اليمني فائق الخفة (Opus 12kbps)</h4>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                0 تقطيع ⚡
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              يعمل بسلاسة حتى على شبكات 2G/EDGE الضعيفة وباقات يمن موبايل وسبأفون وYOU
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono self-end sm:self-auto">
          <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 text-emerald-400 font-bold">
            <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>{sessionSpeedKbps} KB/s</span>
          </div>

          <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 text-slate-300">
            <Signal className="w-3.5 h-3.5 text-sky-400" />
            <span>{sessionPingMs} ms</span>
          </div>

          <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 flex items-center gap-1.5 text-amber-400 font-bold">
            <Zap className="w-3.5 h-3.5" />
            <span>{(sessionBytes / (1024 * 1024)).toFixed(2)} MB</span>
          </div>
        </div>
      </div>

      {/* Centerpiece: Active Speaker Spotlight & Giant Holographic PTT Button */}
      <div className="flex flex-col items-center justify-center my-6 z-10 space-y-6">
        {/* Active Speaker Dynamic Indicator */}
        <div className="min-h-[44px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeSpeakerName ? (
              <motion.div
                key={activeSpeakerName}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold shadow-lg shadow-emerald-950/40"
              >
                <div className="flex items-end gap-0.5 h-3.5 px-1">
                  {[40, 100, 60, 90].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{ height: ['20%', `${h}%`, '30%'] }}
                      transition={{ duration: 0.4 + i * 0.1, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-1 bg-emerald-400 rounded-full"
                    />
                  ))}
                </div>
                <span>المتحدث الآن: <strong>{activeSpeakerName}</strong></span>
              </motion.div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <Volume2 className="w-4 h-4 text-slate-600" />
                <span>الراديو في وضع الاستماع الهادئ...</span>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Central Pulsating PTT (Push-To-Talk) Sphere */}
        <div className="relative flex items-center justify-center">
          {/* Animated concentric ripples when talking */}
          {isTalking && (
            <>
              <motion.div
                animate={{ scale: [1, 1.45], opacity: [0.6, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-44 h-44 rounded-full bg-emerald-500/20 border-2 border-emerald-400/40 pointer-events-none"
              />
              <motion.div
                animate={{ scale: [1, 1.8], opacity: [0.4, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut', delay: 0.3 }}
                className="absolute w-44 h-44 rounded-full bg-emerald-500/10 pointer-events-none"
              />
            </>
          )}

          <button
            type="button"
            onMouseDown={() => { setIsTalking(true); setActiveSpeaker('me'); }}
            onMouseUp={() => { setIsTalking(false); setActiveSpeaker(null); }}
            onMouseLeave={() => { if (isTalking) { setIsTalking(false); setActiveSpeaker(null); } }}
            onTouchStart={() => { setIsTalking(true); setActiveSpeaker('me'); }}
            onTouchEnd={() => { setIsTalking(false); setActiveSpeaker(null); }}
            className={cn(
              "w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none shadow-2xl relative z-10",
              isTalking
                ? "bg-gradient-to-tr from-emerald-600 to-teal-500 scale-95 shadow-emerald-500/50 ring-4 ring-emerald-400"
                : "bg-gradient-to-tr from-slate-800 to-slate-700 hover:from-slate-750 hover:to-slate-650 shadow-slate-950/80 ring-2 ring-slate-600/50"
            )}
          >
            {isTalking ? (
              <>
                <Mic className="w-12 h-12 text-white animate-pulse" />
                <span className="text-white text-xs font-black mt-2">أنت تتحدث الآن 🎙️</span>
              </>
            ) : (
              <>
                <Mic className="w-10 h-10 text-slate-300" />
                <span className="text-slate-300 text-xs font-bold mt-2">اضغط للتحدث</span>
                <span className="text-[10px] text-slate-400 mt-0.5">(أو اضغط المسافة)</span>
              </>
            )}
          </button>
        </div>

        {/* Instructions Hint */}
        <p className="text-xs text-slate-400 max-w-sm text-center leading-relaxed">
          نظام <strong>Push-to-Talk</strong> الذكي يوفر 98% من حزمة البيانات؛ يرسل الصوت فقط عندما تضغط وتتحدث، ويبقى صامتاً أثناء الاستماع!
        </p>
      </div>

      {/* Bottom Live Participants Strip */}
      <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800 backdrop-blur z-10 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
          <Users className="w-4 h-4 text-indigo-400" />
          <span>الطلاب الحاضرون في الراديو ({peers.length + 1})</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-center">
          {/* Me Avatar */}
          <div className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all",
            activeSpeaker === 'me'
              ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm"
              : "bg-slate-800 border-slate-700 text-slate-300"
          )}>
            <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-black">
              {(profile?.full_name || 'أ')[0]}
            </div>
            <span>أنت</span>
            {activeSpeaker === 'me' && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
          </div>

          {/* Peer Avatars */}
          {peers.map(peer => {
            const isPeerSpeaking = activeSpeaker === peer.id;
            return (
              <div
                key={peer.id}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all",
                  isPeerSpeaking
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm"
                    : "bg-slate-800 border-slate-700 text-slate-300"
                )}
              >
                <div className="w-5 h-5 rounded-full bg-slate-700 text-slate-300 flex items-center justify-center text-[10px]">
                  {peer.name[0]}
                </div>
                <span>{peer.name}</span>
                {isPeerSpeaking && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
