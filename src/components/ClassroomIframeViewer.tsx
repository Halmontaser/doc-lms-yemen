import { useState, useEffect, useRef } from 'react';
import {
  cleanUnitCode,
  cleanLessonCode,
  generateCloudflareClassroomUrl
} from '../lib/utils';
import { Loader2, Users, RefreshCw, Maximize2, Minimize2, ExternalLink, Smartphone } from 'lucide-react';
import { supabase } from '../lib/supabase';

export interface ClassroomIframeViewerProps {
  data?: any;
  classroomUrl?: string;
  classroomId?: string;
  customBuckets?: Record<string, string>;
  onComplete?: () => void;
}

export function ClassroomIframeViewer({
  data,
  classroomUrl,
  classroomId: propsClassId,
  customBuckets = {},
  onComplete,
}: ClassroomIframeViewerProps) {
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mid, setMid] = useState<string | null>(null);
  const [isMatching, setIsMatching] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // 1. Resolve Classroom ID (from props, data, or Supabase DB)
  useEffect(() => {
    let isMounted = true;

    async function matchClassroom() {
      if (propsClassId || data?.classroom_id || data?.classroom) {
        if (isMounted) setMid(propsClassId || data.classroom_id || data.classroom);
        return;
      }

      const list = data?.classrooms || data?.classroomsid;
      if (list && list.length > 0) return;

      if (data?.lesson_id || data?.lesson_code || data?.lesson_name) {
        try {
          setIsMatching(true);
          if (data.lesson_id) {
            const { data: byLessonId } = await supabase
              .from('classrooms')
              .select('id, name')
              .eq('lesson_id', data.lesson_id)
              .maybeSingle();

            if (byLessonId?.id && isMounted) {
              setMid(byLessonId.id);
              setIsMatching(false);
              return;
            }
          }

          if (data.lesson_code) {
            const { data: byCode } = await supabase
              .from('classrooms')
              .select('id, name')
              .eq('lesson_code', data.lesson_code)
              .maybeSingle();

            if (byCode?.id && isMounted) {
              setMid(byCode.id);
              setIsMatching(false);
              return;
            }
          }
        } catch (_err) {
          // fallback
        }
      }

      if (data?.lesson_name && (!data?.classrooms || data.classrooms.length === 0)) {
        setIsMatching(true);
        fetch('/classrooms.json')
          .then((r) => r.json())
          .then((l) => {
            const m = l.find(
              (c: any) =>
                c.name &&
                data.lesson_name &&
                (c.name.includes(data.lesson_name!) || data.lesson_name!.includes(c.name))
            );
            if (m && isMounted) setMid(m.id);
            if (isMounted) setIsMatching(false);
          })
          .catch(() => {
            if (isMounted) setIsMatching(false);
          });
      }
    }

    matchClassroom();
    return () => {
      isMounted = false;
    };
  }, [propsClassId, data?.lesson_id, data?.lesson_code, data?.lesson_name, data?.classroom_id, data?.classrooms, data?.classroomsid]);

  const rawList = data?.classrooms || data?.classroomsid || (data?.classroom_id ? [data.classroom_id] : (mid ? [mid] : []));
  const activeItem = rawList[selectedVersionIdx] || rawList[0];
  const classId =
    propsClassId ||
    (typeof activeItem === 'string'
      ? activeItem
      : activeItem?.classroom_id || activeItem?.id) ||
    mid;

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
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

  const pagesBase =
    customBuckets.classrooms ||
    customBuckets.classroom ||
    import.meta.env.VITE_CLOUDFLARE_PAGES_URL ||
    'https://courseviewer-cf-pages.pages.dev';

  const targetUrl =
    classroomUrl ||
    (classId || data?.subject_code
      ? generateCloudflareClassroomUrl(activeItem || classId, data, pagesBase)
      : '');

  if (isMatching) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-3 bg-slate-950" dir="rtl">
        <Loader2 className="w-9 h-9 text-emerald-400 animate-spin" />
        <p className="text-xs font-bold text-slate-400">جاري البحث عن بيانات الغرفة الصفية...</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all select-none ${
        isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'min-h-[calc(100vh-140px)]'
      }`}
      dir="rtl"
    >
      {/* ── Top Floating Control Bar ── */}
      <div className="h-12 bg-slate-900/95 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300 z-30">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-emerald-400" />
            <span className="font-extrabold text-white">غرفة صفية افتراضية</span>
          </div>

          {/* Multi-version Switcher */}
          {rawList.length > 1 && (
            <div className="flex items-center gap-1.5 border-r border-white/10 pr-3 mr-1">
              <span className="text-[11px] text-slate-400 font-normal">الإصدار:</span>
              {rawList.map((_item: any, idx: number) => {
                const isSelected = selectedVersionIdx === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setSelectedVersionIdx(idx);
                      setLoading(true);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black shadow-md'
                        : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    v{idx + 1}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Reload Button */}
          <button
            onClick={() => {
              setLoading(true);
              setIframeKey((k) => k + 1);
            }}
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="إعادة تشغيل"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* Open in New Tab */}
          {targetUrl && (
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5 flex items-center gap-1"
              title="فتح في نافذة مستقلة"
            >
              <ExternalLink size={14} />
            </a>
          )}

          {/* Mobile Landscape & Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="sm:hidden px-2 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-xl border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition-colors active:scale-95"
            title="تدوير أفقي وملء الشاشة"
          >
            <Smartphone size={13} className="rotate-90 text-emerald-400" />
            <span>عرض أفقي</span>
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl border border-white/10 text-emerald-400 hover:text-emerald-300 transition-colors"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* ── Mode: Cloudflare Pages Standalone Player via Iframe ── */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-slate-950">
        {loading && targetUrl && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-sm space-y-3">
            <Loader2 className="w-9 h-9 text-emerald-400 animate-spin" />
            <p className="text-xs font-bold text-slate-300">جاري تحميل المشغل التفاعلي...</p>
          </div>
        )}

        <iframe
          key={iframeKey}
          src={targetUrl}
          title="OpenMAIC Classroom Player"
          onLoad={() => setLoading(false)}
          className="w-full h-full min-h-[calc(100vh-185px)] border-none m-0 p-0 block bg-slate-950"
          allow="autoplay; encrypted-media; fullscreen; microphone; camera"
          allowFullScreen
        />
      </div>
    </div>
  );
}
