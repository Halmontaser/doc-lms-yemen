import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, X, Lock, Layers, CheckCircle2, Gem, Zap } from 'lucide-react';
import { resolveUnitIcon, resolveLessonIcon } from '../lib/subjectIcons';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { useSubscription } from '../hooks/useSubscription';
import { LessonUnlockModal } from './Subscription/LessonUnlockModal';
import { GuestLockModal } from './Subscription/GuestLockModal';
import { getDownloadedUnits, getLessonOfflineStatus, type LessonOfflineStatus } from '../services/unitOfflineManager';

interface SidebarLessonRowProps {
  lesson: any;
  lIdx: number;
  isSelected: boolean;
  isTeacherLocked: boolean;
  isGuestLessonLocked: boolean;
  isPointLocked: boolean;
  isDone: boolean;
  isOfflineDownloaded: boolean;
  userRole: 'student' | 'teacher';
  mappedLessonName?: string;
  onPress: (lesson: any, lIdx: number) => void;
}

const SidebarLessonRow = React.memo<SidebarLessonRowProps>(({
  lesson,
  lIdx,
  isSelected,
  isTeacherLocked,
  isGuestLessonLocked,
  isPointLocked,
  isDone,
  isOfflineDownloaded,
  userRole,
  mappedLessonName,
  onPress,
}) => {
  const LessonIcon = resolveLessonIcon(lesson, mappedLessonName, lIdx);
  const teacherBlocked = isTeacherLocked && userRole === 'student';

  return (
    <button
      type="button"
      disabled={teacherBlocked}
      onClick={() => onPress(lesson, lIdx)}
      className={`w-full text-right min-h-[44px] px-3 py-2 rounded-xl transition-colors flex items-center gap-2.5 border ${
        teacherBlocked
          ? 'opacity-40 cursor-not-allowed border-dashed border-rose-500/30 bg-slate-900/40'
          : isGuestLessonLocked || isPointLocked
          ? 'bg-amber-950/25 border-amber-500/30 text-slate-300 hover:bg-amber-950/40 cursor-pointer'
          : isSelected
          ? 'bg-sky-500/15 border-sky-400/50 text-white font-bold'
          : isOfflineDownloaded
          ? 'bg-teal-950/25 border-teal-500/30 text-slate-200 hover:bg-teal-950/40 cursor-pointer'
          : 'bg-slate-900/70 border-white/5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
      }`}
    >
      {teacherBlocked ? (
        <Lock className="w-4 h-4 text-rose-500/70 shrink-0" />
      ) : isGuestLessonLocked || isPointLocked ? (
        <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
          <Lock className="w-3.5 h-3.5" />
        </div>
      ) : isDone ? (
        <CheckCircle2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-sky-400' : 'text-emerald-400'}`} />
      ) : (
        <LessonIcon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-sky-400' : 'text-slate-500'}`} />
      )}

      <span className={`flex-1 min-w-0 text-xs sm:text-sm font-semibold leading-snug truncate ${isDone && !isSelected ? 'text-slate-400' : ''}`}>
        {lesson.lesson_name}
      </span>

      {isOfflineDownloaded && (
        <span
          className="text-[9px] px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 font-bold flex items-center shrink-0"
          title="متاح للمذاكرة بدون إنترنت"
        >
          <Zap className="w-2.5 h-2.5 text-teal-400" />
        </span>
      )}
      {isGuestLessonLocked ? (
        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
          <Lock className="w-2.5 h-2.5" />
          تسجيل
        </span>
      ) : isPointLocked ? (
        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
          <Gem className="w-3 h-3 text-cyan-400" />
          25 نقطة
        </span>
      ) : null}
    </button>
  );
});
SidebarLessonRow.displayName = 'SidebarLessonRow';

interface CourseSidebarProps {
  data: any;
  filename: string;
  units: any[];
  selectedUnitIdx: number;
  selectedLessonIdx: number;
  onSelectLesson: (uIdx: number, lIdx: number) => void;
  onSelectUnitQuiz?: (uIdx: number) => void;
  onClose: () => void;
  onNavigateHome: () => void;
  userRole: 'student' | 'teacher';
}

export function CourseSidebar({
  data, filename, units, selectedUnitIdx, selectedLessonIdx,
  onSelectLesson, onSelectUnitQuiz, onClose, onNavigateHome, userRole
}: CourseSidebarProps) {
  const { progress: authProgress } = useAuth();
  const { getLessonMastery } = useAppContext();
  const { isSubscribed, canAccessLesson, canAccessLessonByCoords, canAccessUnit, isGuest, gemsBalance, redeemFeature } = useSubscription();
  const [unlockTarget, setUnlockTarget] = useState<{ lesson: any; uIdx: number; lIdx: number } | null>(null);
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string; lessonName?: string; unitName?: string } | null>(null);
  const [iconMappings] = useState<Record<string, string>>({});

  // Memoize course lock settings per course instead of parsing JSON on every render
  const settingsKey = `course_settings_${filename}`;
  const { lockedUnits, lockedLessons } = useMemo(() => {
    try {
      const savedSettings = typeof localStorage !== 'undefined' ? localStorage.getItem(settingsKey) : null;
      const parsed = savedSettings ? JSON.parse(savedSettings) : {};
      return {
        lockedUnits: parsed.locked_units || {},
        lockedLessons: parsed.locked_lessons || {},
      };
    } catch {
      return { lockedUnits: {}, lockedLessons: {} };
    }
  }, [settingsKey]);

  // Track offline downloaded units/lessons for immediate reactive indicators
  const courseSlug = filename || data?.slug || data?.id || '';
  const [downloadedUnits, setDownloadedUnits] = useState<Set<string>>(() =>
    getDownloadedUnits(courseSlug)
  );
  const [offlineRev, setOfflineRev] = useState(0);

  useEffect(() => {
    setDownloadedUnits(getDownloadedUnits(courseSlug));

    const handleLessonDownloaded = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode) {
        setDownloadedUnits(prev => new Set(prev).add(String(uCode).toLowerCase()));
      }
      setOfflineRev(r => r + 1);
    };
    const handleLessonDeleted = () => {
      setDownloadedUnits(getDownloadedUnits(courseSlug));
      setOfflineRev(r => r + 1);
    };
    const handleUnitDeleted = (e: any) => {
      const uCode = e.detail?.unitCode;
      if (uCode) {
        setDownloadedUnits(prev => {
          const next = new Set(prev);
          next.delete(String(uCode).toLowerCase());
          return next;
        });
      }
      setOfflineRev(r => r + 1);
    };
    const handleAllCleared = () => {
      setDownloadedUnits(new Set());
      setOfflineRev(r => r + 1);
    };

    window.addEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
    window.addEventListener('lms:offline-lesson-deleted', handleLessonDeleted);
    window.addEventListener('lms:offline-unit-updated', handleLessonDownloaded);
    window.addEventListener('lms:offline-unit-deleted', handleUnitDeleted);
    window.addEventListener('lms:offline-all-cleared', handleAllCleared);

    return () => {
      window.removeEventListener('lms:offline-lesson-downloaded', handleLessonDownloaded);
      window.removeEventListener('lms:offline-lesson-deleted', handleLessonDeleted);
      window.removeEventListener('lms:offline-unit-updated', handleLessonDownloaded);
      window.removeEventListener('lms:offline-unit-deleted', handleUnitDeleted);
      window.removeEventListener('lms:offline-all-cleared', handleAllCleared);
    };
  }, [courseSlug]);

  const activeUnit = units[selectedUnitIdx];
  const unitOfflineStatusMap = useMemo(() => {
    const map = new Map<string, LessonOfflineStatus>();
    if (!activeUnit?.lessons) return map;
    for (const lesson of activeUnit.lessons) {
      const key = String(lesson.lesson_code || lesson.id || '');
      if (!key) continue;
      map.set(
        key,
        getLessonOfflineStatus(
          courseSlug,
          activeUnit.unit_code,
          lesson.lesson_code,
          lesson.start_page,
          lesson.end_page
        )
      );
    }
    return map;
  }, [activeUnit, courseSlug, offlineRev]);

  const handleRowPress = useCallback((lesson: any, lIdx: number) => {
    const isGuestLessonLocked = isGuest && !(selectedUnitIdx === 0 && lIdx === 0);
    if (isGuestLessonLocked) {
      setGuestLockModal({
        isOpen: true,
        title: 'هذا الدرس متاح للطلاب المسجلين',
        description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المقرر.',
        lessonName: lesson.lesson_name,
        unitName: activeUnit?.unit_name,
      });
      return;
    }
    const isPointLocked = !isGuest && userRole === 'student' && !canAccessLesson(lesson.id || lesson.lesson_code, lIdx);
    if (isPointLocked) {
      setUnlockTarget({ lesson, uIdx: selectedUnitIdx, lIdx });
      return;
    }
    onSelectLesson(selectedUnitIdx, lIdx);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) onClose();
  }, [isGuest, selectedUnitIdx, activeUnit?.unit_name, userRole, canAccessLesson, onSelectLesson, onClose]);

  return (
    <>
      {/* Mobile overlay backdrop (solid scrim — avoids compositor blur jank) */}
      <div onClick={onClose} className="fixed inset-0 bg-slate-950/75 z-40 lg:hidden" />

      {/* Sidebar panel — clean solid panel on mobile & desktop */}
      <div
        className="fixed lg:relative top-0 right-0 h-full w-[85vw] max-w-[320px] lg:w-72 xl:w-80 bg-slate-900 border-l border-white/10 shadow-2xl z-50 flex flex-col"
      >
        {/* Header */}
        <div className="p-3 sm:p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-l from-[var(--color-ksa-green)]/20 to-transparent shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={onNavigateHome}
              className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
              title="العودة للقائمة"
            >
              <ChevronLeft className="w-5 h-5 text-slate-300" />
            </button>
            <h2 className="text-xs sm:text-sm font-bold text-[var(--color-ksa-gold-light)] drop-shadow-md truncate">
              {data?.title || data?.subject || 'المنهج'}
            </h2>
          </div>
          <button onClick={onClose} className="lg:hidden w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/5 flex items-center justify-center">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>


        {/* Units switcher (Fast Navigation Chips) */}
        {units.length > 1 && (
          <div className="px-3 py-2 bg-slate-950/70 border-b border-white/10 shrink-0">
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                <span>الوحدات الدراسية</span>
              </p>
              <span className="text-[10px] text-slate-400 font-bold bg-white/5 px-2 py-0.5 rounded-md">
                {selectedUnitIdx + 1} / {units.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {units.map((unit: any, uIdx: number) => {
                const isCurrent = selectedUnitIdx === uIdx;
                const isTeacherLocked = lockedUnits[unit.unit_name] || lockedUnits[unit.unit_code];
                const isGuestUnitLocked = isGuest && uIdx > 0;
                const isUnitLocked = (isTeacherLocked && userRole === 'student') || isGuestUnitLocked;
                
                return (
                  <button
                    key={uIdx}
                    disabled={isTeacherLocked && userRole === 'student'}
                    onClick={() => {
                      if (isGuestUnitLocked) {
                        setGuestLockModal({
                          isOpen: true,
                          title: 'هذه الوحدة متاحة للطلاب المسجلين',
                          description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لفتح جميع وحدات المقرر ومتابعة دراستك.',
                          unitName: unit.unit_name
                        });
                        return;
                      }
                      if (!isCurrent) onSelectLesson(uIdx, 0);
                    }}
                    aria-label={`الوحدة ${uIdx + 1}: ${unit.unit_name}`}
                    title={isGuestUnitLocked ? `${unit.unit_name} (مغلق للزوار)` : unit.unit_name}
                    className={`min-w-[36px] h-[36px] rounded-xl text-xs font-bold transition-all border flex items-center justify-center shrink-0 cursor-pointer active:scale-95 ${
                      isCurrent
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 border-sky-400/40 text-white shadow-md shadow-sky-500/25'
                        : isGuestUnitLocked
                        ? 'bg-slate-900/80 border-amber-500/30 text-amber-400 hover:border-amber-400/50'
                        : isUnitLocked && userRole === 'student'
                        ? 'bg-slate-900/50 border-rose-500/20 text-slate-600 opacity-50'
                        : 'bg-slate-900/90 border-white/5 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-white/15'
                    }`}
                  >
                    {isGuestUnitLocked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : isUnitLocked && userRole === 'student' ? (
                      <Lock className="w-3.5 h-3.5 text-rose-500/50" />
                    ) : (
                      <span>{uIdx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Unit Lessons List — ONLY renders the active unit for extreme performance */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 custom-scrollbar bg-slate-950/20">
          {(() => {
            const unit = units[selectedUnitIdx];
            if (!unit) return null;
            
            const isUnitLocked = lockedUnits[unit.unit_name] || lockedUnits[unit.unit_code];
            const mappedUnitName = iconMappings[unit.unit_code] || iconMappings[unit.unit_name];
            const UnitIcon = resolveUnitIcon(unit, mappedUnitName, data?.subject || data?.subject_name);
            
            const lessonCount = unit.lessons?.length || 0;
            const completedInUnit = unit.lessons?.filter((l: any) => 
              authProgress?.[l.id] || authProgress?.[l.lesson_code] || getLessonMastery(l.lesson_code || l.id) >= 80
            ).length || 0;
            const unitPercent = lessonCount > 0 ? Math.round((completedInUnit / lessonCount) * 100) : 0;
            const isUnitFinished = lessonCount > 0 && completedInUnit === lessonCount;
            const isUnitDown = downloadedUnits.has(unit.unit_code?.toLowerCase());

            return (
              <div className="space-y-4">
                {/* Active Unit Header */}
                <div className="flex items-center justify-between bg-slate-900/40 p-3 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isUnitFinished ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[var(--color-ksa-green)]/20 text-[var(--color-ksa-gold)] shadow-inner'}`}>
                      {isUnitFinished ? <CheckCircle2 className="w-5 h-5" /> : <UnitIcon className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-xs sm:text-sm font-black text-white leading-tight truncate">{unit.unit_name}</h3>
                        {isUnitDown && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-0.5 shrink-0">
                            <Zap className="w-2.5 h-2.5 text-teal-400" />
                            <span>أوفلاين</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-bold text-slate-400 mt-1">{lessonCount} درساً</p>
                    </div>
                  </div>
                  
                  <div className="shrink-0 flex items-center">
                    {isUnitFinished ? (
                      <span className="text-[10px] font-black px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        مكتملة
                      </span>
                    ) : completedInUnit > 0 ? (
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="text-[10px] font-black text-emerald-400">{unitPercent}%</span>
                        <div className="w-12 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${unitPercent}%` }} />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Lessons */}
                <div className="space-y-1.5">
                  {unit.lessons?.map((lesson: any, lIdx: number) => {
                    const isSelected = selectedLessonIdx === lIdx;
                    const isTeacherLocked = Boolean(lockedLessons[lesson.lesson_name] || lockedLessons[lesson.lesson_code]);
                    const isGuestLessonLocked = isGuest && !(selectedUnitIdx === 0 && lIdx === 0);
                    const isPointLocked = !isGuest && userRole === 'student' && !canAccessLesson(lesson.id || lesson.lesson_code, lIdx);
                    const isDone = Boolean(authProgress?.[lesson.id] || authProgress?.[lesson.lesson_code] || getLessonMastery(lesson.lesson_code || lesson.id) >= 80);
                    const offlineKey = String(lesson.lesson_code || lesson.id || '');
                    const lessonOffline = unitOfflineStatusMap.get(offlineKey);

                    return (
                      <SidebarLessonRow
                        key={lesson.id || lesson.lesson_code || lIdx}
                        lesson={lesson}
                        lIdx={lIdx}
                        isSelected={isSelected}
                        isTeacherLocked={isTeacherLocked}
                        isGuestLessonLocked={isGuestLessonLocked}
                        isPointLocked={isPointLocked}
                        isDone={isDone}
                        isOfflineDownloaded={Boolean(lessonOffline?.isDownloaded)}
                        userRole={userRole}
                        mappedLessonName={iconMappings[lesson.lesson_code]}
                        onPress={handleRowPress}
                      />
                    );
                  })}
                  {(!unit.lessons || unit.lessons.length === 0) && (
                    <div className="p-6 text-center border border-dashed border-white/5 rounded-xl bg-slate-900/20">
                      <p className="text-xs font-bold text-slate-500">لا توجد دروس في هذه الوحدة</p>
                    </div>
                  )}

                  {/* Unit Quiz Button */}
                  <div className="pt-2 mt-2 border-t border-white/5">
                    <button
                      onClick={() => {
                        if (isGuest) {
                          setGuestLockModal({
                            isOpen: true,
                            title: 'اختبار الوحدة متاح للطلاب المسجلين',
                            description: 'سجّل حسابك المجاني في ثوانٍ لخوض اختبار الوحدة الشامل، قياس مستواك، وحفظ درجاتك.',
                            unitName: unit.unit_name
                          });
                          return;
                        }
                        if (onSelectUnitQuiz) onSelectUnitQuiz(selectedUnitIdx);
                        if (window.innerWidth < 1024) onClose();
                      }}
                      className={`w-full text-right min-h-[48px] p-3 rounded-xl transition-all duration-200 flex items-center gap-3 border ${
                        isGuest
                          ? 'bg-amber-950/20 border-amber-500/30 text-amber-300 hover:bg-amber-950/40'
                          : 'bg-indigo-900/40 border-indigo-500/30 text-indigo-300 hover:bg-indigo-900/60 hover:border-indigo-400/50 hover:shadow-md hover:text-indigo-200'
                      } cursor-pointer`}
                    >
                      {isGuest ? (
                        <Lock className="w-5 h-5 shrink-0 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 shrink-0 text-indigo-400" />
                      )}
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-xs sm:text-sm font-bold leading-snug line-clamp-1 truncate">
                          اختبار الوحدة الشامل
                        </span>
                      </div>
                      {isGuest && (
                        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          تسجيل
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Point-based Lesson Unlock Modal */}
      {unlockTarget && (
        <LessonUnlockModal
          isOpen={!!unlockTarget}
          onClose={() => setUnlockTarget(null)}
          lessonId={unlockTarget.lesson.id || unlockTarget.lesson.lesson_code}
          lessonTitle={unlockTarget.lesson.lesson_name}
          unitName={units[unlockTarget.uIdx]?.unit_name}
          lessonIndex={unlockTarget.lIdx}
          cost={25}
          currentGems={gemsBalance}
          onUnlockSuccess={() => {
            const { uIdx, lIdx } = unlockTarget;
            setUnlockTarget(null);
            onSelectLesson(uIdx, lIdx);
            if (window.innerWidth < 1024) onClose();
          }}
          redeemFeature={redeemFeature}
        />
      )}

      {/* Guest Lock Modal */}
      {guestLockModal && (
        <GuestLockModal
          isOpen={guestLockModal.isOpen}
          onClose={() => setGuestLockModal(null)}
          title={guestLockModal.title}
          description={guestLockModal.description}
          lessonName={guestLockModal.lessonName}
          unitName={guestLockModal.unitName}
          onGoToFirstLesson={() => {
            onSelectLesson(0, 0);
          }}
        />
      )}
    </>
  );
}
