import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, HardDrive, Maximize2, RotateCw, X } from 'lucide-react';
import { GifLoader } from '../GifLoader';
import { cleanLessonCode, cleanUnitCode } from '../../lib/utils';
import {
  enterNativeLandscapeClassPlayer,
  exitNativeLandscapeClassPlayer,
  getMobilePlatform,
  isMobileApp,
  onNativeMessage,
} from '../../lib/mobileBridge';
import { emitCourseViewerAssetEvent } from '../../features/student-tracking/courseviewer2Bridge';

const LocalClassroomPlayer = lazy(() =>
  import('../../modules/local-players/LocalClassroomPlayer').then((m) => ({
    default: m.LocalClassroomPlayer,
  }))
);

export interface ClassPlayerProps {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  title?: string;
  classroomsList?: any[];
  selectedVersionIdx?: number;
  onSelectVersion?: (idx: number) => void;
  versionOfflineMap?: Record<string, boolean>;
  isOnline?: boolean;
  forceLandscape?: boolean;
  onExit: () => void;
}

/**
 * Full-viewport Android-landscape ClassPlayer.
 * Preserves IndexedDB offline classroom media blobs by running inside the primary WebView
 * while locking Android Activity orientation to SENSOR_LANDSCAPE with sticky immersive bars.
 */
export const ClassPlayer: React.FC<ClassPlayerProps> = ({
  subject,
  unit,
  lesson,
  classroomId,
  title,
  classroomsList = [],
  selectedVersionIdx = 0,
  onSelectVersion,
  versionOfflineMap = {},
  isOnline = true,
  forceLandscape = true,
  onExit,
}) => {
  const s = (subject || '').trim();
  const u = cleanUnitCode(unit || '');
  const l = cleanLessonCode(lesson || '');

  const [isMobileLandscape, setIsMobileLandscape] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
  });
  const [isMobilePortrait, setIsMobilePortrait] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 && window.innerHeight > window.innerWidth;
  });
  const [hintDismissed, setHintDismissed] = useState(false);

  const exitedRef = useRef(false);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const handleExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    emitCourseViewerAssetEvent({
      activityType: 'classrooms',
      action: 'exited_classplayer',
      subject: s,
      unit: u,
      lesson: l,
      classroomId,
      isOfflinePlaying: Boolean(classroomId && versionOfflineMap[classroomId] && !isOnline),
      metadata: { lesson_title: title, forced_landscape: forceLandscape },
    });
    void exitNativeLandscapeClassPlayer().finally(() => {
      onExitRef.current();
    });
  }, [s, u, l, classroomId, versionOfflineMap, isOnline, title, forceLandscape]);

  useEffect(() => {
    if (forceLandscape) {
      void enterNativeLandscapeClassPlayer({
        subject: s,
        unit: u,
        lesson: l,
        classroomId,
      });
    }

    emitCourseViewerAssetEvent({
      activityType: 'classrooms',
      action: 'opened_classplayer',
      subject: s,
      unit: u,
      lesson: l,
      classroomId,
      isOfflinePlaying: Boolean(classroomId && versionOfflineMap[classroomId] && !isOnline),
      metadata: {
        lesson_title: title,
        platform: isMobileApp() ? getMobilePlatform() : 'web',
        forced_landscape: forceLandscape,
      },
    });

    const unsubNativeExit = onNativeMessage('EXIT_CLASSPLAYER', () => {
      if (!exitedRef.current) {
        exitedRef.current = true;
        emitCourseViewerAssetEvent({
          activityType: 'classrooms',
          action: 'exited_classplayer',
          subject: s,
          unit: u,
          lesson: l,
          classroomId,
          isOfflinePlaying: Boolean(classroomId && versionOfflineMap[classroomId] && !isOnline),
          metadata: { lesson_title: title, forced_landscape: forceLandscape },
        });
      }
      void exitNativeLandscapeClassPlayer().finally(() => {
        onExitRef.current();
      });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unsubNativeExit();
      window.removeEventListener('keydown', onKeyDown);
      if (!exitedRef.current) {
        exitedRef.current = true;
        emitCourseViewerAssetEvent({
          activityType: 'classrooms',
          action: 'exited_classplayer',
          subject: s,
          unit: u,
          lesson: l,
          classroomId,
          isOfflinePlaying: Boolean(classroomId && versionOfflineMap[classroomId] && !isOnline),
          metadata: { lesson_title: title, forced_landscape: forceLandscape, reason: 'unmount' },
        });
        void exitNativeLandscapeClassPlayer();
      }
    };
  }, [s, u, l, classroomId, title, forceLandscape, isOnline, versionOfflineMap, handleExit]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(orientation: landscape) and (max-height: 560px)');
    const update = () => {
      const landscape = mq ? mq.matches : window.innerWidth > window.innerHeight && window.innerHeight <= 560;
      setIsMobileLandscape(landscape);
      setIsMobilePortrait(window.innerWidth < 768 && window.innerHeight > window.innerWidth);
    };
    update();
    window.addEventListener('resize', update);
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  const isCurrentOfflineReady = Boolean(classroomId && versionOfflineMap[classroomId]);

  return (
    <div
      data-testid="classplayer-root"
      dir="rtl"
      className="fixed inset-0 z-[150] bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none"
      style={{ width: '100vw', height: '100dvh' }}
    >
      {/* Slim external top header ONLY outside mobile landscape; in mobile landscape the zero-occlusion side rail handles Exit so slides get 100% of vertical height */}
      {!isMobileLandscape && (
        <header className="h-12 px-3 sm:px-4 bg-slate-900/95 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 z-40">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleExit}
              aria-label="إغلاق مشغل الحصة والعودة"
              className="min-h-[40px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 flex items-center gap-1.5 text-xs font-black shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إغلاق</span>
            </button>
            <BookOpen className="w-4 h-4 text-emerald-400 shrink-0 hidden sm:block" />
            <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
              {title || 'مشغل الفصل التفاعلي'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCurrentOfflineReady && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/40 text-[10px] font-black text-emerald-300">
                <HardDrive className="w-3 h-3 text-emerald-400" />
                <span className="hidden sm:inline">أوفلاين</span>
              </span>
            )}

            {classroomsList.length > 1 && onSelectVersion && (
              <div className="flex items-center gap-1 bg-slate-950/70 p-0.5 rounded-xl border border-white/10">
                {classroomsList.map((item: any, idx: number) => {
                  const id = typeof item === 'string' ? item : item?.classroom_id || item?.id || '';
                  const selected = idx === selectedVersionIdx;
                  return (
                    <button
                      key={id || idx}
                      type="button"
                      onClick={() => onSelectVersion(idx)}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {forceLandscape && !isMobileApp() && (
              <button
                type="button"
                onClick={() => void enterNativeLandscapeClassPlayer({ subject: s, unit: u, lesson: l, classroomId })}
                aria-label="ملء الشاشة بالوضع الأفقي"
                title="ملء الشاشة بالوضع الأفقي"
                className="min-h-[36px] min-w-[36px] p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 flex items-center justify-center cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Non-native mobile browser portrait hint (never overlaps slide canvas because it stays in slim flex band) */}
      {isMobilePortrait && !isMobileApp() && !hintDismissed && (
        <div className="px-3 py-1.5 bg-indigo-950/90 border-b border-indigo-500/30 flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <RotateCw className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            <span>أدر الهاتف إلى الوضع الأفقي لمشاهدة الشرائح بملء الشاشة</span>
          </div>
          <button
            type="button"
            onClick={() => setHintDismissed(true)}
            aria-label="إخفاء التنبيه"
            className="px-2 py-0.5 rounded bg-white/10 text-white"
          >
            حسناً
          </button>
        </div>
      )}

      {/* Stage Area (bounded flex-1 min-h-0 guarantees zero clipping in all viewports) */}
      <div className="flex-1 min-w-0 min-h-0 w-full relative overflow-hidden">
        <Suspense
          fallback={
            <GifLoader
              size="lg"
              dark
              label="جاري تجهيز مشغل الفصل التفاعلي..."
              className="w-full h-full bg-slate-950"
            />
          }
        >
          <LocalClassroomPlayer
            subject={s}
            unit={u}
            lesson={l}
            classroomId={classroomId}
            title={title}
            inClassPlayer={true}
            onExitClassPlayer={handleExit}
          />
        </Suspense>
      </div>
    </div>
  );
};
