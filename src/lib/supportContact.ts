import { useState, useEffect, useCallback } from 'react';
import { resolveApiUrl } from './apiOrigin';

export const DEFAULT_SUPPORT_WHATSAPP_LOCAL = '785662525';
export const DEFAULT_SUPPORT_WHATSAPP_INTL = '967785662525';
export const DEFAULT_SUPPORT_WHATSAPP_DISPLAY = '+967 785 662 525';
export const DEFAULT_SUPPORT_EMAIL = 'support@lms-yemen.com';
export const OFFICIAL_WEBSITE_URL = 'https://lms-yemen.com';
export const OFFICIAL_FACEBOOK_URL =
  'https://www.facebook.com/people/%D8%A7%D9%84%D9%85%D8%AF%D8%B1%D8%B3%D8%A9-%D8%A7%D9%84%D8%B1%D9%82%D9%85%D9%8A%D8%A9-%D8%A7%D9%84%D8%B0%D9%83%D9%8A%D8%A9-%D8%A7%D9%84%D9%8A%D9%85%D9%86-Smart-Digital-School/61595491291340/';
export const OFFICIAL_TELEGRAM_URL = 'https://t.me/lms_yemen';
export const OFFICIAL_YOUTUBE_URL = 'https://youtube.com/@lms-yemen';
export const OFFICIAL_DOCS_URL = 'https://docs.lms-yemen.com';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.lmsyemen.expo';
export const OFFICIAL_MOE_PORTAL_URL = 'https://moe-ye.net';
export const OFFICIAL_MOE_INFO_URL = 'https://moe-ye.org';
export const OFFICIAL_MOE_ELEARNING_URL = 'https://e-learning-moe.edu.ye/';
export const TEACHER_OVERVIEW_VIDEO_URL = 'https://www.youtube.com/shorts/Goe7SBu4Lvc';
export const STUDENT_OVERVIEW_VIDEO_URL = 'https://www.youtube.com/shorts/-J3NUxvFmq0';
export const PLAY_PROMO_WATCH_URL = 'https://www.youtube.com/watch?v=-J3NUxvFmq0';
export const NON_AFFILIATION_DISCLAIMER_AR =
  'إخلاء مسؤولية: تطبيق «المدرسة الرقمية الذكية» منصة تعليمية تقنية مستقلة ومطورة بشكل خاص، ولا يمثل وزارة التربية والتعليم أو أي جهة حكومية في الجمهورية اليمنية.';
export const NON_AFFILIATION_DISCLAIMER_EN =
  'Disclaimer: "Smart Digital School" is a privately developed, independent educational platform and does NOT represent the Ministry of Education or any government entity in the Republic of Yemen.';

export const SOCIAL_CHANNEL_KEYS = [
  'x',
  'facebook',
  'telegram',
  'youtube',
  'instagram',
  'tiktok',
  'whatsapp',
  'docs',
  'website',
] as const;

export type SocialChannelKey = (typeof SOCIAL_CHANNEL_KEYS)[number];

export interface SocialChannelConfig {
  enabled: boolean;
  url: string;
}

export type SocialLinksConfig = Record<SocialChannelKey, SocialChannelConfig>;

export const DEFAULT_SOCIAL_LINKS: SocialLinksConfig = {
  x: { enabled: false, url: '' },
  facebook: { enabled: false, url: '' },
  telegram: { enabled: false, url: '' },
  youtube: { enabled: false, url: '' },
  instagram: { enabled: false, url: '' },
  tiktok: { enabled: false, url: '' },
  whatsapp: { enabled: true, url: 'https://wa.me/967785662525' },
  docs: { enabled: true, url: OFFICIAL_DOCS_URL },
  website: { enabled: true, url: OFFICIAL_WEBSITE_URL },
};

export interface SocialChannelMeta {
  key: SocialChannelKey;
  label: string;
  placeholder: string;
  badgeClass: string;
  svgPath: string;
}

export const SOCIAL_CHANNEL_META: Record<SocialChannelKey, SocialChannelMeta> = {
  x: {
    key: 'x',
    label: 'X (تويتر)',
    placeholder: 'https://x.com/lms_yemen',
    badgeClass: 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700',
    svgPath: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  facebook: {
    key: 'facebook',
    label: 'فيسبوك',
    placeholder: 'https://facebook.com/lmsyemen',
    badgeClass: 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/15 border-blue-200 dark:border-blue-500/30',
    svgPath: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  },
  telegram: {
    key: 'telegram',
    label: 'تيليجرام',
    placeholder: 'https://t.me/lms_yemen',
    badgeClass: 'text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/15 border-sky-200 dark:border-sky-500/30',
    svgPath: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
  },
  youtube: {
    key: 'youtube',
    label: 'يوتيوب',
    placeholder: 'https://youtube.com/@lms-yemen',
    badgeClass: 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 border-rose-200 dark:border-rose-500/30',
    svgPath: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  },
  instagram: {
    key: 'instagram',
    label: 'إنستغرام',
    placeholder: 'https://instagram.com/lms_yemen',
    badgeClass: 'text-fuchsia-600 dark:text-fuchsia-400 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-500/15 border-fuchsia-200 dark:border-fuchsia-500/30',
    svgPath: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z',
  },
  tiktok: {
    key: 'tiktok',
    label: 'تيك توك',
    placeholder: 'https://tiktok.com/@lms_yemen',
    badgeClass: 'text-cyan-600 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/15 border-cyan-200 dark:border-cyan-500/30',
    svgPath: 'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z',
  },
  whatsapp: {
    key: 'whatsapp',
    label: 'واتساب',
    placeholder: 'https://wa.me/967785662525',
    badgeClass: 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30',
    svgPath: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z',
  },
  docs: {
    key: 'docs',
    label: 'دليل المنصة (Docs)',
    placeholder: 'https://docs.lms-yemen.com',
    badgeClass: 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 border-amber-200 dark:border-amber-500/30',
    svgPath: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zm0 0V22h16v-3H6.5a.5.5 0 0 0-.5.5zM8 6h8v2H8V6zm0 4h8v2H8v-2z',
  },
  website: {
    key: 'website',
    label: 'الموقع الرسمي',
    placeholder: 'https://lms-yemen.com',
    badgeClass: 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30',
    svgPath: 'M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm7.93 9h-3.95a15.29 15.29 0 0 0-1.35-5.08A8.03 8.03 0 0 1 19.93 11zM12 4.04c1.18 1.54 2.04 4.1 2.26 6.96H9.74C9.96 8.14 10.82 5.58 12 4.04zM4.07 13h3.95c.18 1.88.68 3.63 1.35 5.08A8.03 8.03 0 0 1 4.07 13zm3.95-2H4.07a8.03 8.03 0 0 1 5.3-5.08A15.29 15.29 0 0 0 8.02 11zM12 19.96c-1.18-1.54-2.04-4.1-2.26-6.96h4.52c-.22 2.86-1.08 5.42-2.26 6.96zm2.63-1.88A15.29 15.29 0 0 0 15.98 13h3.95a8.03 8.03 0 0 1-5.3 5.08z',
  },
};

const SOCIAL_CACHE_KEY = 'lms_social_links_cache_v1';

export function normalizeSocialLinks(raw?: Partial<SocialLinksConfig> | null): SocialLinksConfig {
  const out = {} as SocialLinksConfig;
  for (const key of SOCIAL_CHANNEL_KEYS) {
    const entry = raw?.[key];
    if (entry && typeof entry === 'object') {
      const url = typeof entry.url === 'string' ? entry.url.trim() : '';
      out[key] = {
        enabled: Boolean(entry.enabled),
        url,
      };
    } else {
      out[key] = { ...DEFAULT_SOCIAL_LINKS[key] };
    }
  }
  return out;
}

export interface VisibleSocialLink extends SocialChannelMeta {
  url: string;
}

export function getVisibleSocialLinks(config?: Partial<SocialLinksConfig> | null): VisibleSocialLink[] {
  const normalized = normalizeSocialLinks(config);
  const visible: VisibleSocialLink[] = [];
  for (const key of SOCIAL_CHANNEL_KEYS) {
    const entry = normalized[key];
    const trimmed = entry?.url?.trim() || '';
    if (entry?.enabled === true && /^https?:\/\//i.test(trimmed)) {
      visible.push({
        ...SOCIAL_CHANNEL_META[key],
        url: trimmed,
      });
    }
  }
  return visible;
}

export function getCachedSocialLinks(): SocialLinksConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_SOCIAL_LINKS;
    const raw = window.localStorage.getItem(SOCIAL_CACHE_KEY);
    if (!raw) return DEFAULT_SOCIAL_LINKS;
    return normalizeSocialLinks(JSON.parse(raw));
  } catch {
    return DEFAULT_SOCIAL_LINKS;
  }
}

export function setCachedSocialLinks(cfg: Partial<SocialLinksConfig>): SocialLinksConfig {
  const normalized = normalizeSocialLinks(cfg);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOCIAL_CACHE_KEY, JSON.stringify(normalized));
    }
  } catch {}
  return normalized;
}

let socialInFlightPromise: Promise<SocialLinksConfig> | null = null;

export async function fetchSocialLinks(forceRefresh: boolean = false): Promise<SocialLinksConfig> {
  if (!forceRefresh && socialInFlightPromise) return socialInFlightPromise;

  const runner = (async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/config/social_links'));
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          return setCachedSocialLinks(json.data);
        }
      }
    } catch {}
    return getCachedSocialLinks();
  })();

  socialInFlightPromise = runner;
  try {
    return await runner;
  } finally {
    socialInFlightPromise = null;
  }
}

export function useSocialLinks() {
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig>(() => getCachedSocialLinks());

  useEffect(() => {
    let active = true;
    fetchSocialLinks().then((next) => {
      if (active) setSocialLinks(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const visibleLinks = getVisibleSocialLinks(socialLinks);

  return {
    socialLinks,
    visibleLinks,
    refreshSocialLinks: async () => {
      const next = await fetchSocialLinks(true);
      setSocialLinks(next);
      return next;
    },
  };
}

const CACHE_STORAGE_KEY = 'lms_support_contact_cache_v1';

export interface SupportContactConfig {
  whatsapp: string;
  whatsapp_local: string;
  support_email: string;
  updated_at?: string;
}

/**
 * Normalizes a Yemeni local (e.g. "785662525", "0785662525") or international ("+967785662525")
 * phone number into a clean WhatsApp wa.me numeric string, falling back to 967785662525.
 */
export function normalizeSupportWhatsapp(raw?: string | null): string {
  const digits = String(raw || '').replace(/[^\d]/g, '').replace(/^00+/, '');
  if (!digits) return getEnvFallbackWhatsapp();
  if (digits.length === 9 && digits.startsWith('7')) {
    return `967${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('07')) {
    return `967${digits.slice(1)}`;
  }
  if (digits.startsWith('967') && digits.length >= 12) {
    return digits;
  }
  return digits.length >= 8 ? digits : getEnvFallbackWhatsapp();
}

export function extractLocalWhatsapp(raw?: string | null): string {
  const intl = normalizeSupportWhatsapp(raw);
  return intl.startsWith('967') && intl.length === 12 ? intl.slice(3) : intl;
}

export function formatSupportWhatsappDisplay(raw?: string | null): string {
  const intl = normalizeSupportWhatsapp(raw);
  if (intl.startsWith('967') && intl.length === 12) {
    const local = intl.slice(3);
    return `+967 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return `+${intl}`;
}

function getEnvFallbackWhatsapp(): string {
  try {
    const envRaw =
      (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPPORT_WHATSAPP) ||
      (typeof process !== 'undefined' && process.env?.VITE_SUPPORT_WHATSAPP);
    if (envRaw) {
      const digits = String(envRaw).replace(/[^\d]/g, '').replace(/^00+/, '');
      if (digits.length === 9 && digits.startsWith('7')) return `967${digits}`;
      if (digits.length >= 9) return digits;
    }
  } catch {}
  return DEFAULT_SUPPORT_WHATSAPP_INTL;
}

export function buildSupportWhatsappUrl(number?: string | null, message?: string): string {
  const clean = normalizeSupportWhatsapp(number);
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${clean}${query}`;
}

export function getCachedSupportContact(): SupportContactConfig {
  const envIntl = getEnvFallbackWhatsapp();
  const fallback: SupportContactConfig = {
    whatsapp: envIntl,
    whatsapp_local: extractLocalWhatsapp(envIntl),
    support_email: DEFAULT_SUPPORT_EMAIL,
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const normalized = normalizeSupportWhatsapp(parsed?.whatsapp || parsed?.whatsapp_local);
    return {
      whatsapp: normalized,
      whatsapp_local: extractLocalWhatsapp(normalized),
      support_email: parsed?.support_email || DEFAULT_SUPPORT_EMAIL,
      updated_at: parsed?.updated_at,
    };
  } catch {
    return fallback;
  }
}

export function setCachedSupportContact(cfg: Partial<SupportContactConfig>): SupportContactConfig {
  const normalized = normalizeSupportWhatsapp(cfg.whatsapp || cfg.whatsapp_local);
  const next: SupportContactConfig = {
    whatsapp: normalized,
    whatsapp_local: extractLocalWhatsapp(normalized),
    support_email: cfg.support_email || DEFAULT_SUPPORT_EMAIL,
    updated_at: cfg.updated_at || new Date().toISOString(),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {}
  return next;
}

let inFlightPromise: Promise<SupportContactConfig> | null = null;

export async function fetchSupportContact(forceRefresh: boolean = false): Promise<SupportContactConfig> {
  if (!forceRefresh && inFlightPromise) return inFlightPromise;

  const runner = (async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/config/support_contact'));
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          return setCachedSupportContact(json.data);
        }
      }
    } catch {}
    return getCachedSupportContact();
  })();

  inFlightPromise = runner;
  try {
    return await runner;
  } finally {
    inFlightPromise = null;
  }
}

export function useSupportContact() {
  const [config, setConfig] = useState<SupportContactConfig>(() => getCachedSupportContact());

  useEffect(() => {
    let active = true;
    fetchSupportContact().then((next) => {
      if (active) setConfig(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const getWhatsappUrl = useCallback(
    (message?: string) => buildSupportWhatsappUrl(config.whatsapp, message),
    [config.whatsapp]
  );

  return {
    whatsappIntl: config.whatsapp,
    whatsappLocal: config.whatsapp_local,
    whatsappDisplay: formatSupportWhatsappDisplay(config.whatsapp),
    supportEmail: config.support_email,
    getWhatsappUrl,
    refreshSupportContact: async () => {
      const next = await fetchSupportContact(true);
      setConfig(next);
      return next;
    },
  };
}
