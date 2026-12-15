import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useModalBackHandler } from '../../lib/modalBackStack';

export type TeacherItemSheetBadgeTone = 'sky' | 'emerald' | 'amber' | 'purple' | 'rose' | 'slate';
export type TeacherItemSheetActionVariant = 'primary' | 'secondary' | 'emerald' | 'amber' | 'danger';

export interface TeacherItemSheetBadge {
  label: string;
  tone?: TeacherItemSheetBadgeTone;
}

export interface TeacherItemSheetMeta {
  label: string;
  value: string;
}

export interface TeacherItemSheetAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: TeacherItemSheetActionVariant;
  closeOnClick?: boolean;
  disabled?: boolean;
}

export interface TeacherItemActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badges?: TeacherItemSheetBadge[];
  metadata?: TeacherItemSheetMeta[];
  actions: TeacherItemSheetAction[];
}

const BADGE_TONE_CLASSES: Record<TeacherItemSheetBadgeTone, string> = {
  sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const ACTION_VARIANT_CLASSES: Record<TeacherItemSheetActionVariant, string> = {
  primary:
    'bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white border border-sky-600 shadow-sm shadow-sky-600/20',
  secondary:
    'bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-800 border border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:active:bg-slate-700 dark:text-slate-100 dark:border-slate-700/80',
  emerald:
    'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border border-emerald-600 shadow-sm shadow-emerald-600/20',
  amber:
    'bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-200 dark:border-amber-500/30',
  danger:
    'bg-rose-50 hover:bg-rose-100 active:bg-rose-200 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-300 dark:border-rose-500/30',
};

export const TeacherItemActionSheet: React.FC<TeacherItemActionSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badges,
  metadata,
  actions,
}) => {
  const titleId = useId();

  useModalBackHandler(isOpen, onClose, 'teacher-action-sheet');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-sm"
          />

          {/* Sheet / Modal Surface */}
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 48, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'relative z-10 w-full sm:max-w-md max-h-[88vh] flex flex-col overflow-hidden',
              'rounded-t-3xl sm:rounded-3xl pb-safe',
              'bg-white text-slate-900 border-t sm:border border-slate-200',
              'dark:bg-slate-900 dark:text-white dark:border-slate-800',
              'shadow-2xl'
            )}
          >
            {/* Mobile Grab Handle */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="min-w-0 flex-1 space-y-1 text-right">
                <h3
                  id={titleId}
                  className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug line-clamp-2"
                >
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {subtitle}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق القائمة"
                className="min-h-[44px] min-w-[44px] -ml-1.5 -mt-1 flex items-center justify-center rounded-2xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="px-5 py-4 space-y-4 overflow-y-auto">
              {/* Optional Badges */}
              {badges && badges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {badges.map((badge, idx) => (
                    <span
                      key={`${badge.label}-${idx}`}
                      className={cn(
                        'inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border',
                        BADGE_TONE_CLASSES[badge.tone || 'slate']
                      )}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}

              {/* Optional Metadata */}
              {metadata && metadata.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {metadata.map((item, idx) => (
                    <div
                      key={`${item.label}-${idx}`}
                      className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 flex flex-col gap-0.5"
                    >
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {item.label}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions Icon Toolbar */}
              <div className="space-y-2.5 pb-2 sm:pb-1">
                <div
                  role="toolbar"
                  aria-label="إجراءات العنصر"
                  className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-6 pb-1"
                >
                  {actions.map((action) => {
                    const variant = action.variant || 'secondary';
                    return (
                      <div key={action.id} className="relative group">
                        <button
                          type="button"
                          disabled={action.disabled}
                          onClick={() => {
                            action.onClick();
                            if (action.closeOnClick !== false) {
                              onClose();
                            }
                          }}
                          aria-label={action.label}
                          title={action.label}
                          className={cn(
                            'peer min-h-[48px] min-w-[48px] p-3 rounded-2xl flex items-center justify-center transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-50 disabled:cursor-not-allowed',
                            ACTION_VARIANT_CLASSES[variant]
                          )}
                        >
                          {action.icon ? (
                            <span className="flex items-center justify-center [&_svg]:w-5 [&_svg]:h-5">
                              {action.icon}
                            </span>
                          ) : (
                            <span className="text-xs font-black leading-none">
                              {action.label.slice(0, 2)}
                            </span>
                          )}
                        </button>
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-bold px-2.5 py-1 shadow-lg border border-slate-700/60 dark:border-white/10 opacity-0 group-hover:opacity-100 peer-focus-visible:opacity-100 group-focus-visible:opacity-100 transition-opacity z-20"
                        >
                          {action.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  انقر على الأيقونة لتنفيذ الإجراء • مرّر المؤشر لعرض التسمية
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
