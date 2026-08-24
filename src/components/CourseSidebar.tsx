import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, X, Lock, Layers } from 'lucide-react';
import { resolveUnitIcon, resolveLessonIcon } from '../lib/subjectIcons';
import { supabase } from '../lib/supabase';

interface CourseSidebarProps {
  data: any;
  filename: string;
  units: any[];
  selectedUnitIdx: number;
  selectedLessonIdx: number;
  onSelectLesson: (uIdx: number, lIdx: number) => void;
  onClose: () => void;
  onNavigateHome: () => void;
  subcourses: Array<{ filename: string; subject: string; subject_code: string }>;
  onSwitchSubcourse: (filename: string) => void;
  userRole: 'student' | 'teacher';
}

export function CourseSidebar({
  data, filename, units, selectedUnitIdx, selectedLessonIdx,
  onSelectLesson, onClose, onNavigateHome, subcourses, onSwitchSubcourse, userRole
}: CourseSidebarProps) {
  const [iconMappings, setIconMappings] = useState<Record<string, string>>({});

  // Load icon mappings
  useEffect(() => {
    if (!filename) return;
    // (async () => {
    //   try {
    //     const { data: mappingsData } = await supabase
    //       .from('icon_mappings').select('id, icon_name').like('id', `${filename}_%`);
    //     if (mappingsData) {
    //       const mapped: Record<string, string> = {};
    //       mappingsData.forEach((row: any) => {
    //         const itemId = row.id.substring(filename.length + 1);
    //         mapped[itemId] = row.icon_name;
    //       });
    //       setIconMappings(mapped);
    //     }
    //   } catch (err) { console.warn("Could not fetch icon mappings:", err); }
    // })();
  }, [filename]);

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
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-ksa-gold-light)] drop-shadow-md truncate">
              {data?.title || data?.subject || 'المنهج'}
            </h2>
          </div>
          <button onClick={onClose} className="lg:hidden w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/5 flex items-center justify-center">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Subcourses switcher */}
        {subcourses.length > 1 && (
          <div className="px-3 py-2 bg-slate-950/80 border-b border-white/10 shrink-0">
            <p className="text-[10px] font-bold text-slate-400 mb-1.5 flex items-center gap-1">
              <Layers className="w-3 h-3 text-[var(--color-ksa-gold)]" />
              فروع المادة:
            </p>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
              {subcourses.map(sub => {
                const isCurrent = sub.filename === filename;
                return (
                  <button
                    key={sub.filename}
                    onClick={() => { if (!isCurrent) onSwitchSubcourse(sub.filename); }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                      isCurrent
                        ? 'bg-[var(--color-ksa-green)]/30 border-[var(--color-ksa-green-light)] text-white shadow-sm'
                        : 'bg-slate-900 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 active:bg-slate-700'
                    }`}
                  >
                    {sub.subject}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Units + Lessons list — scrollable */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 sm:space-y-6 custom-scrollbar">
          {units.map((unit: any, uIdx: number) => {
            const isUnitLocked = lockedUnits[unit.unit_name] || lockedUnits[unit.unit_code];
            const mappedUnitName = iconMappings[unit.unit_code] || iconMappings[unit.unit_name];
            const UnitIcon = resolveUnitIcon(unit, mappedUnitName, data.subject || data.subject_name);

            return (
              <div key={uIdx} className={`space-y-1.5 ${isUnitLocked && userRole === 'student' ? 'opacity-50 pointer-events-none' : ''}`}>
                <h3 className="text-xs sm:text-sm font-bold text-[var(--color-ksa-green-light)] flex items-center gap-2 mb-2">
                  <UnitIcon className="w-4 h-4 shrink-0 text-[var(--color-ksa-gold)]" />
                  <span className="truncate">{unit.unit_name}</span>
                  {isUnitLocked && <Lock className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                </h3>
                <div className="space-y-1 pr-2 sm:pr-3 border-r-2 border-white/10">
                  {unit.lessons?.map((lesson: any, lIdx: number) => {
                    const isSelected = selectedUnitIdx === uIdx && selectedLessonIdx === lIdx;
                    const isLessonLocked = lockedLessons[lesson.lesson_name] || lockedLessons[lesson.lesson_code];
                    const mappedLessonName = iconMappings[lesson.lesson_code];
                    const LessonIcon = resolveLessonIcon(lesson, mappedLessonName, lIdx);

                    return (
                      <button
                        key={lIdx}
                        disabled={isLessonLocked && userRole === 'student'}
                        onClick={() => {
                          onSelectLesson(uIdx, lIdx);
                          if (window.innerWidth < 1024) onClose();
                        }}
                        className={`w-full text-right min-h-[44px] p-2.5 rounded-xl transition-all duration-300 flex items-center gap-2.5 ${
                          isLessonLocked && userRole === 'student'
                            ? 'opacity-40 cursor-not-allowed border border-dashed border-red-500/30'
                            : isSelected
                            ? 'bg-gradient-to-r from-[var(--color-ksa-green)]/25 to-transparent border border-[var(--color-ksa-green)]/40 text-white shadow-[0_0_15px_rgba(0,143,69,0.2)] font-bold'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 active:bg-white/10'
                        }`}
                      >
                        {isLessonLocked ? (
                          <Lock className="w-4 h-4 text-red-400 shrink-0" />
                        ) : (
                          <LessonIcon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--color-ksa-gold)]' : 'text-slate-400'}`} />
                        )}
                        <span className="text-xs sm:text-sm leading-snug line-clamp-1">{lesson.lesson_name}</span>
                      </button>
                    );
                  })}
                  {(!unit.lessons || unit.lessons.length === 0) && (
                    <p className="text-xs text-slate-500 pr-2">لا توجد دروس في هذه الوحدة</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </>
  );
}
