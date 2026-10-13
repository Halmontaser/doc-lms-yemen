import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronDown, X, Lock, Layers, CheckCircle2, Check, Gem, Sparkles } from 'lucide-react';
import { resolveUnitIcon, resolveLessonIcon } from '../lib/subjectIcons';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { useSubscription } from '../hooks/useSubscription';
import { LessonUnlockModal } from './Subscription/LessonUnlockModal';
import { GuestLockModal } from './Subscription/GuestLockModal';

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
  const [iconMappings, setIconMappings] = useState<Record<string, string>>({});

  // Course settings for locking
  const settingsKey = `course_settings_${filename}`;
  const savedSettings = localStorage.getItem(settingsKey);
  const courseSettings = savedSettings ? JSON.parse(savedSettings) : {};
  const lockedUnits = courseSettings.locked_units || {};
  const lockedLessons = courseSettings.locked_lessons || {};

  return (
    <>
      {/* Mobile overlay backdrop */}
      <div onClick={onClose} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden" />

      {/* Sidebar panel — slides from right on mobile, static on desktop */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed lg:relative top-0 right-0 h-full w-[85vw] max-w-[320px] lg:w-72 xl:w-80 bg-slate-900/95 backdrop-blur-2xl border-l border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.5)] z-50 flex flex-col"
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


        {/* Units switcher (Fast Navigation) */}
        {units.length > 1 && (
          <div className="px-3 py-2 bg-slate-950/60 border-b border-white/5 shrink-0">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <Layers className="w-3 h-3 text-[var(--color-ksa-gold)]" />
                الوحدات:
              </p>
              <span className="text-[9px] text-slate-500 font-bold">{selectedUnitIdx + 1} من {units.length}</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 px-1">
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
                    title={isGuestUnitLocked ? `${unit.unit_name} (مغلق للزوار)` : unit.unit_name}
                    className={`min-w-[32px] h-[32px] rounded-lg text-xs font-black transition-all border flex items-center justify-center shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'bg-gradient-to-br from-[var(--color-ksa-green)] to-emerald-600 border-[var(--color-ksa-green-light)] text-white shadow-md shadow-[var(--color-ksa-green)]/20'
                        : isGuestUnitLocked
                        ? 'bg-slate-900/70 border-amber-500/30 text-amber-400 hover:border-amber-400/50'
                        : isUnitLocked && userRole === 'student'
                        ? 'bg-slate-900/50 border-red-500/20 text-slate-600 opacity-50'
                        : 'bg-slate-900 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {isGuestUnitLocked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : isUnitLocked && userRole === 'student' ? (
                      <Lock className="w-3.5 h-3.5 text-red-500/50" />
                    ) : (
                      (uIdx + 1)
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

            return (
              <div className="space-y-4">
                {/* Active Unit Header */}
                <div className="flex items-center justify-between bg-slate-900/40 p-3 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isUnitFinished ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[var(--color-ksa-green)]/20 text-[var(--color-ksa-gold)] shadow-inner'}`}>
                      {isUnitFinished ? <CheckCircle2 className="w-5 h-5" /> : <UnitIcon className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-white leading-tight truncate">{unit.unit_name}</h3>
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
                <div className="space-y-2">
                  {unit.lessons?.map((lesson: any, lIdx: number) => {
                    const isSelected = selectedLessonIdx === lIdx;
                    const isTeacherLocked = lockedLessons[lesson.lesson_name] || lockedLessons[lesson.lesson_code];
                    const isGuestLessonLocked = isGuest && !(selectedUnitIdx === 0 && lIdx === 0);
                    const isPointLocked = !isGuest && userRole === 'student' && !canAccessLesson(lesson.id || lesson.lesson_code, lIdx);
                    const mappedLessonName = iconMappings[lesson.lesson_code];
                    const LessonIcon = resolveLessonIcon(lesson, mappedLessonName, lIdx);
                    const isDone = authProgress?.[lesson.id] || authProgress?.[lesson.lesson_code] || getLessonMastery(lesson.lesson_code || lesson.id) >= 80;

                    return (
                      <button
                        key={lIdx}
                        disabled={isTeacherLocked && userRole === 'student'}
                        onClick={() => {
                          if (isGuestLessonLocked) {
                            setGuestLockModal({
                              isOpen: true,
                              title: 'هذا الدرس متاح للطلاب المسجلين',
                              description: 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة جميع دروس ووحدات المقرر.',
                              lessonName: lesson.lesson_name,
                              unitName: unit.unit_name
                            });
                            return;
                          }
                          if (isPointLocked) {
                            setUnlockTarget({ lesson, uIdx: selectedUnitIdx, lIdx });
                            return;
                          }
                          onSelectLesson(selectedUnitIdx, lIdx);
                          if (window.innerWidth < 1024) onClose();
                        }}
                        className={`w-full text-right min-h-[48px] p-3 rounded-xl transition-all duration-200 flex items-center gap-3 border ${
                          isTeacherLocked && userRole === 'student'
                            ? 'opacity-40 cursor-not-allowed border-dashed border-red-500/30 bg-slate-900/30'
                            : isGuestLessonLocked
                            ? 'bg-amber-950/20 border-amber-500/30 text-slate-300 hover:bg-amber-950/40 hover:border-amber-500/50 cursor-pointer'
                            : isPointLocked
                            ? 'bg-amber-950/20 border-amber-500/30 text-slate-300 hover:bg-amber-950/40 hover:border-amber-500/50'
                            : isSelected
                            ? 'bg-gradient-to-r from-[var(--color-ksa-green)]/20 to-[var(--color-ksa-green)]/5 border-[var(--color-ksa-green)]/40 text-white shadow-[0_0_15px_rgba(0,143,69,0.1)]'
                            : 'bg-slate-900/60 border-white/5 text-slate-300 hover:bg-slate-800 hover:border-white/10 hover:shadow-md cursor-pointer'
                        }`}
                      >
                        {isTeacherLocked && userRole === 'student' ? (
                          <Lock className="w-4 h-4 text-red-500/70 shrink-0" />
                        ) : isGuestLessonLocked ? (
                          <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                            <Lock className="w-3.5 h-3.5" />
                          </div>
                        ) : isPointLocked ? (
                          <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                            <Lock className="w-3.5 h-3.5" />
                          </div>
                        ) : isDone ? (
                          <CheckCircle2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--color-ksa-gold)]' : 'text-emerald-400'}`} />
                        ) : (
                          <LessonIcon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--color-ksa-gold)]' : 'text-slate-500'}`} />
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                          <span className={`text-xs sm:text-sm font-bold leading-snug line-clamp-1 truncate ${isDone && !isSelected ? 'text-slate-400' : ''}`}>
                            {lesson.lesson_name}
                          </span>
                        </div>
                        {isGuestLessonLocked ? (
                          <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            تسجيل
                          </span>
                        ) : isPointLocked ? (
                          <span className="text-[10px] font-black text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                            <Gem className="w-3 h-3 text-cyan-400" />
                            25 نقطة
                          </span>
                        ) : isDone && !isSelected && (
                          <span className="text-[9px] font-black text-emerald-500/50 shrink-0">مكتمل</span>
                        )}
                      </button>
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
      </motion.div>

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
