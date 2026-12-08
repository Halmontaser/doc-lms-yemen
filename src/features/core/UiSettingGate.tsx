import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useUiSetting } from './useDynamicFeatures';
import type { UiSettingKey, UiSettingsCore } from './uiSettings.types';

export interface UiSettingGateProps<K extends UiSettingKey> {
  settingKey: K;
  equals?: UiSettingsCore[K];
  predicate?: (value: UiSettingsCore[K]) => boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Declarative UI wrapper rendering children only when the synced UI setting matches.
 */
export function UiSettingGate<K extends UiSettingKey>({
  settingKey,
  equals,
  predicate,
  fallback = null,
  children,
}: UiSettingGateProps<K>) {
  const current = useUiSetting(settingKey);
  const matches = predicate
    ? predicate(current)
    : equals !== undefined
      ? current === equals
      : Boolean(current);

  if (!matches) return <>{fallback}</>;
  return <>{children}</>;
}

const DISMISS_BANNER_STORAGE_KEY = 'lms_dismissed_ui_banner_hash';

/**
 * Global announcement banner driven dynamically by SuperAdmin `ui_settings.announcementBanner`.
 */
export const DynamicFeatureBanner: React.FC<{ className?: string }> = ({ className = '' }) => {
  const banner = useUiSetting('announcementBanner');
  const [dismissedHash, setDismissedHash] = useState<string>(() => {
    try {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem(DISMISS_BANNER_STORAGE_KEY) || ''
        : '';
    } catch {
      return '';
    }
  });

  const currentHash = banner?.enabled && banner.textAr
    ? `${banner.variant}:${banner.textAr}`
    : '';

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        setDismissedHash(localStorage.getItem(DISMISS_BANNER_STORAGE_KEY) || '');
      }
    } catch {
      // ignore
    }
  }, [currentHash]);

  if (!banner?.enabled || !banner.textAr.trim() || dismissedHash === currentHash) {
    return null;
  }

  const palette =
    banner.variant === 'warning'
      ? 'bg-amber-950/90 border-amber-500/40 text-amber-100'
      : banner.variant === 'success'
        ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
        : 'bg-sky-950/90 border-sky-500/40 text-sky-100';

  const Icon =
    banner.variant === 'warning'
      ? AlertTriangle
      : banner.variant === 'success'
        ? CheckCircle2
        : Info;

  return (
    <div
      dir="rtl"
      className={`w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-bold shadow-sm ${palette} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="leading-relaxed break-words">{banner.textAr}</span>
      </div>
      <button
        type="button"
        onClick={() => {
          setDismissedHash(currentHash);
          try {
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem(DISMISS_BANNER_STORAGE_KEY, currentHash);
            }
          } catch {
            // ignore
          }
        }}
        aria-label="إغلاق الإعلان"
        className="p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
