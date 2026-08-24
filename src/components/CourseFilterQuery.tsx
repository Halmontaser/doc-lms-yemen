import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Filter, X, GraduationCap, BookOpen, ChevronDown, Check,
  Layers, RotateCcw
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatGrade, subjectCategories } from '../lib/subjectIcons';

// ─── Types ────────────────────────────────────────────────────────

export interface FilterQueryState {
  grade: string;       // 'all' or '1'-'12'
  stage: string;       // 'all' | 'primary' | 'middle' | 'high'
  subject: string;     // subject id from subjectCategories, or 'all'
  term: string;        // '1' | '2' | 'all'
}

export interface CourseFilterQueryProps {
  /** Called whenever the filter state changes */
  onFilterChange: (filters: FilterQueryState) => void;
  /** Current filter state (controlled mode) */
  filters?: FilterQueryState;
  /** Show as compact pills instead of full bar */
  compact?: boolean;
  /** Show only subject + grade (omit term/stage) */
  minimal?: boolean;
  /** Optional: counts per filter option for badges */
  counts?: {
    grades: Map<number, number>;
    subjects: Map<string, number>;
  };
  /** Total matching count */
  filteredCount?: number;
  totalCount?: number;
  /** Clear all filters callback */
  onReset?: () => void;
}

const DEFAULT_FILTERS: FilterQueryState = {
  grade: 'all',
  stage: 'all',
  subject: 'all',
  term: 'all'
};

// ─── Component ────────────────────────────────────────────────────

export function CourseFilterQuery({
  onFilterChange,
  filters: controlledFilters,
  compact = false,
  minimal = false,
  counts,
  filteredCount,
  totalCount,
  onReset
}: CourseFilterQueryProps) {
  const [internalFilters, setInternalFilters] = useState<FilterQueryState>(DEFAULT_FILTERS);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const filters = controlledFilters || internalFilters;

  const setFilters = useCallback((update: Partial<FilterQueryState>) => {
    const next = { ...filters, ...update };
    if (controlledFilters) {
      onFilterChange(next);
    } else {
      setInternalFilters(next);
      onFilterChange(next);
    }
  }, [filters, controlledFilters, onFilterChange]);

  const handleReset = useCallback(() => {
    const reset = { ...DEFAULT_FILTERS };
    if (controlledFilters) {
      onFilterChange(reset);
    } else {
      setInternalFilters(reset);
      onFilterChange(reset);
    }
    onReset?.();
  }, [controlledFilters, onFilterChange, onReset]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!activeDropdown) return;
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-dropdown]')) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [activeDropdown]);

  const hasActiveFilters = filters.grade !== 'all' || filters.subject !== 'all' || filters.term !== 'all' || filters.stage !== 'all';
  const activeFilterCount = [filters.grade !== 'all', filters.subject !== 'all', filters.term !== 'all', filters.stage !== 'all'].filter(Boolean).length;

  // ── Compact mode: just a row of pills ───────────────────────────
  if (compact) {
    return (
      <div className="flex items-center gap-2 flex-wrap dir-rtl">
        {/* Filter toggle button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
            hasActiveFilters
              ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>تصفية</span>
          {activeFilterCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-cyan-500 text-white text-[10px] flex items-center justify-center font-black">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Active filter pills */}
        {filters.grade !== 'all' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/20 text-[11px] text-sky-300 font-medium">
            <GraduationCap className="w-3 h-3" />
            {formatGrade(parseInt(filters.grade, 10))}
            <button onClick={() => setFilters({ grade: 'all' })} className="hover:text-rose-400">
              <X className="w-3 h-3" />
            </button>
          </span>
        )}
        {filters.subject !== 'all' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 font-medium">
            <BookOpen className="w-3 h-3" />
            {subjectCategories.find(s => s.id === filters.subject)?.name || filters.subject}
            <button onClick={() => setFilters({ subject: 'all' })} className="hover:text-rose-400">
              <X className="w-3 h-3" />
            </button>
          </span>
        )}
        {filters.term !== 'all' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 font-medium">
            <Layers className="w-3 h-3" />
            {filters.term === '1' ? 'الأول' : 'الثاني'}
            <button onClick={() => setFilters({ term: 'all' })} className="hover:text-rose-400">
              <X className="w-3 h-3" />
            </button>
          </span>
        )}
        {hasActiveFilters && (
          <button onClick={handleReset} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 transition-colors">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Expanded dropdown panel */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="w-full overflow-hidden"
            >
              <FilterDropdownBody
                filters={filters}
                setFilters={setFilters}
                activeDropdown={activeDropdown}
                setActiveDropdown={setActiveDropdown}
                minimal={minimal}
                onReset={handleReset}
                filteredCount={filteredCount}
                totalCount={totalCount}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ── Full mode: inline bar with dropdown triggers ─────────────────
  return (
    <div className="dir-rtl">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 p-1 bg-slate-900/60 border border-slate-800 rounded-2xl">
          <FilterDropdownTrigger
            label="الصف"
            icon={<GraduationCap className="w-3.5 h-3.5" />}
            value={filters.grade === 'all' ? 'الكل' : formatGrade(parseInt(filters.grade, 10))}
            isActive={filters.grade !== 'all'}
            dropdownId="grade"
            activeDropdown={activeDropdown}
            setActiveDropdown={setActiveDropdown}
          />
          <FilterDropdownTrigger
            label="المادة"
            icon={<BookOpen className="w-3.5 h-3.5" />}
            value={filters.subject === 'all' ? 'الكل' : (subjectCategories.find(s => s.id === filters.subject)?.name || '—')}
            isActive={filters.subject !== 'all'}
            dropdownId="subject"
            activeDropdown={activeDropdown}
            setActiveDropdown={setActiveDropdown}
          />
          {!minimal && (
            <button
              onClick={() => {
                // Toggle: all → 1 → 2 → all
                const next = filters.term === 'all' ? '1' : filters.term === '1' ? '2' : 'all';
                setFilters({ term: next });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                filters.term !== 'all'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
              title="الفصل الدراسي"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px] text-slate-500">الفصل:</span>
              <span>
                {filters.term === 'all' ? 'الكل' : filters.term === '1' ? 'الأول' : 'الثاني'}
              </span>
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <button
            onClick={handleReset}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] text-slate-400 hover:text-rose-400 transition-colors flex items-center gap-1 border border-transparent hover:border-rose-500/20"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة</span>
          </button>
        )}
      </div>

      {/* Dropdown panels */}
      <AnimatePresence>
        {activeDropdown && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-1.5"
            data-dropdown
          >
            <FilterDropdownBody
              filters={filters}
              setFilters={setFilters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              minimal={minimal}
              onReset={handleReset}
              filteredCount={filteredCount}
              totalCount={totalCount}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────

function FilterDropdownTrigger({
  label, icon, value, isActive, dropdownId, activeDropdown, setActiveDropdown
}: {
  label: string; icon: React.ReactNode; value: string; isActive: boolean;
  dropdownId: string; activeDropdown: string | null;
  setActiveDropdown: (id: string | null) => void;
}) {
  const isOpen = activeDropdown === dropdownId;
  return (
    <button
      onClick={() => setActiveDropdown(isOpen ? null : dropdownId)}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
        isActive
          ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
          : isOpen
          ? 'bg-slate-800 border-slate-700 text-white'
          : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
      }`}
      data-dropdown
    >
      {icon}
      <span className="hidden sm:inline text-[11px] text-slate-500">{label}:</span>
      <span className="max-w-[80px] truncate">{value}</span>
      <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
    </button>
  );
}

function FilterDropdownBody({
  filters, setFilters, activeDropdown, setActiveDropdown, minimal, onReset,
  filteredCount, totalCount
}: {
  filters: FilterQueryState;
  setFilters: (update: Partial<FilterQueryState>) => void;
  activeDropdown: string | null;
  setActiveDropdown: (id: string | null) => void;
  minimal: boolean;
  onReset: () => void;
  filteredCount?: number;
  totalCount?: number;
}) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 shadow-xl space-y-3">
      {/* Grade dropdown */}
      {activeDropdown === 'grade' && (
        <div>
          <h4 className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
            اختر الصف
          </h4>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label="الكل"
              selected={filters.grade === 'all'}
              onClick={() => { setFilters({ grade: 'all' }); setActiveDropdown(null); }}
            />
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(g => (
              <FilterChip
                key={g}
                label={formatGrade(g)}
                selected={filters.grade === g.toString()}
                onClick={() => { setFilters({ grade: g.toString() }); setActiveDropdown(null); }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Subject dropdown */}
      {activeDropdown === 'subject' && (
        <div>
          <h4 className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            اختر المادة
          </h4>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label="الكل"
              selected={filters.subject === 'all'}
              onClick={() => { setFilters({ subject: 'all' }); setActiveDropdown(null); }}
            />
            {subjectCategories.filter(cat => cat.id !== 'islamic').map(cat => (
              <FilterChip
                key={cat.id}
                label={cat.name}
                selected={filters.subject === cat.id}
                onClick={() => { setFilters({ subject: cat.id }); setActiveDropdown(null); }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-800">
        <button
          onClick={() => { onReset(); setActiveDropdown(null); }}
          className="text-[11px] text-slate-500 hover:text-rose-400 transition-colors"
        >
          إعادة ضبط الكل
        </button>
        <button
          onClick={() => setActiveDropdown(null)}
          className="px-3 py-1.5 rounded-xl bg-cyan-600 text-white text-[11px] font-bold"
        >
          تم
        </button>
      </div>
    </div>
  );
}

function FilterChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`min-h-[32px] px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border flex items-center gap-1.5 ${
        selected
          ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 shadow-sm'
          : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
      }`}
    >
      {selected && <Check className="w-3 h-3" />}
      {label}
    </button>
  );
}

// ─── Hook: fetch filtered course counts ────────────────────────────

export function useCourseFilterCounts(filters: FilterQueryState) {
  const [counts, setCounts] = useState<{
    grades: Map<number, number>;
    subjects: Map<string, number>;
    total: number;
  }>({ grades: new Map(), subjects: new Map(), total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchCounts() {
      setLoading(true);
      try {
        let query = supabase.from('courses').select('id, subject, metadata', { count: 'exact' })
          .neq('status', 'inactive');

        // Apply grade filter if set
        if (filters.grade !== 'all') {
          query = query.eq('metadata->>grade', filters.grade);
        }

        const { data: courses, count: total, error } = await query;

        if (error || cancelled) return;

        const gradeMap = new Map<number, number>();
        const subjectMap = new Map<string, number>();

        for (const c of (courses || []) as any[]) {
          // Grade
          const g = parseInt(c.metadata?.grade, 10);
          if (g && g >= 1 && g <= 12) {
            gradeMap.set(g, (gradeMap.get(g) || 0) + 1);
          }

          // Subject (keyword match from subjectCategories)
          const rawSubject = (c.subject || '').toLowerCase();
          for (const cat of subjectCategories) {
            if (cat.id === 'all') continue;
            const keywords = (cat as any).keywords || [cat.name];
            if (keywords.some((kw: string) => rawSubject.includes(kw.toLowerCase()))) {
              subjectMap.set(cat.id, (subjectMap.get(cat.id) || 0) + 1);
              break;
            }
          }
        }

        if (!cancelled) {
          setCounts({ grades: gradeMap, subjects: subjectMap, total: total || 0 });
        }
      } catch (err) {
        console.warn('Failed to fetch filter counts:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchCounts();
    return () => { cancelled = true; };
  }, [filters.grade]);

  return { counts, loading };
}
