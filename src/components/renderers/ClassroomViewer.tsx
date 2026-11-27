import React, { useState, useEffect, useRef } from 'react';
import { MonitorPlay, Users, Loader2, Minimize2, Maximize2, Radio, Zap } from 'lucide-react';
import { generateCloudflareClassroomUrl, CLOUDFLARE_PAGES_BASE } from '../../lib/utils';
import { toSafeAssetUrl } from '../../lib/apiConfig';
import { supabase } from '../../lib/supabase';
import { EmptyState } from './EmptyState';
import { useContentToken } from '../../hooks/useContentToken';
import { getLessonOfflineStatus } from '../../services/unitOfflineManager';
import { isMobileApp } from '../../lib/mobileBridge';

// ─── OpenMAIC Lesson Simulator Viewer ─────────────────────────────
// NOTE: This component is dedicated strictly to rendering OpenMAIC automated interactive
// lesson simulations via Cloudflare Pages iframe. It is completely independent of:
// 1) School Classes / Cohorts (CourseClass / ClassCoursesTab)
// 2) Live Interactive Tutoring Rooms (ClassSession / /session/:token)
export function ClassroomViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [mid, setMid] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const token = useContentToken(data?.subject_code || data?.course_slug || data?.course);

  useEffect(() => {
    let isMounted = true;
    async function matchClassroom() {
      if (data?.classroom_id || data?.classroom) {
        if (isMounted) setMid(data.classroom_id || data.classroom);
        return;
      }
      if (data?.lesson_id || data?.lesson_code || data?.lesson_name) {
        try {
          if (data.lesson_id) {
            const { data: byLessonId } = await supabase.from('classrooms').select('id, name, data').eq('lesson_id', data.lesson_id).maybeSingle();
            if (byLessonId?.id && isMounted) { setMid(byLessonId.id); setLoading(false); return; }
          }
          if (data.lesson_code) {
            const { data: byCode } = await supabase.from('classrooms').select('id, name, data').eq('lesson_code', data.lesson_code).maybeSingle();
            if (byCode?.id && isMounted) { setMid(byCode.id); setLoading(false); return; }
          }
        } catch (_err) {}
      }
      if (data?.lesson_name && (!data?.classrooms || data.classrooms.length === 0)) {
        setLoading(true);
        fetch(toSafeAssetUrl('/classrooms.json'))
          .then(r => r.json())
          .then(l => {
            const m = l.find((c: any) => c.name && data.lesson_name && (c.name.includes(data.lesson_name) || data.lesson_name.includes(c.name)));
            if (m && isMounted) setMid(m.id);
            if (isMounted) setLoading(false);
          }).catch(() => { if (isMounted) setLoading(false); });
      }
    }
    matchClassroom();
    return () => { isMounted = false; };
  }, [data?.lesson_id, data?.lesson_code, data?.lesson_name, data?.classroom_id]);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  const list = data.classrooms || data.classroomsid || (data.classroom_id ? [data.classroom_id] : []);
  const activeItem = list[selectedVersionIdx] || list[0];
  const id = activeItem ? (typeof activeItem === 'string' ? activeItem : (activeItem?.classroom_id || activeItem?.id)) : mid;
  const pagesBase = customBuckets.classrooms || customBuckets.classroom || CLOUDFLARE_PAGES_BASE || 'https://courseviewer.lms-yemen.com';
  let url = generateCloudflareClassroomUrl(activeItem || id, data, pagesBase, token || undefined);

  const isClassroomOffline = getLessonOfflineStatus(
    data?.course_slug || data?.subject_code || '',
    data?.unit_code || data?.unit_id || '',
    data?.lesson_code || data?.lesson_id || ''
  ).hasClassroom;

  if (url && isClassroomOffline && !url.includes('offline=')) {
    url += (url.includes('?') ? '&' : '?') + 'offline=1';
  }

  if (!url) return <EmptyState icon={Radio} message="لا توجد حصة افتراضية مسجلة لهذا الدرس" color="text-purple-400" />;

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
      className={`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative shadow-2xl transition-all select-none ${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[600px]'}`}
      dir="rtl"
    >
      {(!isMobileApp() || list.length > 1) && (
      <div className="absolute top-4 right-4 z-30 bg-slate-900/90 px-4 py-2 rounded-2xl text-slate-200 font-bold text-sm border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        {!isMobileApp() && (
          <div className="flex items-center gap-2">
            <Users size={16} className="text-emerald-400" />
            <span>قاعة OpenMAIC الذكية (محاكاة الدرس)</span>
          </div>
        )}
        {isClassroomOffline && !isMobileApp() && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-1">
            <Zap size={11} className="text-teal-400" />
            <span>مشغل أوفلاين</span>
          </span>
        )}
        {list.length > 1 && (
          <div className="flex items-center gap-1.5 border-r border-white/10 pr-3 mr-1">
            <span className="text-xs text-slate-400 font-normal">الإصدار:</span>
            {list.map((_item: any, idx: number) => {
              const isSelected = selectedVersionIdx === idx;
              return (
                <button key={idx} onClick={() => setSelectedVersionIdx(idx)} className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${isSelected ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black' : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'}`}>
                  v{idx + 1}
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
      <iframe
        key={id || url}
        src={url}
        title="OpenMAIC Classroom Player"
        className="w-full h-full border-none absolute inset-0"
        allow="autoplay; encrypted-media; fullscreen; microphone; camera"
        allowFullScreen
      />
    </div>
  );
}
