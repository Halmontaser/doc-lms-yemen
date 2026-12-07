import React, { useMemo, useState } from 'react';
import { cn } from '../lib/utils';
import { toSafeAssetUrl } from '../lib/apiConfig';

export type GifLoaderSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type GifLoaderVariant = 'inline' | 'card' | 'fullscreen';

export interface GifLoaderProps {
  /** Visual dimensions of the animated GIF */
  size?: GifLoaderSize;
  /** Layout presentation container */
  variant?: GifLoaderVariant;
  /** Render as a fixed or absolute backdrop overlay */
  overlay?: boolean;
  /** Primary Arabic/English loading status message */
  label?: string;
  /** Optional secondary hint below the label */
  sublabel?: string;
  /** Dark surface foreground hint (defaults to adaptive styling) */
  dark?: boolean;
  className?: string;
  imgClassName?: string;
}

const SIZE_CLASSES: Record<GifLoaderSize, string> = {
  xs: 'w-8 h-8',
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
  xl: 'w-36 h-36',
};

/**
 * Platform-wide animated GIF loading indicator using `/splash-anim.gif`.
 * Resolves offline-safe relative paths in mobile `file://` WebViews with CDN fallback.
 */
export const GifLoader: React.FC<GifLoaderProps> = ({
  size = 'md',
  variant = 'inline',
  overlay = false,
  label,
  sublabel,
  dark = false,
  className = '',
  imgClassName = '',
}) => {
  const [srcIndex, setSrcIndex] = useState(0);

  const sources = useMemo(
    () => [
      toSafeAssetUrl('/splash-anim.gif'),
      'https://lms-yemen.com/splash-anim.gif',
      toSafeAssetUrl('/logo.png'),
    ],
    []
  );

  const currentSrc = sources[Math.min(srcIndex, sources.length - 1)];

  const containerVariantClass =
    variant === 'fullscreen'
      ? overlay
        ? 'fixed inset-0 z-[100] flex flex-col items-center justify-center backdrop-blur-md p-6'
        : 'min-h-screen w-full flex flex-col items-center justify-center p-6'
      : variant === 'card'
        ? overlay
          ? 'absolute inset-0 z-30 flex flex-col items-center justify-center backdrop-blur-sm p-6 rounded-inherit'
          : 'min-h-[220px] w-full flex flex-col items-center justify-center p-6 rounded-3xl'
        : overlay
          ? 'absolute inset-0 z-30 flex flex-col items-center justify-center backdrop-blur-sm p-4'
          : 'flex flex-col items-center justify-center py-6 px-4';

  const surfaceBgClass = overlay
    ? dark
      ? 'bg-slate-950/80'
      : 'bg-white/80 dark:bg-slate-950/80'
    : variant === 'fullscreen'
      ? dark
        ? 'bg-slate-950 text-white'
        : 'bg-slate-50 dark:bg-slate-950'
      : '';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'جاري التحميل...'}
      className={cn(containerVariantClass, surfaceBgClass, className)}
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-1 rounded-full blur-xl pointer-events-none',
            dark ? 'bg-emerald-500/20' : 'bg-indigo-500/15 dark:bg-emerald-500/20'
          )}
        />
        <img
          src={currentSrc}
          alt={label || 'جاري التحميل'}
          decoding="async"
          loading="eager"
          onError={() => {
            if (srcIndex < sources.length - 1) {
              setSrcIndex((prev) => prev + 1);
            }
          }}
          className={cn(
            SIZE_CLASSES[size],
            'relative z-10 object-contain select-none pointer-events-none motion-reduce:animate-none',
            imgClassName
          )}
        />
      </div>

      {label && (
        <p
          className={cn(
            'mt-3 text-sm font-bold text-center leading-relaxed',
            dark ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'
          )}
        >
          {label}
        </p>
      )}

      {sublabel && (
        <p
          className={cn(
            'mt-1 text-xs font-medium text-center max-w-xs',
            dark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          {sublabel}
        </p>
      )}
    </div>
  );
};

export default GifLoader;
