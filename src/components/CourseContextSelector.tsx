import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import type { FilterQueryState } from './CourseFilterQuery';
import {
  BookOpen, ChevronDown, ChevronRight, Check, Layers, Search, X,
  Brain, GraduationCap, Loader2, Filter, Bookmark, ArrowLeft,
  ArrowRight, Sparkles
} from 'lucide-react';
import { subjectCategories, formatGrade } from '../lib/subjectIcons';
import { useAppContext } from '../context/AppContext';

// ─── Types ────────────────────────────────────────────────────────

export interface SelectedUnitContext {
  course_id: string;
  course_slug: string;
  subject_name: string;
  subject_code: string;
  unit_name: string;
  unit_code: string;
  unit_id: string;
  lessons: Array<{
    lesson_name: string;
    lesson_code: string;
    lesson_id: string;
  }>;
}

export interface CourseContextSelectorProps {
  /** Currently selected contexts (controlled) */
  selected: SelectedUnitContext[];
  /** Called when selection changes */
  onSelectionChange: (selected: SelectedUnitContext[]) => void;
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Close the dialog */
  onClose: () => void;
  /** Max units that can be selected (default 5) */
  maxSelection?: number;
}

// ─── Step enum ────────────────────────────────────────────────────

type Step = 'grade' | 'subject' | 'unit';

// ─── Raw data shapes ──────────────────────────────────────────────

interface CourseRow {
  id: string;
  slug: string;
  title: string;
  subject: string;
  metadata: Record<string, any>;
}

interface ModuleRow {
  id: string;
  course_id: string;
  title: string;
  slug: string;
  order_index: number;
  lessons: LessonRow[];
}

interface LessonRow {
  id: string;
  module_id: string;
  title: string;
  slug: string;
  order_index: number;
}

// ─── Constants ────────────────────────────────────────────────────

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Islamic keywords to exclude
const ISLAMIC_KEYWORDS = ['إسلامي', 'اسلامي', 'islam', 'إيمان', 'سيرة', 'فقه', 'حديث', 'قرآن', 'توحيد', 'تفسير'];

function isIslamicCourse(subject: string): boolean {
  const raw = subject.toLowerCase();
  return ISLAMIC_KEYWORDS.some(kw => raw.includes(kw.toLowerCase()));
}

// ─── Component ────────────────────────────────────────────────────

export function CourseContextSelector({
  selected,
  onSelectionChange,
  isOpen,
  onClose,
  maxSelection = 5
}: CourseContextSelectorProps) {
  const { selectedGrade: appGrade } = useAppContext();

  // Step state
  const [step, setStep] = useState<Step>('grade');
  const [selectedGrade, setSelectedGrade] = useState<string>(appGrade || '10');
  const [selectedSubjects, setSelectedSubjects] = useState<Set<string>>(new Set());
  const [selectedUnitIds, setSelectedUnitIds] = useState<Set<string>>(new Set(selected.map(s => s.unit_id)));

  // Data
  const [allCourses, setAllCourses] = useState<CourseRow[]>([]);
  const [allModules, setAllModules] = useState<ModuleRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Sync external selection → internal
  useEffect(() => {
    setSelectedUnitIds(new Set(selected.map(s => s.unit_id)));
  }, [selected]);

  // Reset on open with active dynamic grade
  useEffect(() => {
    if (isOpen) {
      const activeGrade = appGrade && appGrade !== 'all' ? appGrade : '10';
      setSelectedGrade(activeGrade);
      setStep('subject'); // jump directly to subject selection for student's grade
      setSelectedSubjects(new Set());
    }
  }, [isOpen, appGrade]);

  // ── Fetch all courses once ───────────────────────────────────────

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const { data: courses, error: cErr } = await supabase
          .from('courses')
          .select('id, slug, title, subject, metadata')
          .neq('status', 'inactive')
          .order('subject');

        if (cancelled || cErr) return;

        // Exclude Islamic courses
        const filtered = (courses as CourseRow[] || []).filter(c => !isIslamicCourse(c.subject || ''));

        if (!cancelled) setAllCourses(filtered);

        // Fetch modules for all
        const ids = filtered.map(c => c.id);
        if (ids.length > 0) {
          const { data: mods } = await supabase
            .from('modules')
            .select('id, course_id, title, slug, order_index, lessons(id, module_id, title, slug, order_index)')
            .in('course_id', ids)
            .order('order_index');

          if (!cancelled) setAllModules(mods as ModuleRow[] || []);
        }
      } catch (err) {
        console.error('Failed to load courses:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [isOpen]);

  // ── Derived: grades available ────────────────────────────────────

  const availableGrades = useMemo(() => {
    const set = new Set<number>();
    allCourses.forEach(c => {
      const g = parseInt(c.metadata?.grade, 10);
      if (g >= 1 && g <= 12) set.add(g);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [allCourses]);

  // ── Derived: courses filtered by grade ───────────────────────────

  const gradeFilteredCourses = useMemo(() => {
    if (selectedGrade === 'all') return allCourses;
    return allCourses.filter(c => {
      const g = parseInt(c.metadata?.grade, 10);
      return g === parseInt(selectedGrade, 10);
    });
  }, [allCourses, selectedGrade]);

  // ── Derived: available subjects for selected grade ───────────────

  const availableSubjects = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: any; count: number }>();
    
    gradeFilteredCourses.forEach(c => {
      const raw = (c.subject || '').toLowerCase();
      for (const cat of subjectCategories) {
        if (cat.id === 'all' || cat.id === 'islamic') continue;
        const keywords = (cat as any).keywords || [cat.name];
        if (keywords.some((kw: string) => raw.includes(kw.toLowerCase()))) {
          const existing = map.get(cat.id);
          if (existing) {
            existing.count++;
          } else {
            map.set(cat.id, { id: cat.id, name: cat.name, icon: cat.icon, count: 1 });
          }
          break;
        }
      }
    });

    return Array.from(map.values());
  }, [gradeFilteredCourses]);

  // ── Derived: units for selected subjects ─────────────────────────

  const availableUnits = useMemo(() => {
    if (selectedSubjects.size === 0) return [];

    const subjectFilteredCourses = gradeFilteredCourses.filter(c => {
      const raw = (c.subject || '').toLowerCase();
      return Array.from(selectedSubjects).some(subjId => {
        const cat = subjectCategories.find(sc => sc.id === subjId);
        if (!cat) return false;
        const keywords = (cat as any).keywords || [cat.name];
        return keywords.some((kw: string) => raw.includes(kw.toLowerCase()));
      });
    });

    const courseIds = new Set(subjectFilteredCourses.map(c => c.id));
    const courseMap = new Map(subjectFilteredCourses.map(c => [c.id, c]));

    type UnitEntry = {
      unit_id: string;
      unit_name: string;
      unit_code: string;
      course_id: string;
      course_slug: string;
      subject_name: string;
      subject_code: string;
      lessons: Array<{ lesson_id: string; lesson_name: string; lesson_code: string }>;
    };

    const units: UnitEntry[] = [];

    allModules
      .filter(m => courseIds.has(m.course_id))
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
      .forEach(m => {
        const course = courseMap.get(m.course_id);
        if (!course) return;

        units.push({
          unit_id: m.id,
          unit_name: m.title,
          unit_code: (m.slug || '').split('_').pop() || m.slug || '',
          course_id: course.id,
          course_slug: course.slug,
          subject_name: course.subject || course.title,
          subject_code: (course.metadata?.subject_code || course.slug || '').replace(/\s+/g, '_'),
          lessons: (m.lessons || [])
            .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
            .map(l => ({
              lesson_id: l.id,
              lesson_name: l.title,
              lesson_code: (l.slug || '').split('_').pop() || l.slug || ''
            }))
        });
      });

    return units;
  }, [gradeFilteredCourses, allModules, selectedSubjects]);

  // ── Handlers ─────────────────────────────────────────────────────

  const handleGradeSelect = (grade: string) => {
    setSelectedGrade(grade);
    setSelectedSubjects(new Set());
    setStep('subject');
  };

  const handleSubjectToggle = (subjectId: string) => {
    setSelectedSubjects(prev => {
      const next = new Set(prev);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  };

  const handleGoToUnits = () => {
    if (selectedSubjects.size > 0) setStep('unit');
  };

  const handleUnitToggle = (unit: typeof availableUnits[0]) => {
    setSelectedUnitIds(prev => {
      const next = new Set(prev);
      if (next.has(unit.unit_id)) {
        next.delete(unit.unit_id);
      } else {
        if (prev.size >= maxSelection) return prev;
        next.add(unit.unit_id);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    // Build SelectedUnitContext array from selected IDs
    const result: SelectedUnitContext[] = [];
    for (const uid of selectedUnitIds) {
      const unit = availableUnits.find(u => u.unit_id === uid);
      if (unit) {
        result.push({
          course_id: unit.course_id,
          course_slug: unit.course_slug,
          subject_name: unit.subject_name,
          subject_code: unit.subject_code,
          unit_name: unit.unit_name,
          unit_code: unit.unit_code,
          unit_id: unit.unit_id,
          lessons: unit.lessons
        });
      }
    }
    onSelectionChange(result);
    onClose();
  };

  const handleBack = () => {
    if (step === 'subject') {
      setStep('grade');
      setSelectedSubjects(new Set());
    } else if (step === 'unit') {
      setStep('subject');
    }
  };

  const selectedCount = selectedUnitIds.size;

  // ── If not open, render nothing ──────────────────────────────────
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/85 backdrop-blur-md"
        />

        {/* Dialog */}
        <motion.div
          initial={{ opacity: 0, y: 100, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.97 }}
          transition={{ type: 'spring', damping: 25, stiffness: 250 }}
          className="relative bg-slate-900 border border-white/10 rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl flex flex-col dir-rtl mx-0 sm:mx-4"
          dir="rtl"
        >
          {/* Drag handle (mobile) */}
          <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-2.5 sm:hidden shrink-0" />

          {/* ── Header ─────────────────────────────────────────────── */}
          <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex items-center justify-between bg-slate-950/80 shrink-0">
            <div className="flex items-center gap-3">
              {step !== 'grade' && (
                <button
                  onClick={handleBack}
                  className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <div>
                <h3 className="text-sm font-bold text-white">
                  {step === 'grade' && 'اختر الصف الدراسي'}
                  {step === 'subject' && 'اختر المواد'}
                  {step === 'unit' && 'اختر الوحدات'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {step === 'grade' && 'الخطوة 1 من 3'}
                  {step === 'subject' && `الخطوة 2 من 3 · ${formatGrade(parseInt(selectedGrade, 10))}`}
                  {step === 'unit' && `الخطوة 3 من 3 · ${selectedCount}/${maxSelection} وحدة`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ── Step indicators ────────────────────────────────────── */}
          <div className="flex items-center gap-1 px-4 py-2 bg-slate-950/60 shrink-0">
            {(['grade', 'subject', 'unit'] as Step[]).map((s, i) => {
              const isActive = step === s;
              const isDone = (step === 'subject' && s === 'grade') || (step === 'unit' && (s === 'grade' || s === 'subject'));
              return (
                <div key={s} className="flex items-center gap-1">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
                    isActive
                      ? 'bg-cyan-500 text-white shadow-md shadow-cyan-500/30'
                      : isDone
                      ? 'bg-cyan-500/30 text-cyan-300'
                      : 'bg-slate-800 text-slate-500'
                  }`}>
                    {isDone ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  {i < 2 && <div className={`w-6 h-0.5 rounded-full ${isDone ? 'bg-cyan-500/50' : 'bg-slate-800'}`} />}
                </div>
              );
            })}
          </div>

          {/* ── Body ────────────────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
                <p className="text-sm text-slate-400">جاري تحميل المناهج...</p>
              </div>
            )}

            {/* ── STEP 1: Grade ─────────────────────────────────────── */}
            {!loading && step === 'grade' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {GRADES.map(g => {
                    const available = availableGrades.includes(g);
                    return (
                      <button
                        key={g}
                        disabled={!available}
                        onClick={() => available && handleGradeSelect(g.toString())}
                        className={`min-h-[56px] p-3 rounded-2xl text-sm font-bold transition-all border flex flex-col items-center justify-center gap-0.5 ${
                          available
                            ? 'bg-slate-800/60 border-slate-700/60 text-slate-200 hover:bg-slate-700 hover:border-cyan-500/30 active:bg-cyan-500/10 active:text-cyan-300'
                            : 'bg-slate-900/20 border-white/5 text-slate-600 cursor-not-allowed opacity-30'
                        }`}
                      >
                        <GraduationCap className={`w-5 h-5 ${available ? 'text-sky-400' : 'text-slate-700'}`} />
                        {formatGrade(g)}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => handleGradeSelect('all')}
                  className="w-full min-h-[48px] p-3 rounded-2xl text-sm font-bold bg-slate-800/40 border border-slate-700/50 text-slate-300 hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Layers className="w-4 h-4 text-slate-400" />
                  عرض جميع الصفوف
                </button>
              </div>
            )}

            {/* ── STEP 2: Subject ───────────────────────────────────── */}
            {!loading && step === 'subject' && (
              <div className="space-y-3">
                {availableSubjects.length === 0 ? (
                  <div className="text-center py-16 text-slate-500">
                    <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">لا توجد مواد لهذا الصف</p>
                    <button onClick={handleBack} className="mt-3 text-xs text-cyan-400 hover:text-cyan-300">
                      ← اختر صفاً آخر
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-[11px] text-slate-500 mb-2">اختر مادة أو أكثر:</p>
                    <div className="grid grid-cols-2 gap-2">
                      {availableSubjects.map(subj => {
                        const Icon = subj.icon;
                        const isSelected = selectedSubjects.has(subj.id);
                        return (
                          <button
                            key={subj.id}
                            onClick={() => handleSubjectToggle(subj.id)}
                            className={`min-h-[56px] p-3 rounded-2xl text-xs font-bold transition-all border flex items-center gap-2.5 ${
                              isSelected
                                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 shadow-sm'
                                : 'bg-slate-800/40 border-slate-700/50 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                              isSelected ? 'bg-cyan-500 border-cyan-500' : 'border-slate-600'
                            }`}>
                              {isSelected && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-cyan-400' : 'text-slate-500'}`} />
                            <span className="truncate">{subj.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={handleGoToUnits}
                      disabled={selectedSubjects.size === 0}
                      className="w-full min-h-[48px] mt-4 p-3 rounded-2xl text-sm font-bold bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      عرض الوحدات
                      {selectedSubjects.size > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20">
                          {selectedSubjects.size}
                        </span>
                      )}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* ── STEP 3: Units ─────────────────────────────────────── */}
            {!loading && step === 'unit' && (
              <div className="space-y-3">
                {availableUnits.length === 0 ? (
                  <div className="text-center py-16 text-slate-500">
                    <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">لا توجد وحدات للمواد المحددة</p>
                    <button onClick={handleBack} className="mt-3 text-xs text-cyan-400 hover:text-cyan-300">
                      ← اختر مواد أخرى
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[11px] text-slate-500">
                        {availableUnits.length} وحدة متاحة
                      </p>
                      <span className="text-[10px] text-cyan-400 font-bold">
                        {selectedCount}/{maxSelection}
                      </span>
                    </div>

                    {/* Group units by subject */}
                    {(() => {
                      const grouped = new Map<string, typeof availableUnits>();
                      availableUnits.forEach(u => {
                        const key = u.subject_name;
                        if (!grouped.has(key)) grouped.set(key, []);
                        grouped.get(key)!.push(u);
                      });

                      return Array.from(grouped.entries()).map(([subjectName, units]) => (
                        <div key={subjectName} className="space-y-1.5">
                          <h4 className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 pt-1">
                            <BookOpen className="w-3 h-3 text-amber-400" />
                            {subjectName}
                          </h4>
                          {units.map(unit => {
                            const isSelected = selectedUnitIds.has(unit.unit_id);
                            const atMax = selectedCount >= maxSelection && !isSelected;
                            return (
                              <button
                                key={unit.unit_id}
                                onClick={() => handleUnitToggle(unit)}
                                disabled={atMax}
                                className={`w-full text-right p-3 rounded-xl transition-all border flex items-start gap-3 ${
                                  isSelected
                                    ? 'bg-cyan-500/15 border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.1)]'
                                    : atMax
                                    ? 'bg-slate-900/40 border-slate-800/40 opacity-30 cursor-not-allowed'
                                    : 'bg-slate-800/30 border-slate-700/50 hover:border-cyan-500/20 hover:bg-slate-700/40'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                                  isSelected ? 'bg-cyan-500 border-cyan-500' : 'border-slate-600'
                                }`}>
                                  {isSelected && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className={`text-sm font-bold block truncate ${isSelected ? 'text-cyan-200' : 'text-slate-200'}`}>
                                    {unit.unit_name}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {unit.lessons.length} {unit.lessons.length === 1 ? 'درس' : 'دروس'}
                                    {unit.lessons.length > 0 && (
                                      <span className="text-slate-600">
                                        {' — '}{unit.lessons.slice(0, 2).map(l => l.lesson_name).join('، ')}
                                        {unit.lessons.length > 2 && '...'}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ));
                    })()}
                  </>
                )}
              </div>
            )}
          </div>

          {/* ── Footer ──────────────────────────────────────────────── */}
          {step === 'unit' && (
            <div className="shrink-0 p-3 sm:p-4 border-t border-white/10 bg-slate-950/95 flex items-center gap-2.5">
              <button
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirm}
                disabled={selectedCount === 0}
                className="flex-1 min-h-[44px] py-2 px-4 rounded-2xl text-xs font-bold bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
              >
                <Sparkles className="w-4 h-4" />
                تأكيد الاختيار
                {selectedCount > 0 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20">
                    {selectedCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
