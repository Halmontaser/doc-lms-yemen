import React from 'react';
import { cn } from '../../lib/utils';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export interface ToastBannerProps {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  message: string;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  variant = 'info',
  title,
  message,
  onDismiss,
  action,
  className,
}) => {
  const variantStyles = {
    info: {
      container: 'bg-sky-950/80 border-sky-500/30 text-sky-200 light:bg-sky-50 light:border-sky-200 light:text-sky-900',
      icon: <Info className="w-5 h-5 text-sky-400 shrink-0" />,
    },
    success: {
      container: 'bg-emerald-950/80 border-emerald-500/30 text-emerald-200 light:bg-emerald-50 light:border-emerald-200 light:text-emerald-900',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
    },
    warning: {
      container: 'bg-amber-950/80 border-amber-500/30 text-amber-200 light:bg-amber-50 light:border-amber-200 light:text-amber-900',
      icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
    },
    error: {
      container: 'bg-rose-950/80 border-rose-500/30 text-rose-200 light:bg-rose-50 light:border-rose-200 light:text-rose-900',
      icon: <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />,
    },
  };

  const current = variantStyles[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'w-full p-4 rounded-2xl border backdrop-blur-xl shadow-lg',
        'flex items-start gap-3 transition-all duration-200 text-right',
        current.container,
        className
      )}
    >
      <div className="mt-0.5">{current.icon}</div>

      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        {title && <h4 className="text-sm font-bold leading-tight">{title}</h4>}
        <p className="text-xs sm:text-sm leading-relaxed opacity-90">{message}</p>
        {action && <div className="mt-2">{action}</div>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق التنبيه"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg opacity-70 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
