import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

export interface EngyupViewerProps {
  lessonId?: string;
  unitCode?: string;
  courseSlug?: string;
  activityData?: any;
  onExit?: () => void;
  engyupUrl?: string; // e.g. http://localhost:5174 or /engyup/index.html
}

export const EngyupViewer: React.FC<EngyupViewerProps> = ({
  lessonId,
  unitCode,
  courseSlug,
  activityData,
  onExit,
  engyupUrl = import.meta.env.VITE_ENGYUP_URL || 'http://localhost:5173/embed'
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);

  // When the iframe loads, we can postMessage the data to it
  const handleIframeLoad = () => {
    setLoading(false);
    
    if (iframeRef.current && iframeRef.current.contentWindow) {
      // Send the initialization payload to the Engyup player
      iframeRef.current.contentWindow.postMessage({
        type: 'ENGYUP_INIT',
        payload: {
          context: {
            lessonId,
            unitCode,
            courseSlug
          },
          data: activityData,
          theme: 'dark' // Pass theme or other settings from LMS Yemen
        }
      }, '*'); // In production, restrict '*' to the specific origin
    }
  };

  // Listen for messages coming BACK from Engyup (like score, completion, exit)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Verify origin in production
      const { type, payload } = event.data;
      
      switch (type) {
        case 'ENGYUP_COMPLETED':
          console.log('User finished Engyup activity with score:', payload?.score);
          break;
        case 'ENGYUP_EXIT':
          if (onExit) onExit();
          break;
        case 'ENGYUP_READY':
          handleIframeLoad();
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onExit]);

  return (
    <div className="w-full h-[80vh] flex flex-col bg-slate-900 rounded-3xl overflow-hidden border border-white/10 relative">
      {/* Top Navigation Bar */}
      <div className="h-14 bg-slate-950 flex items-center justify-between px-6 shrink-0 border-b border-white/5 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center">
            <span className="text-indigo-400 font-bold text-sm">E</span>
          </div>
          <h3 className="text-white font-semibold">تطبيقات لغوية تفاعلية</h3>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => { setLoading(true); if (iframeRef.current) iframeRef.current.src = iframeRef.current.src; }}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
            title="تحديث"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {onExit && (
            <button 
              onClick={onExit}
              className="px-4 py-1.5 text-sm bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
            >
              إغلاق
            </button>
          )}
        </div>
      </div>

      {/* Iframe Container */}
      <div className="flex-1 relative bg-[#0f172a]">
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 z-10">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-4" />
            <p className="text-slate-400 animate-pulse">جاري تحميل التطبيقات التفاعلية...</p>
          </div>
        )}
        
        <iframe
          ref={iframeRef}
          src={engyupUrl}
          className="w-full h-full border-none bg-transparent relative z-0"
          onLoad={handleIframeLoad}
          allow="autoplay; fullscreen; microphone"
          title="Engyup Interactive Activities"
        />
      </div>
    </div>
  );
};
