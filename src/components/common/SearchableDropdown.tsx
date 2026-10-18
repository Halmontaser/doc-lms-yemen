import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

/**
 * Normalizes Arabic text by stripping tashkeel / diacritics,
 * harmonizing Alef forms (أ, إ, آ, ٱ -> ا), Taa Marbuta (ة -> ه),
 * and Alif Maqsura / Ya (ى -> ي) for resilient fuzzy search.
 */
export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    // Remove diacritics & tashkeel
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Harmonize Alef forms
    .replace(/[أإآٱ]/g, 'ا')
    // Harmonize Taa Marbuta
    .replace(/ة/g, 'ه')
    // Harmonize Ya / Alif Maqsura
    .replace(/ى/g, 'ي')
    // Remove multiple spaces and lowercase latin chars
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Checks whether a given search query matches any of the candidate target strings.
 */
export function matchesQuery(query: string, ...targets: (string | undefined | null)[]): boolean {
  const normQuery = normalizeArabic(query);
  if (!normQuery) return true;
  return targets.some(target => {
    if (!target) return false;
    return normalizeArabic(target).includes(normQuery);
  });
}

export type DropdownBadgeColor = 'purple' | 'emerald' | 'amber' | 'rose' | 'blue' | 'slate';

export interface DropdownOption<T = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  badgeColor?: DropdownBadgeColor;
  icon?: React.ReactNode;
  disabled?: boolean;
  group?: string;
}

export interface SearchableDropdownProps<T = string> {
  options: DropdownOption<T>[];
  value: T | undefined | null;
  onChange: (value: T, selectedOption?: DropdownOption<T>) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  allowClear?: boolean;
  variant?: 'dark' | 'light' | 'auto';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  menuClassName?: string;
  emptyMessage?: string;
  maxHeight?: number;
  showCount?: boolean;
  leadingIcon?: React.ReactNode;
  required?: boolean;
  id?: string;
}

const badgeColorClasses: Record<DropdownBadgeColor, string> = {
  purple: 'bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/20 dark:border-purple-500/30',
  emerald: 'bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 dark:border-emerald-500/30',
  amber: 'bg-amber-500/10 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/20 dark:border-amber-500/30',
  rose: 'bg-rose-500/10 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/20 dark:border-rose-500/30',
  blue: 'bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/20 dark:border-blue-500/30',
  slate: 'bg-slate-200/80 dark:bg-slate-700/60 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-600/50'
};

export function SearchableDropdown<T extends string | number>({
  options,
  value,
  onChange,
  placeholder = 'اختر من القائمة...',
  searchPlaceholder = 'ابحث هنا أو اكتب للتصفية...',
  label,
  helperText,
  disabled = false,
  allowClear = true,
  variant = 'auto',
  size = 'md',
  className = '',
  menuClassName = '',
  emptyMessage = 'لا توجد نتائج مطابقة للبحث',
  maxHeight = 260,
  showCount = true,
  leadingIcon,
  required = false,
  id
}: SearchableDropdownProps<T>) {
  const generatedId = useId();
  const dropdownId = id || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPlacement, setMenuPlacement] = useState<'bottom' | 'top'>('bottom');

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Find currently selected option object
  const selectedOption = useMemo(() => {
    if (value === undefined || value === null || value === '') return null;
    return options.find(o => o.value === value) || null;
  }, [options, value]);

  // Filter options based on normalized Arabic search
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    return options.filter(opt =>
      matchesQuery(search, opt.label, opt.description, opt.badge, String(opt.value), opt.group)
    );
  }, [options, search]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('touchstart', handleClickOutside);
      };
    }
  }, [isOpen]);

  // Handle smart flip (top vs bottom placement) when opened
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < maxHeight + 40 && spaceAbove > spaceBelow) {
        setMenuPlacement('top');
      } else {
        setMenuPlacement('bottom');
      }

      // Auto-focus the search input
      requestAnimationFrame(() => {
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      });
      setHighlightedIndex(0);
    } else {
      setHighlightedIndex(-1);
    }
  }, [isOpen, maxHeight]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (isOpen && listRef.current && highlightedIndex >= 0) {
      const activeEl = listRef.current.querySelector<HTMLElement>(`[data-option-index="${highlightedIndex}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => {
          if (filteredOptions.length === 0) return -1;
          const next = prev + 1;
          return next >= filteredOptions.length ? 0 : next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => {
          if (filteredOptions.length === 0) return -1;
          const next = prev - 1;
          return next < 0 ? filteredOptions.length - 1 : next;
        });
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          const selected = filteredOptions[highlightedIndex];
          if (!selected.disabled) {
            handleSelect(selected);
          }
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSearch('');
        break;
      case 'Tab':
        setIsOpen(false);
        setSearch('');
        break;
    }
  };

  const handleSelect = (option: DropdownOption<T>) => {
    onChange(option.value, option);
    setIsOpen(false);
    setSearch('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('' as unknown as T, undefined);
    setSearch('');
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  // Size styling
  const sizeClasses = {
    sm: 'text-xs min-h-[36px] py-1.5 px-3 rounded-lg',
    md: 'text-xs sm:text-sm min-h-[42px] py-2 px-3.5 rounded-xl',
    lg: 'text-sm sm:text-base min-h-[48px] py-2.5 px-4 rounded-xl'
  }[size];

  // Variant themes
  const isDarkExplicit = variant === 'dark';
  const isAuto = variant === 'auto';

  const containerTheme = isAuto
    ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700/80 text-slate-900 dark:text-white hover:border-slate-400 dark:hover:border-slate-600 focus-within:border-sky-500'
    : isDarkExplicit
    ? 'bg-slate-900 border-slate-700/80 text-white hover:border-slate-600 focus-within:border-purple-500'
    : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 focus-within:border-indigo-500';

  const menuTheme = isAuto
    ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white shadow-xl shadow-slate-200/50 dark:shadow-2xl dark:shadow-black/60'
    : isDarkExplicit
    ? 'bg-slate-900 border-slate-700 text-white shadow-2xl shadow-black/60'
    : 'bg-white border-slate-200 text-slate-800 shadow-xl shadow-slate-200/50';

  const searchInputTheme = isAuto
    ? 'bg-slate-50 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-500/50'
    : isDarkExplicit
    ? 'bg-slate-950/80 border-slate-800 text-white placeholder:text-slate-500 focus:border-purple-500/50'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-indigo-500/50';

  return (
    <div
      ref={containerRef}
      className={`relative w-full text-right ${className}`}
      dir="rtl"
      onKeyDown={handleKeyDown}
    >
      {label && (
        <label
          htmlFor={dropdownId}
          className={`block text-xs font-bold mb-1.5 ${isAuto ? 'text-slate-700 dark:text-slate-300' : isDarkExplicit ? 'text-slate-300' : 'text-slate-700'}`}
        >
          {label}
          {required && <span className="text-rose-400 mr-1">*</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        id={dropdownId}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(prev => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2 border transition-all outline-none font-medium text-right cursor-pointer select-none ${sizeClasses} ${containerTheme} ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        } ${isOpen ? (isAuto ? 'ring-2 ring-sky-500/20 border-sky-500 dark:ring-sky-500/30' : isDarkExplicit ? 'ring-2 ring-purple-500/30 border-purple-500' : 'ring-2 ring-indigo-500/20 border-indigo-500') : ''}`}
      >
        <div className="flex items-center gap-2 overflow-hidden flex-1 min-w-0">
          {leadingIcon && (
            <span className={`shrink-0 ${isAuto ? 'text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'}`}>
              {leadingIcon}
            </span>
          )}

          {selectedOption ? (
            <div className="flex items-center gap-2 truncate">
              {selectedOption.icon && (
                <span className="shrink-0">{selectedOption.icon}</span>
              )}
              <span className="truncate font-semibold">{selectedOption.label}</span>
              {selectedOption.badge && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] rounded-md border shrink-0 ${
                    badgeColorClasses[selectedOption.badgeColor || 'slate']
                  }`}
                >
                  {selectedOption.badge}
                </span>
              )}
            </div>
          ) : (
            <span className={`truncate ${isAuto ? 'text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'}`}>
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 mr-1">
          {allowClear && selectedOption && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                isAuto
                  ? 'text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  : isDarkExplicit
                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
              }`}
              title="مسح الاختيار"
              aria-label="مسح الاختيار"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isAuto ? 'text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'
            } ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {/* Floating Searchable Popover Menu */}
      {isOpen && (
        <div
          className={`absolute z-[999] w-full rounded-2xl border p-2 ${menuPlacement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${menuTheme} ${menuClassName}`}
          style={{ maxHeight: maxHeight + 90 }}
        >
          {/* Live Search Input */}
          <div className="relative mb-2">
            <Search
              className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${
                isAuto ? 'text-slate-400 dark:text-slate-500' : isDarkExplicit ? 'text-slate-500' : 'text-slate-400'
              }`}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setHighlightedIndex(0);
              }}
              placeholder={searchPlaceholder}
              className={`w-full pr-9 pl-8 py-2 rounded-xl text-xs sm:text-sm font-medium border outline-none transition-all ${searchInputTheme}`}
              onClick={e => e.stopPropagation()}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  if (searchInputRef.current) searchInputRef.current.focus();
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Results Count & Scope */}
          {showCount && (
            <div className={`flex items-center justify-between px-2 py-1 mb-1 text-[11px] font-bold border-b ${isAuto ? 'border-slate-100 dark:border-slate-800/40 text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'border-slate-800/40 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
              <span>الخيارات المتاحة</span>
              <span className={isAuto ? 'text-sky-600 dark:text-sky-400' : isDarkExplicit ? 'text-purple-400' : 'text-indigo-600'}>
                {filteredOptions.length} من {options.length}
              </span>
            </div>
          )}

          {/* Options List */}
          <div
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            className="overflow-y-auto space-y-1 pr-1 pl-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 scrollbar-track-transparent"
            style={{ maxHeight }}
          >
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-center">
                <p className={`text-xs font-bold ${isAuto ? 'text-slate-600 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'}`}>
                  {emptyMessage}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  جرب كتابة جزء من الكلمة بدون ال التعريف أو التحقق من صحة الحروف
                </p>
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = selectedOption?.value === opt.value;
                const isHighlighted = highlightedIndex === idx;

                return (
                  <button
                    key={`${String(opt.value)}-${idx}`}
                    type="button"
                    data-option-index={idx}
                    disabled={opt.disabled}
                    onClick={() => !opt.disabled && handleSelect(opt)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-right text-xs transition-all cursor-pointer select-none ${
                      opt.disabled
                        ? 'opacity-40 cursor-not-allowed'
                        : isSelected
                        ? isAuto
                          ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700 font-bold'
                          : isDarkExplicit
                          ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 font-bold'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                        : isHighlighted
                        ? isAuto
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : isDarkExplicit
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 text-slate-900'
                        : isAuto
                        ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        : isDarkExplicit
                        ? 'text-slate-300 hover:bg-slate-800/60'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span
                              className={`px-1.5 py-0.5 text-[9px] font-bold rounded-md border shrink-0 ${
                                badgeColorClasses[opt.badgeColor || 'slate']
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className={`text-[10px] truncate mt-0.5 ${isAuto ? 'text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'}`}>
                            {opt.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <Check
                        className={`w-4 h-4 shrink-0 ${
                          isAuto ? 'text-sky-600 dark:text-sky-400' : isDarkExplicit ? 'text-purple-400' : 'text-indigo-600'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {helperText && (
        <p className={`text-[11px] mt-1 ${isAuto ? 'text-slate-500 dark:text-slate-400' : isDarkExplicit ? 'text-slate-400' : 'text-slate-500'}`}>
          {helperText}
        </p>
      )}
    </div>
  );
}

export default SearchableDropdown;
