import React, { useState, useRef, useEffect } from 'react';
import { Maximize2, Minimize2, Sparkles, Zap } from 'lucide-react';
import { cn } from '../lib/utils';
import { resolveUrl } from '../lib/r2';

export const SimulatorLab: React.FC = () => {
  const [isStudyMode, setIsStudyMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const simContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFsChange = () => setIsBrowserFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleStudyMode = () => {
    setIsStudyMode(!isStudyMode);
  };

  const handleNativeFullscreen = () => {
    if (simContainerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        simContainerRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    }
  };

  // Resolving the R2 URL for the simulators index file (matching the user's local folder name)
  const simulatorsUrl = resolveUrl('/simularors/index.html');

  return (
    <div className="space-y-8" dir="rtl">
      <div 
        ref={simContainerRef}
        className={cn(
          "bg-white transition-all duration-500 flex flex-col",
          isStudyMode 
            ? "fixed inset-0 z-[9999] rounded-none border-none" 
            : "rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden h-[85vh]"
        )}
      >
        <div className={cn(
          "p-6 flex justify-between items-center shrink-0 transition-colors duration-500",
          isStudyMode ? "bg-slate-900 text-white" : "bg-slate-900 text-white"
        )}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-400">
              <Zap className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">معمل المحاكيات الرقمي</h2>
              <p className="text-indigo-300 text-xs font-bold uppercase tracking-wider">
                استكشف التجارب الافتراضية
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleNativeFullscreen}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all border border-white/20 text-white"
              title="Full Screen"
            >
              <Maximize2 className="w-5 h-5" />
            </button>
            <button
              onClick={toggleStudyMode}
              className={cn(
                "flex items-center gap-2 px-4 py-3 rounded-xl transition-all border font-bold text-xs uppercase tracking-wider",
                isStudyMode 
                  ? "bg-red-500/20 border-red-500/30 text-red-400" 
                  : "bg-indigo-600 text-white border-indigo-500"
              )}
            >
              {isStudyMode ? (
                <>
                  <span>إغلاق وضع الدراسة</span>
                  <Minimize2 className="w-5 h-5" />
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>وضع الدراسة</span>
                </>
              )}
            </button>
          </div>
        </div>
        
        {/* Render the full index.html file from R2 */}
        <iframe
          src={simulatorsUrl}
          className="w-full h-full border-0 grow bg-white"
          title="Simulators Lab"
          allowFullScreen
        />
      </div>
    </div>
  );
};
