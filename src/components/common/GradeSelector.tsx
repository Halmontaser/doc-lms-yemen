import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  GraduationCap,
  ChevronDown,
  X,
  Layers
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { GradeGrid } from './GradeGrid';
import {
  getCountryGradeSystem,
  getGradeItem,
  CountryCode,
  SecondaryTrackId,
  COUNTRY_GRADE_SYSTEMS
} from '../../utils/gradeTaxonomy';
import { useDynamicGrades } from '../../hooks/useDynamicGrades';

export interface GradeSelectorProps {
  /**
   * The currently selected grade value as a NUMBER (e.g. 1 to 12).
   * Or array of numbers if multiple=true (e.g. [10, 11, 12]).
   */
  value?: number | number[] | string | string[] | null;
  /**
   * Callback invoked when a grade is selected.
   * Returns a single number when multiple=false, or number[] when multiple=true.
   */
  onChange?: (grade: any) => void;
  /** Allow selecting multiple grades simultaneously (e.g. for teachers or filters) */
  multiple?: boolean;
  /** Country code (defaults to 'YE' for Yemen) */
  country?: CountryCode;
  /** Allow user to interactively switch country from header */
  allowCountrySwitch?: boolean;
  /** Label for the form field (e.g. "الصف الدراسي") */
  label?: string;
  /** Placeholder text when no grade is selected */
  placeholder?: string;
  /** Whether the field is required */
  required?: boolean;
  /** Error message to display below the field */
  error?: string;
  /** Helper/hint text */
  hint?: string;
  /** Disable the entire selector */
  disabled?: boolean;
  /**
   * Display mode:
   * - 'field': Standard form input that opens a bottom-sheet on mobile & popover on PC (default).
   * - 'inline': Directly renders the grid in place without trigger button.
   * - 'modal': Opens a centered dialog on all screen sizes.
   */
  mode?: 'field' | 'inline' | 'modal';
  /** Allow clearing the selection */
  allowClear?: boolean;
  /** Callback when selection is cleared */
  onClear?: () => void;
  /** Restrict to a specific stage ID ('basic' | 'secondary') */
  filterStage?: string;
  /** Disabled grades */
  disabledGrades?: number[];
  /** Whitelisted grades */
  availableGrades?: number[];
  /** Automatically calculate live course counts from courses cache */
  autoFetchCounts?: boolean;
  /** Manual course/student counts per grade (overrides autoFetchCounts if provided) */
  counts?: Record<number, number>;
  /** Count unit label (e.g. "مقرر") */
  countUnit?: string;
  /** Dim grades with 0 courses */
  dimEmptyGrades?: boolean;
  /** Enable secondary tracks selection (علمي / أدبي) for Grades 11 & 12 */
  enableTracks?: boolean;
  /** Currently selected track */
  selectedTrack?: SecondaryTrackId;
  /** Callback when track changes */
  onTrackChange?: (track: SecondaryTrackId) => void;
  /** Show "All Grades" option (for filter bars) */
  showAllOption?: boolean;
  /** Whether "All Grades" is selected */
  isAllSelected?: boolean;
  /** Callback when "All Grades" is selected */
  onSelectAll?: () => void;
  /** Total count for "All Grades" */
  allCount?: number;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Visual theme */
  theme?: 'dark' | 'light' | 'auto';
  /** Additional container classes */
  className?: string;
  /** Custom trigger button classes */
  triggerClassName?: string;
  /** Sort order for grades: 'desc' (higher to smaller, default) or 'asc' */
  sortOrder?: 'desc' | 'asc';
  /** Show or hide tabs between stages */
  showTabs?: boolean;
}

export const GradeSelector: React.FC<GradeSelectorProps> = ({
  value,
  onChange,
  multiple = false,
  country: propCountry = 'YE',
  allowCountrySwitch = false,
  label,
  placeholder = 'اختر الصف الدراسي...',
  required = false,
  error,
  hint,
  disabled = false,
  mode = 'field',
  allowClear = false,
  onClear,
  filterStage,
  disabledGrades,
  availableGrades,
  autoFetchCounts = false,
  counts: manualCounts,
  countUnit = 'مقرر',
  dimEmptyGrades = false,
  enableTracks = true,
  selectedTrack,
  onTrackChange,
  showAllOption = false,
  isAllSelected = false,
  onSelectAll,
  allCount,
  size = 'md',
  theme = 'auto',
  className,
  triggerClassName,
  sortOrder = 'desc',
  showTabs = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCountry, setActiveCountry] = useState<CountryCode>(propCountry);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  const [popoverPos, setPopoverPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
    width: number;
    placement: 'bottom' | 'top';
  }>({
    right: 16,
    width: 420,
    placement: 'bottom'
  });

  // Calculate boundary-aware viewport position for desktop popover
  const updatePopoverPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const neededHeight = 360;
    const shouldFlip = spaceBelow < neededHeight && spaceAbove > spaceBelow;

    const width = Math.min(440, Math.max(340, rect.width));

    let right = window.innerWidth - rect.right;
    if (right + width > window.innerWidth - 12) {
      right = Math.max(12, window.innerWidth - width - 12);
    }
    if (right < 12) right = 12;

    if (shouldFlip) {
      setPopoverPos({
        bottom: Math.max(8, window.innerHeight - rect.top + 6),
        right,
        width,
        placement: 'top'
      });
    } else {
      setPopoverPos({
        top: Math.max(8, rect.bottom + 6),
        right,
        width,
        placement: 'bottom'
      });
    }
  }, []);

  // Sync propCountry
  useEffect(() => {
    if (propCountry && propCountry !== activeCountry) {
      setActiveCountry(propCountry);
    }
  }, [propCountry]);

  // Hook for dynamic counts and stages
  const dynamic = useDynamicGrades({
    country: activeCountry,
    autoFetchCounts,
    filterStage
  });

  const resolvedCounts = manualCounts || (autoFetchCounts ? dynamic.counts : undefined);
  const resolvedAllCount =
    typeof allCount === 'number'
      ? allCount
      : autoFetchCounts
      ? dynamic.totalCoursesCount
      : undefined;

  // Normalize numeric value(s)
  const normalizedValues = useMemo<number[]>(() => {
    if (value === null || value === undefined || value === '') return [];
    if (Array.isArray(value)) {
      return value
        .map(v => (typeof v === 'number' ? v : parseInt(String(v).replace(/\D/g, ''), 10)))
        .filter(v => !isNaN(v));
    }
    const num = typeof value === 'number' ? value : parseInt(String(value).replace(/\D/g, ''), 10);
    return isNaN(num) ? [] : [num];
  }, [value]);

  const singleNumericValue = normalizedValues.length > 0 ? normalizedValues[0] : null;

  const selectedItems = useMemo(() => {
    return normalizedValues
      .map(num => getGradeItem(num, activeCountry))
      .filter((item): item is NonNullable<typeof item> => item !== undefined);
  }, [normalizedValues, activeCountry]);

  const isDark =
    theme === 'dark' ||
    (theme === 'auto' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  // Update position on open, scroll, or resize
  useEffect(() => {
    if (!isOpen || mode === 'inline') return;

    updatePopoverPosition();

    const handleScrollOrResize = () => {
      updatePopoverPosition();
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, mode, updatePopoverPosition]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isOpen || mode === 'inline') return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (triggerRef.current && triggerRef.current.contains(target)) return;
      if (popoverRef.current && popoverRef.current.contains(target)) return;
      if (mobileSheetRef.current && mobileSheetRef.current.contains(target)) return;
      if (containerRef.current && containerRef.current.contains(target)) return;
      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, mode]);

  // Handle grade selection
  const handleSelectGrade = useCallback(
    (newVal: number | number[]) => {
      onChange?.(newVal);
      if (!multiple) {
        setIsOpen(false);
      }
    },
    [onChange, multiple]
  );

  const handleSelectAll = useCallback(() => {
    onSelectAll?.();
    setIsOpen(false);
  }, [onSelectAll]);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onClear?.();
      if (multiple) {
        onChange?.([]);
      }
      setIsOpen(false);
    },
    [onClear, onChange, multiple]
  );

  // 1. If mode is INLINE, directly render the grid buttons with clean label
  if (mode === 'inline') {
    return (
      <div dir="rtl" className={cn('w-full space-y-2 text-right', className)}>
        {label && (
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {label}
            {required && <span className="text-rose-500 mr-1">*</span>}
          </label>
        )}
        <GradeGrid
          value={multiple ? normalizedValues : singleNumericValue}
          onChange={handleSelectGrade}
          multiple={multiple}
          country={activeCountry}
          filterStage={filterStage}
          disabledGrades={disabledGrades}
          availableGrades={availableGrades}
          counts={resolvedCounts}
          countUnit={countUnit}
          dimEmptyGrades={dimEmptyGrades}
          enableTracks={enableTracks}
          selectedTrack={selectedTrack}
          onTrackChange={onTrackChange}
          size={size}
          theme={theme}
          showAllOption={showAllOption}
          isAllSelected={isAllSelected}
          onSelectAll={onSelectAll}
          allCount={resolvedAllCount}
          sortOrder={sortOrder}
          showTabs={showTabs}
        />
        {hint && !error && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
        {error && <p className="text-xs font-semibold text-rose-500 mt-1">{error}</p>}
      </div>
    );
  }

  // 2. Field Trigger Mode (Adaptive Popover on PC & Bottom Sheet Modal on Mobile)
  return (
    <div
      dir="rtl"
      ref={containerRef}
      className={cn('relative w-full text-right font-sans', className)}
    >
      {/* Clean Label without country noise */}
      {label && (
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
          <GraduationCap className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
          <span>{label}</span>
          {required && <span className="text-rose-500 mr-0.5">*</span>}
        </label>
      )}

      {/* Trigger Button Field */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={cn(
          'w-full min-h-[46px] px-3.5 py-2 rounded-xl border text-right transition-all flex items-center justify-between gap-2.5 outline-none cursor-pointer',
          isDark
            ? 'bg-slate-900/90 border-slate-700/80 text-white shadow-2xs hover:border-slate-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20'
            : 'bg-white border-slate-300 text-slate-900 shadow-2xs hover:border-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20',
          disabled && 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-950',
          error && 'border-rose-500 focus:ring-rose-500/20',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {/* Leading Icon / Badge */}
          {multiple && selectedItems.length > 0 ? (
            <span className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/40 flex items-center justify-center font-mono font-black text-xs shrink-0">
              {selectedItems.length}
            </span>
          ) : selectedItems.length === 1 ? (
            <span
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center font-mono font-black text-xs shrink-0 shadow-xs border',
                selectedItems[0].stageId === 'secondary'
                  ? 'bg-amber-500/20 text-amber-500 dark:text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/40'
              )}
            >
              {selectedItems[0].grade}
            </span>
          ) : isAllSelected ? (
            <span className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-500/40 flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </span>
          ) : (
            <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-3.5 h-3.5" />
            </span>
          )}

          {/* Selected Text Details - Clean and Concise */}
          <div className="flex flex-col min-w-0">
            {multiple && selectedItems.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {selectedItems.length} صفوف مختارة:
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                  {selectedItems.map(i => i.shortLabel).join('، ')}
                </span>
              </div>
            ) : selectedItems.length === 1 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-bold truncate text-slate-900 dark:text-white">
                  {selectedItems[0].label}
                </span>
                {selectedTrack && selectedTrack !== 'all' && (selectedItems[0].grade === 11 || selectedItems[0].grade === 12) && (
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-300 mr-1">
                    ({selectedTrack === 'scientific' ? 'علمي' : 'أدبي'})
                  </span>
                )}
              </div>
            ) : isAllSelected ? (
              <span className="text-sm font-bold text-cyan-600 dark:text-cyan-400">جميع الصفوف الدراسية</span>
            ) : (
              <span className="text-sm text-slate-400 dark:text-slate-500 font-medium">
                {placeholder}
              </span>
            )}
          </div>
        </div>

        {/* Trailing Controls: Clear & Chevron */}
        <div className="flex items-center gap-1.5 shrink-0">
          {allowClear && (selectedItems.length > 0 || isAllSelected) && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
              title="إلغاء التحديد"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn(
              'w-4 h-4 text-slate-400 transition-transform duration-200',
              isOpen && 'rotate-180 text-cyan-500'
            )}
          />
        </div>
      </button>

      {/* Helper text or error */}
      {hint && !error && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{hint}</p>
      )}
      {error && <p className="text-xs font-semibold text-rose-500 mt-1">{error}</p>}

      {/* ======================================================== */}
      {/* Portal Overlay: Immune to parent modal clipping          */}
      {/* ======================================================== */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        mode === 'modal' ? (
          /* ======================================================== */
          /* Centered Modal Dialog Mode                               */
          /* ======================================================== */
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs font-sans" dir="rtl">
            <div className="fixed inset-0" onClick={() => setIsOpen(false)} />
            <div
              ref={popoverRef}
              className={cn(
                'relative z-10 w-full max-w-lg rounded-3xl p-5 shadow-2xl border flex flex-col max-h-[85vh] overflow-hidden',
                isDark ? 'bg-slate-950 text-white border-slate-800' : 'bg-white text-slate-900 border-slate-200'
              )}
            >
              {/* Clean Modal Header */}
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-500 dark:text-cyan-400">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">اختر الصف الدراسي</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Grade Grid */}
              <div className="overflow-y-auto flex-1 pr-0.5 custom-scrollbar">
                <GradeGrid
                  value={multiple ? normalizedValues : singleNumericValue}
                  onChange={handleSelectGrade}
                  multiple={multiple}
                  country={activeCountry}
                  filterStage={filterStage}
                  disabledGrades={disabledGrades}
                  availableGrades={availableGrades}
                  counts={resolvedCounts}
                  countUnit={countUnit}
                  dimEmptyGrades={dimEmptyGrades}
                  enableTracks={enableTracks}
                  selectedTrack={selectedTrack}
                  onTrackChange={onTrackChange}
                  size={size}
                  theme={theme}
                  showAllOption={showAllOption}
                  isAllSelected={isAllSelected}
                  onSelectAll={handleSelectAll}
                  allCount={resolvedAllCount}
                  sortOrder={sortOrder}
                  showTabs={showTabs}
                />
              </div>

              {/* Multi-select Modal Footer (Clean without footnotes) */}
              {multiple && (
                <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {selectedItems.length} صفوف محددة
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-black shadow-md shadow-cyan-600/20 active:scale-98 cursor-pointer"
                  >
                    تأكيد الاختيار ({selectedItems.length})
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* Field Mode: Mobile Bottom Sheet + Desktop Viewport Float */
          /* ======================================================== */
          <>
            {/* Mobile View (<768px): Backdrop + Bottom Sheet */}
            <div className="md:hidden fixed inset-0 z-[9999] flex flex-col justify-end font-sans" dir="rtl">
              <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setIsOpen(false)} />
              <div
                ref={mobileSheetRef}
                className={cn(
                  'relative z-10 w-full max-h-[85vh] rounded-t-3xl shadow-2xl p-4 pb-6 safe-area-bottom flex flex-col border-t overflow-hidden',
                  isDark ? 'bg-slate-950 text-white border-slate-800' : 'bg-white text-slate-900 border-slate-200'
                )}
              >
                {/* Mobile Bottom-sheet Clean Header */}
                <div className="flex flex-col items-center pb-2 shrink-0">
                  <div className="w-10 h-1 rounded-full bg-slate-400 dark:bg-slate-600 mb-2" />
                  <div className="w-full flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-cyan-500" />
                      <span className="text-sm font-black text-slate-900 dark:text-white">اختر الصف الدراسي</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Mobile Grid */}
                <div className="overflow-y-auto flex-1 pr-0.5 custom-scrollbar">
                  <GradeGrid
                    value={multiple ? normalizedValues : singleNumericValue}
                    onChange={handleSelectGrade}
                    multiple={multiple}
                    country={activeCountry}
                    filterStage={filterStage}
                    disabledGrades={disabledGrades}
                    availableGrades={availableGrades}
                    counts={resolvedCounts}
                    countUnit={countUnit}
                    dimEmptyGrades={dimEmptyGrades}
                    enableTracks={enableTracks}
                    selectedTrack={selectedTrack}
                    onTrackChange={onTrackChange}
                    size={size}
                    theme={theme}
                    showAllOption={showAllOption}
                    isAllSelected={isAllSelected}
                    onSelectAll={handleSelectAll}
                    allCount={resolvedAllCount}
                    sortOrder={sortOrder}
                    showTabs={showTabs}
                  />
                </div>

                {/* Mobile Footer for multi-select */}
                {multiple && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    <span className="font-mono">{selectedItems.length} صفوف محددة</span>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="px-3.5 py-1.5 bg-cyan-600 text-white rounded-xl text-xs font-bold"
                    >
                      تأكيد ({selectedItems.length})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Desktop View (>=768px): Fixed Floating Popover via Portal */}
            <div className="hidden md:block">
              <div className="fixed inset-0 z-[9998] bg-transparent" onClick={() => setIsOpen(false)} />
              <div
                ref={popoverRef}
                style={{
                  position: 'fixed',
                  top: popoverPos.top !== undefined ? `${popoverPos.top}px` : undefined,
                  bottom: popoverPos.bottom !== undefined ? `${popoverPos.bottom}px` : undefined,
                  right: `${popoverPos.right}px`,
                  width: `${popoverPos.width}px`,
                  maxHeight: '460px',
                  zIndex: 9999
                }}
                dir="rtl"
                className={cn(
                  'flex flex-col font-sans rounded-2xl p-3 border shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 overflow-hidden',
                  isDark
                    ? 'bg-slate-950/98 text-white border-slate-800 shadow-black/80'
                    : 'bg-white/98 text-slate-900 border-slate-200 shadow-xl shadow-slate-300/50'
                )}
              >
                {/* Desktop Popover Header - Clean and Focused */}
                <div className="flex items-center justify-between mb-2 px-1 border-b border-slate-200 dark:border-white/5 pb-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-cyan-500" />
                    <span className="text-xs font-black text-slate-800 dark:text-white">
                      {multiple ? 'اختيار الصفوف الدراسية' : 'اختر الصف الدراسي'}
                    </span>
                  </div>

                  {allowCountrySwitch ? (
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                      {Object.entries(COUNTRY_GRADE_SYSTEMS).filter(([k]) => k.length === 2).map(([code, s]) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setActiveCountry(code as CountryCode)}
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[10px] font-bold transition-all',
                            activeCountry === code
                              ? 'bg-cyan-500/30 text-cyan-700 dark:text-cyan-200 border border-cyan-400/40'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          )}
                        >
                          {s.countryFlag} {code}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Desktop Scrollable Grid */}
                <div className="overflow-y-auto max-h-[380px] pr-0.5 custom-scrollbar flex-1">
                  <GradeGrid
                    value={multiple ? normalizedValues : singleNumericValue}
                    onChange={handleSelectGrade}
                    multiple={multiple}
                    country={activeCountry}
                    filterStage={filterStage}
                    disabledGrades={disabledGrades}
                    availableGrades={availableGrades}
                    counts={resolvedCounts}
                    countUnit={countUnit}
                    dimEmptyGrades={dimEmptyGrades}
                    enableTracks={enableTracks}
                    selectedTrack={selectedTrack}
                    onTrackChange={onTrackChange}
                    size={size}
                    theme={theme}
                    showAllOption={showAllOption}
                    isAllSelected={isAllSelected}
                    onSelectAll={handleSelectAll}
                    allCount={resolvedAllCount}
                    sortOrder={sortOrder}
                    showTabs={showTabs}
                  />
                </div>

                {/* Multi-select Desktop Footer */}
                {multiple && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {selectedItems.length} صفوف محددة
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="px-3.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-black shadow-md shadow-cyan-600/20 active:scale-98"
                    >
                      تم الاختيار ({selectedItems.length})
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        ),
        document.body
      )}
    </div>
  );
};
