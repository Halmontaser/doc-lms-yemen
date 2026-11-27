import { useState, useEffect, useCallback } from 'react';
import { resolveApiUrl } from './apiOrigin';

export const DEFAULT_SUPPORT_WHATSAPP_LOCAL = '785662525';
export const DEFAULT_SUPPORT_WHATSAPP_INTL = '967785662525';
export const DEFAULT_SUPPORT_WHATSAPP_DISPLAY = '+967 785 662 525';
export const DEFAULT_SUPPORT_EMAIL = 'support@lms-yemen.com';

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
