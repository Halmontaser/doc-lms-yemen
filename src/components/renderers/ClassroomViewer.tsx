import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Loader2, Minimize2, Maximize2, BookOpen } from 'lucide-react';
import { cleanUnitCode, cleanLessonCode } from '../../lib/utils';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { supabase } from '../../lib/supabase';
import { EmptyState, NoActivityAvailable } from './EmptyState';
import { checkLocalClassroom, revokeLocalObjectUrls } from '../../modules/local-players/localClassroomResolver';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { isMobileApp } from '../../lib/mobileBridge';

const LocalClassroomPlayer = lazy(() =>
  import('../../modules/local-players/LocalClassroomPlayer').then((m) => ({
    default: m.LocalClassroomPlayer,
  }))
);

export function ClassroomViewer({ data, customBuckets: _customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const { isOnline } = useNetworkStatus();
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [mid, setMid] = useState<string | null>(null);
  const [hasLocalFallback, setHasLocalFallback] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const s = (data?.subject_code || data?.course_slug || data?.course || '').trim();
  const u = cleanUnitCode(data?.unit_code || data?.unit_id || '');
  const l = cleanLessonCode(data?.lesson_code || data?.lesson_id || '');

  const list = data?.classrooms || data?.classroomsid || (data?.classroom_id ? [data.classroom_id] : []);
  const activeItem = list[selectedVersionIdx] || list[0];
  const explicitId = activeItem
    ? typeof activeItem === 'string'
      ? activeItem
      : activeItem?.classroom_id || activeItem?.id
    : null;
  const resolvedId = explicitId || mid || '';

  useEffect(() => {
    setSelectedVersionIdx(0);
  }, [s, u, l]);

  useEffect(() => {
    let isMounted = true;
    setMid(null);
    setHasLocalFallback(null);

    async function matchClassroom() {
      if (s && u && l) {
        const localCheck = await checkLocalClassroom(s, u, l, explicitId || '');
        const cachedClassroomId = localCheck?.record?.classroomId || null;
        if (localCheck?.objectUrls) {
          revokeLocalObjectUrls(localCheck.objectUrls);
        }
        const hasCached = Boolean(localCheck && localCheck.isOffline);
        if (isMounted) {
          setHasLocalFallback(hasCached);
          if (!explicitId && cachedClassroomId) {
            setMid(cachedClassroomId);
          }
        }
        if (hasCached && !isOnline) {
          return;
        }
      }

      if (explicitId) {
        if (isMounted) setMid(explicitId);
        return;
      }

      if (!isOnline) {
        if (isMounted) setHasLocalFallback((prev) => (prev === null ? false : prev));
        return;
      }

      if (data?.lesson_id || data?.lesson_code || data?.lesson_name) {
        try {
          if (data.lesson_id) {
            const { data: byLessonId } = await supabase
              .from('classrooms')
              .select('id, name, data')
              .eq('lesson_id', data.lesson_id)
              .maybeSingle();
            if (byLessonId?.id && isMounted) {
              setMid(byLessonId.id);
              setLoading(false);
              return;
            }
          }
          if (data.lesson_code) {
            const { data: byCode } = await supabase
              .from('classrooms')
              .select('id, name, data')
              .eq('lesson_code', data.lesson_code)
              .maybeSingle();
            if (byCode?.id && isMounted) {
              setMid(byCode.id);
              setLoading(false);
              return;
            }
          }
        } catch {
          // ignore network errors
        }
      }

      if (data?.lesson_name && (!data?.classrooms || data.classrooms.length === 0)) {
        setLoading(true);
        fetch(toSafeAssetUrl('/classrooms.json'))
          .then((r) => r.json())
          .then((arr) => {
            const m = Array.isArray(arr)
              ? arr.find(
                  (c: any) =>
                    c.name &&
                    data.lesson_name &&
                    (c.name.includes(data.lesson_name) || data.lesson_name.includes(c.name))
                )
              : null;
            if (m && isMounted) setMid(m.id);
            if (isMounted) setLoading(false);
          })
          .catch(() => {
            if (isMounted) setLoading(false);
          });
      }
    }

    matchClassroom();
    return () => {
      isMounted = false;
    };
  }, [data?.lesson_id, data?.lesson_code, data?.lesson_name, data?.classroom_id, s, u, l, explicitId, isOnline]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (!s && !resolvedId) {
    return <NoActivityAvailable />;
  }

  if (!isOnline && hasLocalFallback === false) {
    return <NoActivityAvailable offlineBlocked />;
  }

  if (isOnline && !resolvedId && hasLocalFallback === false) {
    return <NoActivityAvailable />;
  }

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

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative shadow-2xl transition-all select-none ${
        isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[600px]'
      }`}
      dir="rtl"
    >
      {(!isMobileApp() || list.length > 1) && (
        <div className="absolute top-3 left-3 z-30 bg-slate-900/90 px-3 py-1.5 rounded-2xl text-slate-200 font-bold text-xs border border-white/10 flex items-center gap-2.5 shadow-lg backdrop-blur-md">
          {!isMobileApp() && (
            <div className="flex items-center gap-1.5">
              <BookOpen size={14} className="text-emerald-400" />
              <span>الشرح التفاعلي</span>
            </div>
          )}
          {list.length > 1 && (
            <div className="flex items-center gap-1.5 border-r border-white/10 pr-2.5 mr-1">
              <span className="text-[11px] text-slate-400 font-normal">النموذج:</span>
              {list.map((_item: any, idx: number) => {
                const isSelected = selectedVersionIdx === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => setSelectedVersionIdx(idx)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all border ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black'
                        : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          )}
          {!isMobileApp() && (
            <div className="border-r border-white/10 pr-2 mr-1">
              <button
                onClick={toggleFullscreen}
                className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white"
                title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 w-full h-full min-h-[600px]">
        <Suspense
          fallback={
            <div className="w-full h-full min-h-[500px] flex flex-col items-center justify-center gap-3 bg-slate-950 text-slate-300">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              <span className="text-xs font-bold">جاري تجهيز الدرس التفاعلي...</span>
            </div>
          }
        >
          <LocalClassroomPlayer
            subject={s}
            unit={u}
            lesson={l}
            classroomId={resolvedId}
            title={data?.lesson_name}
          />
        </Suspense>
      </div>
    </div>
  );
}
export { EmptyState };
