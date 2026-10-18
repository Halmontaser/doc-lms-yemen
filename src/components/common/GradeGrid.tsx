import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Check, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  getCountryGradeSystem,
  getSecondaryTracks,
  getStageForGrade,
  GradeItem,
  CountryCode,
  SecondaryTrackId
} from '../../utils/gradeTaxonomy';

export interface GradeGridProps {
  /** The currently selected numeric grade value (1 to 12) or array of numbers if multiple=true */
  value?: number | number[] | null;
  /** Callback fired when a grade button is clicked. Passes the numeric grade value (or array if multiple). */
  onChange?: (grade: any) => void;
  /** Allow selecting multiple grades at once (e.g. for teachers or filters) */
  multiple?: boolean;
  /** Country code to determine stage taxonomy and naming (defaults to 'YE' for Yemen) */
  country?: CountryCode;
  /** Restrict display to a specific stage ID (e.g. 'basic' or 'secondary') */
  filterStage?: string;
  /** List of grades that should be disabled/unclickable */
  disabledGrades?: number[];
  /** Whitelist of grades to display (if undefined, all are displayed) */
  availableGrades?: number[];
  /** Optional counts map to display next to or below each grade (e.g. number of courses) */
  counts?: Record<number, number>;
  /** Unit label for counts (e.g. "مقرر", "طالب") */
  countUnit?: string;
  /** Dim grades with 0 courses */
  dimEmptyGrades?: boolean;
  /** Enable secondary tracks selection (علمي / أدبي) for Grades 11 & 12 */
  enableTracks?: boolean;
  /** Currently selected track */
  selectedTrack?: SecondaryTrackId;
  /** Callback when track changes */
  onTrackChange?: (track: SecondaryTrackId) => void;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Visual theme */
  theme?: 'dark' | 'light' | 'auto';
  /** Show "All Grades" button at the top (useful for search and filter screens) */
  showAllOption?: boolean;
  /** Whether "All Grades" is currently selected */
  isAllSelected?: boolean;
  /** Callback when "All Grades" is clicked */
  onSelectAll?: () => void;
  /** Total count for the "All Grades" option */
  allCount?: number;
  /** Additional custom class names */
  className?: string;
  /** Sort order for grades inside stages: 'desc' (higher to smaller) or 'asc' (default 'desc') */
  sortOrder?: 'desc' | 'asc';
  /** Enable or disable the tab bar between stages (defaults to true) */
  showTabs?: boolean;
  /** Active stage tab ID (controlled) */
  activeStageId?: string;
  /** Callback when active stage tab changes */
  onStageChange?: (stageId: string) => void;
}

export const GradeGrid: React.FC<GradeGridProps> = ({
  value,
  onChange,
  multiple = false,
  country = 'YE',
  filterStage,
  disabledGrades = [],
  availableGrades,
  counts,
  countUnit = 'مقرر',
  dimEmptyGrades = false,
  enableTracks = true,
  selectedTrack = 'all',
  onTrackChange,
  size = 'md',
  theme = 'auto',
  showAllOption = false,
  isAllSelected = false,
  onSelectAll,
  allCount,
  className,
  sortOrder = 'desc',
  showTabs = true,
  activeStageId,
  onStageChange
}) => {
  const system = useMemo(() => getCountryGradeSystem(country), [country]);

  // Selected grades normalization
  const selectedValues = useMemo<number[]>(() => {
    if (value === null || value === undefined) return [];
    if (Array.isArray(value)) {
      return value.map(v => (typeof v === 'number' ? v : parseInt(String(v), 10))).filter(v => !isNaN(v));
    }
    const single = typeof value === 'number' ? value : parseInt(String(value), 10);
    return isNaN(single) ? [] : [single];
  }, [value]);

  // Determine available stages
  const availableStages = useMemo(() => {
    let stages = system.stages;
    if (filterStage) {
      stages = stages.filter(s => s.id === filterStage);
    }
    return stages;
  }, [system, filterStage]);

  // Determine initial active stage tab
  const getInitialTab = useCallback(() => {
    if (filterStage) return filterStage;
    if (selectedValues.length > 0) {
      const matchStage = getStageForGrade(selectedValues[0], country);
      if (matchStage && availableStages.some(s => s.id === matchStage.id)) {
        return matchStage.id;
      }
    }
    // Default to secondary (higher stage first)
    const hasSecondary = availableStages.some(s => s.id === 'secondary');
    return hasSecondary ? 'secondary' : (availableStages[0]?.id || 'basic');
  }, [filterStage, selectedValues, country, availableStages]);

  const [internalActiveTab, setInternalActiveTab] = useState<string>(getInitialTab);

  // Sync tab if selected value changes externally to the other stage
  useEffect(() => {
    if (selectedValues.length > 0 && !activeStageId) {
      const currentStage = getStageForGrade(selectedValues[0], country);
      if (currentStage && availableStages.some(s => s.id === currentStage.id)) {
        setInternalActiveTab(currentStage.id);
      }
    }
  }, [selectedValues, country, activeStageId, availableStages]);

  const currentTab = activeStageId || internalActiveTab;

  const handleTabClick = (stageId: string) => {
    setInternalActiveTab(stageId);
    onStageChange?.(stageId);
  };

  const isDark =
    theme === 'dark' ||
    (theme === 'auto' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  // Size styling tokens
  const sizeConfig = {
    sm: {
      buttonPadding: 'px-2 py-2',
      numberText: 'text-base font-black',
      labelText: 'text-[11px] font-bold',
      badgeText: 'text-[9px] px-1.5 py-0.2',
      minHeight: 'min-h-[46px]'
    },
    md: {
      buttonPadding: 'px-2.5 py-2.5',
      numberText: 'text-lg font-black',
      labelText: 'text-xs font-bold',
      badgeText: 'text-[10px] px-1.5 py-0.5',
      minHeight: 'min-h-[54px]'
    },
    lg: {
      buttonPadding: 'px-3 py-3.5',
      numberText: 'text-xl font-black',
      labelText: 'text-sm font-bold',
      badgeText: 'text-xs px-2 py-0.5',
      minHeight: 'min-h-[62px]'
    }
  }[size];

  const handleGradeClick = useCallback((gradeNum: number) => {
    if (disabledGrades.includes(gradeNum)) return;

    if (multiple) {
      const exists = selectedValues.includes(gradeNum);
      const newArray = exists
        ? selectedValues.filter(g => g !== gradeNum)
        : [...selectedValues, gradeNum].sort((a, b) => (sortOrder === 'desc' ? b - a : a - b));
      onChange?.(newArray);
    } else {
      onChange?.(gradeNum);
    }
  }, [disabledGrades, multiple, selectedValues, sortOrder, onChange]);

  // Toggle all grades in a stage (for multi-select)
  const handleToggleStage = useCallback((stageGrades: GradeItem[]) => {
    const stageGradeNumbers = stageGrades.map(g => g.grade);
    const allSelected = stageGradeNumbers.every(g => selectedValues.includes(g));

    let newArray: number[];
    if (allSelected) {
      newArray = selectedValues.filter(g => !stageGradeNumbers.includes(g));
    } else {
      newArray = Array.from(new Set([...selectedValues, ...stageGradeNumbers])).sort((a, b) =>
        sortOrder === 'desc' ? b - a : a - b
      );
    }
    onChange?.(newArray);
  }, [selectedValues, sortOrder, onChange]);

  // Check if any selected grade has secondary tracks (11 or 12 in Yemen)
  const activeSecondaryGradeWithTracks = useMemo(() => {
    if (!enableTracks) return null;
    return selectedValues.find(g => g === 11 || g === 12) || null;
  }, [enableTracks, selectedValues]);

  const secondaryTracks = useMemo(() => {
    if (!activeSecondaryGradeWithTracks) return [];
    return getSecondaryTracks(activeSecondaryGradeWithTracks, country);
  }, [activeSecondaryGradeWithTracks, country]);

  // Determine which stages to display
  const shouldRenderTabs = showTabs && !filterStage && availableStages.length > 1;
  const stagesToDisplay = shouldRenderTabs
    ? availableStages.filter(s => s.id === currentTab)
    : availableStages;

  return (
    <div
      dir="rtl"
      className={cn('w-full select-none space-y-3 font-sans text-right', className)}
      role="radiogroup"
      aria-label="اختيار الصف الدراسي"
    >
      {/* Optional "All Grades" (جميع الصفوف) Button */}
      {showAllOption && (
        <button
          type="button"
          onClick={onSelectAll}
          className={cn(
            'w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all border active:scale-98 cursor-pointer',
            isAllSelected
              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-sm'
              : isDark
              ? 'bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:text-white'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
          )}
        >
          <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>جميع الصفوف الدراسية</span>
          {typeof allCount === 'number' && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-400/20 text-cyan-300 font-mono font-bold">
              {allCount}
            </span>
          )}
          {isAllSelected && <Check className="w-3.5 h-3.5 text-cyan-300 mr-auto" />}
        </button>
      )}

      {/* Interactive Tabs for Secondary and Basic Stages */}
      {shouldRenderTabs && (
        <div
          role="tablist"
          aria-label="المراحل الدراسية"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        >
          {availableStages.map((stage) => {
            const isActive = currentTab === stage.id;
            const isSec = stage.id === 'secondary';
            const stageSelectedCount = stage.grades.filter(g => selectedValues.includes(g.grade)).length;
            const stageCourseCount = counts
              ? stage.grades.reduce((sum, g) => sum + (counts[g.grade] || 0), 0)
              : undefined;

            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabClick(stage.id)}
                className={cn(
                  'relative py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all outline-none cursor-pointer',
                  isActive
                    ? isSec
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 shadow-xs'
                      : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 shadow-xs'
                    : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                )}
              >
                <span className="text-sm">{stage.icon || (isSec ? '🎓' : '🎒')}</span>
                <span>{stage.name}</span>
                {stageSelectedCount > 0 ? (
                  <span
                    className={cn(
                      'w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono font-black',
                      isSec ? 'bg-amber-400 text-slate-950' : 'bg-emerald-400 text-slate-950'
                    )}
                  >
                    {stageSelectedCount}
                  </span>
                ) : typeof stageCourseCount === 'number' && stageCourseCount > 0 ? (
                  <span className="text-[10px] opacity-70 font-mono">
                    ({stageCourseCount})
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Render Active Stage Content */}
      {stagesToDisplay.map((stage) => {
        const isSecondaryStage = stage.id === 'secondary';
        const stageGradeNumbers = stage.grades.map(g => g.grade);
        const allStageSelected =
          stageGradeNumbers.length > 0 && stageGradeNumbers.every(g => selectedValues.includes(g));

        // Sort grades descending (higher to smaller: 12 down to 10; 9 down to 1) or ascending
        const sortedGrades = [...stage.grades].sort((a, b) =>
          sortOrder === 'desc' ? b.grade - a.grade : a.grade - b.grade
        );

        return (
          <div key={stage.id} className="space-y-2">
            {/* Stage subheader in multi-select mode */}
            {multiple && (
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] text-slate-400 font-medium">
                  {isSecondaryStage ? 'الصفوف 10 - 12' : 'الصفوف 1 - 9'}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleStage(stage.grades)}
                  className="text-[11px] font-bold text-slate-400 hover:text-white transition-colors px-2 py-0.5 rounded-md hover:bg-slate-800/60"
                >
                  {allStageSelected ? 'إلغاء تحديد الكل' : 'تحديد كل المرحلة'}
                </button>
              </div>
            )}

            {/* Grid of Grades */}
            <div className="grid grid-cols-3 gap-2">
              {sortedGrades.map((item) => {
                const isSelected = selectedValues.includes(item.grade) && !isAllSelected;
                const isDisabled =
                  disabledGrades.includes(item.grade) ||
                  (availableGrades && !availableGrades.includes(item.grade));
                const count = counts ? counts[item.grade] : undefined;
                const isEmpty = dimEmptyGrades && count === 0;

                return (
                  <button
                    key={item.grade}
                    type="button"
                    role={multiple ? 'checkbox' : 'radio'}
                    aria-checked={isSelected}
                    aria-label={`${item.label} (${item.stageName})`}
                    disabled={isDisabled}
                    onClick={() => handleGradeClick(item.grade)}
                    className={cn(
                      'relative group rounded-xl transition-all duration-150 flex flex-col items-center justify-center text-center cursor-pointer active:scale-97 outline-none',
                      sizeConfig.buttonPadding,
                      sizeConfig.minHeight,
                      isDisabled && 'opacity-40 cursor-not-allowed filter grayscale',
                      isEmpty && !isSelected && 'opacity-50',
                      // Selected States
                      isSelected &&
                        (isSecondaryStage
                          ? 'bg-gradient-to-b from-amber-500/25 to-amber-600/30 border-2 border-amber-400 text-amber-200 shadow-md shadow-amber-500/20 ring-2 ring-amber-400/30'
                          : 'bg-gradient-to-b from-emerald-500/25 to-emerald-600/30 border-2 border-emerald-400 text-emerald-200 shadow-md shadow-emerald-500/20 ring-2 ring-emerald-400/30'),
                      // Unselected States (Dark Theme)
                      !isSelected &&
                        !isDisabled &&
                        isDark &&
                        'bg-slate-900/90 border border-slate-800 text-slate-200 hover:border-slate-600 hover:bg-slate-800/90 hover:text-white hover:shadow-xs',
                      // Unselected States (Light Theme)
                      !isSelected &&
                        !isDisabled &&
                        !isDark &&
                        'bg-white border border-slate-300 text-slate-800 hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-900'
                    )}
                  >
                    {/* Active Checkmark Pill in corner */}
                    {isSelected && (
                      <span
                        className={cn(
                          'absolute top-1 left-1 w-4 h-4 rounded-full flex items-center justify-center text-slate-950 font-black shadow-xs',
                          isSecondaryStage ? 'bg-amber-400' : 'bg-emerald-400'
                        )}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Official Exam Badges (Grade 12: ثانوية عامة / Grade 9: شهادة أساسية) */}
                    {item.badge && (
                      <span
                        className={cn(
                          'absolute -top-2 -right-1 text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-xs tracking-tight border select-none',
                          isSecondaryStage
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-emerald-400 text-slate-950 border-emerald-300'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}

                    {/* Numeric Grade Indicator */}
                    <span
                      className={cn(
                        'font-mono tracking-tight leading-none',
                        sizeConfig.numberText,
                        isSelected
                          ? isSecondaryStage
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                          : isDark
                          ? 'text-white'
                          : 'text-slate-900'
                      )}
                    >
                      {item.grade}
                    </span>

                    {/* Arabic Text Label */}
                    <span
                      className={cn(
                        'mt-1 leading-tight tracking-tight line-clamp-1',
                        sizeConfig.labelText,
                        isSelected
                          ? isSecondaryStage
                            ? 'text-amber-100 font-black'
                            : 'text-emerald-100 font-black'
                          : isDark
                          ? 'text-slate-300 group-hover:text-white'
                          : 'text-slate-700 group-hover:text-blue-800'
                      )}
                    >
                      {item.shortLabel}
                    </span>

                    {/* Course Count Badge if provided */}
                    {typeof count === 'number' && (
                      <span
                        className={cn(
                          'mt-1 font-mono font-bold rounded-md',
                          sizeConfig.badgeText,
                          isSelected
                            ? isSecondaryStage
                              ? 'bg-amber-400/20 text-amber-200'
                              : 'bg-emerald-400/20 text-emerald-200'
                            : isDark
                            ? 'bg-slate-800 text-slate-400 group-hover:text-slate-300'
                            : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {count} {countUnit}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Clean Secondary Track Selection (علمي / أدبي) for Grades 11 & 12 */}
            {isSecondaryStage && secondaryTracks.length > 0 && onTrackChange && (
              <div className="pt-2.5 mt-2 border-t border-amber-500/20 space-y-1.5">
                <span className="text-[11px] font-bold text-amber-300">الفرع الأكاديمي:</span>
                <div className="grid grid-cols-2 gap-2">
                  {secondaryTracks.map(track => {
                    const isTrackActive = selectedTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onTrackChange(track.id)}
                        className={cn(
                          'py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border cursor-pointer active:scale-97',
                          isTrackActive
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-xs'
                            : isDark
                            ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                            : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        )}
                      >
                        <span className="text-sm">{track.icon}</span>
                        <span>{track.name}</span>
                        {isTrackActive && <Check className="w-3.5 h-3.5 text-amber-300 mr-auto" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
