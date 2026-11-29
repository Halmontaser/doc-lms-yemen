const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

export const ALLOWED_EXTERNAL_PREFIXES = [
  'https://',
  'http://',
  'whatsapp:',
  'tg:',
  'mailto:',
  'tel:',
  'sms:',
];

function parseSafeHttpUrl(rawUrl?: string | null): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isTrustedWebMessageOrigin(rawOriginUrl?: string | null): boolean {
  if (typeof rawOriginUrl !== 'string') return false;
  const trimmed = rawOriginUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;

  if (trimmed.startsWith('file:///android_asset/') && !trimmed.includes('..')) {
    return true;
  }

  const parsed = parseSafeHttpUrl(trimmed);
  if (!parsed) return false;

  const protocol = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  if (protocol === 'https:') {
    return host === 'lms-yemen.com' || host === 'lmsyemen.vercel.app';
  }
  return protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function isTrustedInAppNavigationUrl(rawUrl?: string | null): boolean {
  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;

  const protocol = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  if (protocol === 'https:') {
    return (
      host === 'lms-yemen.com' ||
      host === 'lmsyemen.vercel.app' ||
      host === 'courseviewer.lms-yemen.com' ||
      (host.endsWith('.pages.dev') && host.length > '.pages.dev'.length)
    );
  }
  return protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function isAllowedExternalUrl(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  return ALLOWED_EXTERNAL_PREFIXES.some(prefix => lower.startsWith(prefix));
}

export function isWhatsAppExternalUrl(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;
  if (trimmed.toLowerCase().startsWith('whatsapp:')) return true;

  const parsed = parseSafeHttpUrl(trimmed);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === 'wa.me' || host === 'api.whatsapp.com';
}

export function isExternalSocialNavigationUrl(
  rawUrl?: string | null,
  isTopFrame = true
): boolean {
  if (isWhatsAppExternalUrl(rawUrl)) return true;

  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 't.me' || host === 'telegram.me') return true;

  if (
    isTopFrame &&
    !parsed.pathname.includes('/embed/') &&
    (host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be')
  ) {
    return true;
  }

  return false;
}
