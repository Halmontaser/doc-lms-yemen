import React, { forwardRef } from 'react';
import { cn } from '../../lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'interactive' | 'gold' | 'glass';
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', children, ...props }, ref) => {
    const baseStyles = cn(
      'rounded-2xl transition-all duration-300 relative overflow-hidden',
      'border text-slate-900 dark:text-slate-100',
      'motion-reduce:transition-none motion-reduce:transform-none'
    );

    const variantStyles = {
      default: cn(
        'bg-white dark:bg-slate-900/75 backdrop-blur-xl border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg dark:shadow-black/20'
      ),
      elevated: cn(
        'bg-white dark:bg-slate-900/90 backdrop-blur-2xl border-slate-200 dark:border-white/15 shadow-xl dark:shadow-2xl dark:shadow-black/40'
      ),
      interactive: cn(
        'bg-white dark:bg-slate-900/75 backdrop-blur-xl border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg dark:shadow-black/20',
        'hover:border-sky-500/40 hover:shadow-xl hover:shadow-sky-500/10 hover:-translate-y-1',
        'cursor-pointer active:scale-[0.99]'
      ),
      gold: cn(
        'bg-white dark:bg-gradient-to-b dark:from-slate-900/90 dark:via-slate-900/80 dark:to-amber-950/20',
        'backdrop-blur-xl border-amber-300 dark:border-amber-500/30 shadow-md shadow-amber-500/5 dark:shadow-xl dark:shadow-amber-500/10',
        'hover:border-amber-400/50 hover:shadow-amber-500/20'
      ),
      glass: cn(
        'bg-white/80 dark:bg-white/5 backdrop-blur-2xl border-slate-200 dark:border-white/10 shadow-lg dark:shadow-2xl'
      ),
    };

    return (
      <div ref={ref} className={cn(baseStyles, variantStyles[variant], className)} {...props}>
        {children}
      </div>
    );
  }
);
Card.displayName = 'Card';

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('p-5 sm:p-6 pb-2 sm:pb-3 flex flex-col gap-1.5', className)} {...props}>
      {children}
    </div>
  )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, children, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        'text-lg sm:text-xl font-bold tracking-tight text-white leading-snug',
        'light:text-slate-900',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  )
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, children, ...props }, ref) => (
    <p
      ref={ref}
      className={cn('text-xs sm:text-sm text-slate-400 leading-relaxed light:text-slate-600', className)}
      {...props}
    >
      {children}
    </p>
  )
);
CardDescription.displayName = 'CardDescription';

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('p-5 sm:p-6 pt-2 sm:pt-3', className)} {...props}>
      {children}
    </div>
  )
);
CardContent.displayName = 'CardContent';

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'p-5 sm:p-6 pt-2 sm:pt-3 border-t border-white/5 flex items-center justify-between',
        'light:border-slate-100',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
);
CardFooter.displayName = 'CardFooter';
