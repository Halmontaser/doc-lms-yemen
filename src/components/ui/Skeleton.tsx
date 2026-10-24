import React from 'react';
import { cn } from '../../lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Visual shape hint. `text` = thin line, `title` = heading line, `circle` = avatar, `rect` = block. */
  variant?: 'text' | 'title' | 'circle' | 'rect';
}

/**
 * Loading placeholder that mirrors the final layout, so screens feel like they
 * "settle in" instead of flashing a spinner. Respects reduced-motion.
 */
export const Skeleton: React.FC<SkeletonProps> = ({ className, variant = 'rect', ...props }) => {
  const base = 'animate-pulse bg-slate-200/80 dark:bg-slate-800/80 motion-reduce:animate-none';
  const variants = {
    text: 'h-3 w-full rounded-md',
    title: 'h-5 w-2/3 rounded-md',
    circle: 'w-10 h-10 rounded-full',
    rect: 'h-24 w-full rounded-2xl',
  };

  return <div className={cn(base, variants[variant], className)} aria-hidden="true" {...props} />;
};
