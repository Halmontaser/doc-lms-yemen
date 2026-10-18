import React, { forwardRef } from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'gold' | 'subtle' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      children,
      leftIcon,
      rightIcon,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles = cn(
      'inline-flex items-center justify-center font-semibold select-none',
      'rounded-xl transition-all duration-200 ease-out',
      'cursor-pointer active:scale-[0.98]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950',
      'disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100',
      'motion-reduce:transition-none motion-reduce:transform-none'
    );

    const variantStyles = {
      primary: cn(
        'bg-gradient-to-r from-sky-500 via-sky-600 to-blue-600 text-white',
        'hover:from-sky-400 hover:via-sky-500 hover:to-blue-500',
        'shadow-md shadow-sky-500/20 hover:shadow-lg hover:shadow-sky-500/30',
        'border border-sky-400/30'
      ),
      secondary: cn(
        'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200',
        'dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700/80 dark:hover:text-white dark:border-slate-700/80',
        'shadow-xs dark:shadow-sm dark:shadow-black/20'
      ),
      gold: cn(
        'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-bold',
        'hover:from-amber-300 hover:via-amber-400 hover:to-yellow-400',
        'shadow-md shadow-amber-500/25 hover:shadow-lg hover:shadow-amber-500/35',
        'border border-amber-300/40'
      ),
      subtle: cn(
        'bg-transparent text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
        'hover:bg-slate-100 dark:hover:bg-white/5 active:bg-slate-200 dark:active:bg-white/10',
        'border border-transparent'
      ),
      outline: cn(
        'bg-transparent text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300',
        'border border-sky-300 dark:border-sky-500/40 hover:border-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/10',
        'shadow-xs'
      ),
      danger: cn(
        'bg-gradient-to-r from-rose-600 to-red-600 text-white',
        'hover:from-rose-500 hover:to-red-500',
        'shadow-md shadow-rose-600/20 hover:shadow-lg hover:shadow-rose-600/30',
        'border border-rose-500/30'
      ),
    };

    const sizeStyles = {
      sm: 'min-h-[38px] sm:min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5',
      md: 'min-h-[44px] px-5 py-2.5 text-sm gap-2',
      lg: 'min-h-[50px] px-6 py-3 text-base gap-2.5',
      icon: 'min-h-[44px] min-w-[44px] p-2.5 aspect-square',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {isLoading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {!isLoading && leftIcon && <span className="shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
