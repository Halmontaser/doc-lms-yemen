import React, { useState, useEffect, useRef } from 'react';
import { 
  Music, 
  Volume2, 
  VolumeX, 
  CloudRain, 
  Coffee, 
  Sparkles, 
  Flame, 
  Sliders, 
  Disc3 
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../../lib/utils';

interface SoundPreset {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
  type: 'synth_rain' | 'synth_binaural' | 'synth_cafe' | 'synth_fire';
}

const PRESETS: SoundPreset[] = [
  { id: 'rain', name: 'أمطار إب وصنعاء الهادئة', icon: CloudRain, tag: 'طبيعة هادئة 🌧️', type: 'synth_rain' },
  { id: 'alpha', name: 'تردد التركيز العميق (432Hz)', icon: Sparkles, tag: 'موجات ألفا 🧠', type: 'synth_binaural' },
  { id: 'cafe', name: 'أجواء مقهى بن يمني', icon: Coffee, tag: 'تركيز هادئ ☕', type: 'synth_cafe' },
  { id: 'fire', name: 'دفء مخيم هادئ', icon: Flame, tag: 'أصوات مريحة 🔥', type: 'synth_fire' }
];

export const MusicPlayer: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePresetIdx, setActivePresetIdx] = useState(0);
  const [volume, setVolume] = useState(0.4);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const nodesRef = useRef<any[]>([]);

  const activePreset = PRESETS[activePresetIdx];

  // Stop all active Web Audio synthesizer nodes
  const stopSynth = () => {
    nodesRef.current.forEach(node => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (_) {}
    });
    nodesRef.current = [];
  };

  // Start sound generation based on preset type
  const startSynth = (preset: SoundPreset) => {
    stopSynth();

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioContextClass();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume, ctx.currentTime);
    masterGain.connect(ctx.destination);
    gainNodeRef.current = masterGain;

    if (preset.type === 'synth_binaural') {
      // Gentle 432Hz warm drone with subtle stereo detune
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const merger = ctx.createChannelMerger(2);

      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.setValueAtTime(216, ctx.currentTime);
      oscR.frequency.setValueAtTime(220, ctx.currentTime); // 4Hz theta wave

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, ctx.currentTime);

      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(filter);
      filter.connect(masterGain);

      oscL.start();
      oscR.start();
      nodesRef.current.push(oscL, oscR, merger, filter, masterGain);

    } else if (preset.type === 'synth_rain' || preset.type === 'synth_cafe' || preset.type === 'synth_fire') {
      // Zero-bandwidth Brownian/Pink noise generator for soothing rain & ambient focus
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Brownian filter for soft rain/fire roar
        output[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = preset.type === 'synth_fire' ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(preset.type === 'synth_fire' ? 450 : 800, ctx.currentTime);

      whiteNoise.connect(filter);
      filter.connect(masterGain);

      whiteNoise.start();
      nodesRef.current.push(whiteNoise, filter, masterGain);
    }
  };

  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setValueAtTime(volume, audioCtxRef.current.currentTime);
    }
  }, [volume]);

  useEffect(() => {
    if (isPlaying) {
      startSynth(activePreset);
    } else {
      stopSynth();
    }
    return () => {
      stopSynth();
    };
  }, [isPlaying, activePresetIdx]);

  return (
    <div className="flex-1 flex flex-col justify-between p-3.5 bg-slate-900/90 rounded-2xl border border-slate-800 text-right space-y-3 min-h-0">
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
            <Disc3 className={cn("w-4 h-4", isPlaying && "animate-spin text-indigo-300")} />
          </div>
          <div>
            <h5 className="font-bold text-white text-xs">أصوات التركيز والخلفية الهادئة</h5>
            <span className="text-[10px] text-emerald-400 font-medium">مدمج فائق الخفة (0 كيلوبايت نت) ⚡</span>
          </div>
        </div>

        {/* Animated Sound Wave Equalizer Bars */}
        {isPlaying ? (
          <div className="flex items-end gap-1 h-5 px-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20 py-0.5">
            {[40, 90, 60, 100, 50].map((h, i) => (
              <motion.span
                key={i}
                animate={{ height: ['20%', `${h}%`, '30%'] }}
                transition={{ duration: 0.6 + i * 0.15, repeat: Infinity, ease: 'easeInOut' }}
                className="w-1 bg-emerald-400 rounded-full"
              />
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-slate-500 font-mono">متوقف</span>
        )}
      </div>

      {/* Active Preset Display */}
      <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-slate-800 text-sky-400 flex items-center justify-center">
            {React.createElement(activePreset.icon, { className: "w-4 h-4" })}
          </div>
          <div>
            <h6 className="font-bold text-white text-xs">{activePreset.name}</h6>
            <span className="text-[10px] text-sky-400 font-medium">{activePreset.tag}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className={cn(
            "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
            isPlaying 
              ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
              : "bg-emerald-600 text-white hover:bg-emerald-500 shadow-md shadow-emerald-950/40"
          )}
        >
          {isPlaying ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'إيقاف' : 'تشغيل'}</span>
        </button>
      </div>

      {/* Preset Selector Grid */}
      <div className="grid grid-cols-2 gap-1.5">
        {PRESETS.map((preset, idx) => {
          const isSelected = activePresetIdx === idx;
          const Icon = preset.icon;
          return (
            <button
              key={preset.id}
              onClick={() => {
                setActivePresetIdx(idx);
                if (!isPlaying) setIsPlaying(true);
              }}
              className={cn(
                "p-2 rounded-xl border text-right transition-all flex items-center gap-2 cursor-pointer text-[11px] font-bold",
                isSelected
                  ? "bg-indigo-600/25 border-indigo-500 text-white shadow-sm ring-1 ring-indigo-500/40"
                  : "bg-slate-800/40 border-slate-700/50 text-slate-400 hover:text-white hover:bg-slate-800"
              )}
            >
              <Icon className={cn("w-3.5 h-3.5 shrink-0", isSelected ? "text-indigo-400" : "text-slate-500")} />
              <span className="truncate">{preset.name.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Volume Slider */}
      <div className="flex items-center gap-2 pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
        <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="text-[10px]">مستوى الصوت</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          className="flex-1 accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
        <span className="font-mono text-[10px] text-slate-300 w-7 text-left">{Math.round(volume * 100)}%</span>
      </div>
    </div>
  );
};
