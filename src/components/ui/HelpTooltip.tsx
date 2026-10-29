import React, { useState, useRef, useEffect, useId } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';

export interface HelpTooltipProps {
  /** The content to show inside the tooltip / popover */
  content: React.ReactNode;
  /** Optional bold title inside the popover */
  title?: string;
  /** Accessible label for screen readers */
  ariaLabel?: string;
  /** Which icon to display */
  icon?: 'help' | 'info';
  /** Icon size */
  size?: 'sm' | 'md' | 'lg';
  /** Preferred placement */
  placement?: 'top' | 'bottom' | 'right' | 'left' | 'auto';
  /** Optional container class name */
  className?: string;
}

export const HelpTooltip: React.FC<HelpTooltipProps> = ({
  content,
  title,
  ariaLabel = 'معلومات وتوضيحات إضافية',
  icon = 'help',
  size = 'sm',
  placement = 'top',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Dismiss on click outside or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setIsOpen(true);
    }, 120);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 180);
  };

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsOpen(prev => !prev);
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  const IconComponent = icon === 'info' ? Info : HelpCircle;

  // Placement positioning classes
  const getPlacementClass = () => {
    switch (placement) {
      case 'bottom':
        return 'top-full mt-2 right-1/2 translate-x-1/2';
      case 'right':
        return 'right-full mr-2 top-1/2 -translate-y-1/2';
      case 'left':
        return 'left-full ml-2 top-1/2 -translate-y-1/2';
      case 'top':
      default:
        return 'bottom-full mb-2 right-1/2 translate-x-1/2';
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center align-middle ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={handleToggleClick}
        aria-describedby={isOpen ? tooltipId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        className="p-2.5 -m-2 text-slate-400 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/40 inline-flex items-center justify-center shrink-0 min-w-[44px] min-h-[44px]"
      >
        <IconComponent className={`${iconSizes[size]} transition-transform hover:scale-110`} />
      </button>

      {isOpen && (
        <div
          id={tooltipId}
          role="tooltip"
          className={`absolute ${getPlacementClass()} z-50 w-72 max-w-[calc(100vw-24px)] p-3.5 rounded-2xl bg-slate-900/95 dark:bg-slate-850/98 text-slate-100 border border-slate-700/80 shadow-2xl backdrop-blur-md text-right text-xs leading-relaxed animate-in fade-in zoom-in-95 duration-150 font-sans pointer-events-auto`}
          style={{ minWidth: '220px' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header row with optional title and close button */}
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-700/70">
            <span className="font-bold text-xs text-blue-300 dark:text-blue-300 flex items-center gap-1.5">
              <IconComponent className="w-3.5 h-3.5 text-blue-400" />
              <span>{title || 'توضيح ومعلومات'}</span>
            </span>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="إغلاق التلميح"
              className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="text-slate-200 text-[11.5px] leading-relaxed font-normal whitespace-normal">
            {content}
          </div>
        </div>
      )}
    </div>
  );
};
