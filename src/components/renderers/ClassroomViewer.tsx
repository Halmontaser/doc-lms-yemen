import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Loader2, Minimize2, Maximize2, BookOpen } from 'lucide-react';
import { cleanUnitCode, cleanLessonCode } from '../../lib/utils';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { supabase } from '../../lib/supabase';
import { EmptyState, NoActivityAvailable } from './EmptyState';
import { checkLocalClassroom, revokeLocalObjectUrls } from '../../modules/local-players/localClassroomResolver';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { isMobileApp, getMobilePlatform } from '../../lib/mobileBridge';
import { emitCourseViewerAssetEvent } from '../../features/student-tracking/courseviewer2Bridge';
import { GifLoader } from '../GifLoader';

const LocalClassroomPlayer = lazy(() =>
  import('../../modules/local-players/LocalClassroomPlayer').then((m) => ({
    default: m.LocalClassroomPlayer,
  }))
);
const ClassPlayer = lazy(() =>
  import('../ClassPlayer/ClassPlayer').then((m) => ({
    default: m.ClassPlayer,
  }))
);

export function ClassroomViewer({ data, customBuckets: _customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const { isOnline } = useNetworkStatus();
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [mid, setMid] = useState<string | null>(null);
  const [hasLocalFallback, setHasLocalFallback] = useState<boolean | null>(null);
  const [versionOfflineMap, setVersionOfflineMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isClassPlayerOpen, setIsClassPlayerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const autoLaunchedKeyRef = useRef<string | null>(null);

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
    let active = true;
    if (!s || !u || !l || list.length === 0) {
      setVersionOfflineMap({});
      return;
    }
    Promise.all(
      list.map(async (item: any) => {
        const id = typeof item === 'string' ? item : item?.classroom_id || item?.id || '';
        if (!id) return [id, false] as const;
        const res = await checkLocalClassroom(s, u, l, id).catch(() => null);
        if (res?.objectUrls) revokeLocalObjectUrls(res.objectUrls);
        return [id, Boolean(res && res.isOffline)] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, boolean> = {};
      for (const [id, ok] of entries) {
        if (id) next[id] = ok;
      }
      setVersionOfflineMap(next);
    });
    return () => {
      active = false;
    };
  }, [s, u, l, list.length]);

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

  const reportedClassroomKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!resolvedId || !s || !isMobileApp() || getMobilePlatform() !== 'android') return;
    if (!isOnline && hasLocalFallback === false) return;
    const launchKey = `${s}/${u}/${l}/${resolvedId}`;
    if (autoLaunchedKeyRef.current === launchKey) return;
    autoLaunchedKeyRef.current = launchKey;
    setIsClassPlayerOpen(true);
  }, [resolvedId, s, u, l, isOnline, hasLocalFallback]);

  useEffect(() => {
    if (!resolvedId || !s || hasLocalFallback === null) return;
    const reportKey = `${s}/${u}/${l}/${resolvedId}`;
    if (reportedClassroomKeyRef.current === reportKey) return;
    reportedClassroomKeyRef.current = reportKey;

    emitCourseViewerAssetEvent({
      activityType: 'classrooms',
      action: 'classroom_opened',
      subject: s,
      unit: u,
      lesson: l,
      classroomId: resolvedId,
      isOfflinePlaying: Boolean(hasLocalFallback && !isOnline),
      metadata: { lesson_title: data?.lesson_name, has_local_fallback: Boolean(hasLocalFallback) },
    });
  }, [resolvedId, s, u, l, hasLocalFallback, isOnline, data?.lesson_name]);

  if (loading) {
    return (
      <GifLoader size="lg" dark label="جاري تحضير الفصل التفاعلي..." className="py-20" />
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

  if (isClassPlayerOpen) {
    return (
      <Suspense
        fallback={
          <GifLoader size="lg" dark label="جاري فتح المشغل بالوضع الأفقي..." className="py-20" />
        }
      >
        <ClassPlayer
          subject={s}
          unit={u}
          lesson={l}
          classroomId={resolvedId}
          title={data?.lesson_name}
          classroomsList={list}
          selectedVersionIdx={selectedVersionIdx}
          onSelectVersion={setSelectedVersionIdx}
          versionOfflineMap={versionOfflineMap}
          isOnline={isOnline}
          forceLandscape={true}
          onExit={() => setIsClassPlayerOpen(false)}
        />
      </Suspense>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative shadow-2xl transition-all select-none ${
        isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[300px] sm:min-h-[560px]'
      }`}
      dir="rtl"
    >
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
              const itemId = typeof _item === 'string' ? _item : _item?.classroom_id || _item?.id || '';
              const isCachedVersion = itemId ? Boolean(versionOfflineMap[itemId]) : false;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedVersionIdx(idx)}
                  title={isCachedVersion ? 'متاح بدون إنترنت' : (!isOnline ? 'غير محفوظ بدون إنترنت' : undefined)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all border inline-flex items-center gap-1 ${
                    isSelected
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black'
                      : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>{idx + 1}</span>
                  {isCachedVersion && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  )}
                </button>
              );
            })}
          </div>
        )}
        <div className={`${!isMobileApp() || list.length > 1 ? 'border-r border-white/10 pr-2 mr-1' : ''} flex items-center gap-1.5`}>
          <button
            type="button"
            onClick={() => setIsClassPlayerOpen(true)}
            aria-label="تشغيل الحصة في الوضع الأفقي الكامل"
            title="فتح في الوضع الأفقي الكامل (ClassPlayer)"
            className="min-h-[36px] px-3 py-1 rounded-lg bg-indigo-600/90 hover:bg-indigo-500 text-white text-[11px] font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Maximize2 size={13} />
            <span>وضع أفقي</span>
          </button>
          {!isMobileApp() && (
            <button
              onClick={toggleFullscreen}
              className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white"
              title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 w-full h-full min-h-[300px] sm:min-h-[540px]">
        <Suspense
          fallback={
            <GifLoader
              size="lg"
              dark
              label="جاري تجهيز الدرس التفاعلي..."
              className="w-full h-full min-h-[500px] bg-slate-950"
            />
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
