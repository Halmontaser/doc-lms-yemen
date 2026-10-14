import React, { useState, useEffect, useRef } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { TRACKS } from '../../constants';

export const MusicPlayer: React.FC = () => {
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicTrack, setMusicTrack] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (isMusicPlaying) {
      if (!audioRef.current) {
        audioRef.current = new Audio(TRACKS[musicTrack].url);
        audioRef.current.loop = true;
      } else {
        audioRef.current.src = TRACKS[musicTrack].url;
      }
      audioRef.current.play().catch(e => console.log('Audio autoplay blocked:', e));
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [isMusicPlaying, musicTrack]);

  return (
    <div className="flex-1 flex flex-col justify-center items-center gap-4 p-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-500/30">
        <Music className="w-6 h-6" />
      </div>
      <div>
        <h4 className="font-bold text-white text-sm">موسيقى هادئة للتركيز</h4>
        <p className="text-xs text-slate-400 mt-1">{TRACKS[musicTrack].title}</p>
      </div>

      <div className="flex gap-2">
        <button 
          onClick={() => setIsMusicPlaying(!isMusicPlaying)}
          className={cn(
            "px-4 py-2 rounded-xl transition-all text-xs font-bold flex items-center gap-2",
            isMusicPlaying ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
          )}
        >
          {isMusicPlaying ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span>{isMusicPlaying ? 'إيقاف الصوت' : 'تشغيل الموسيقى'}</span>
        </button>
        <button 
          onClick={() => setMusicTrack((musicTrack + 1) % TRACKS.length)}
          className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-all text-xs font-bold text-white"
        >
          تغيير المقطع
        </button>
      </div>
    </div>
  );
};
