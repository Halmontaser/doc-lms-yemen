const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

export const ALLOWED_EXTERNAL_PREFIXES = [
  'https://',
  'http://',
  'whatsapp:',
  'tg:',
  'mailto:',
  'tel:',
  'sms:',
  'market:',
];

const SPECIAL_EXTERNAL_SCHEMES = ['tel:', 'sms:', 'mailto:', 'whatsapp:', 'tg:', 'market:'];

const SOCIAL_EXTERNAL_HOSTS = new Set([
  't.me', 'telegram.me', 'telegram.org',
  'x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com',
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'fb.me',
  'instagram.com', 'www.instagram.com',
  'tiktok.com', 'www.tiktok.com', 'vm.tiktok.com',
]);

const YOUTUBE_EXTERNAL_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);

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

export function isTrustedInAppOrigin(rawUrl?: string | null): boolean {
  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol === 'https:') {
    return host === 'lms-yemen.com' || host === 'www.lms-yemen.com' || host === 'lmsyemen.vercel.app';
  }
  return parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function isSpecialExternalScheme(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const lower = rawUrl.trim().toLowerCase();
  return !CONTROL_CHARS_RE.test(rawUrl) && SPECIAL_EXTERNAL_SCHEMES.some((s) => lower.startsWith(s));
}

export function isAllowedExternalUrl(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  return ALLOWED_EXTERNAL_PREFIXES.some((p) => lower.startsWith(p));
}

export function isWhatsAppUrl(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (trimmed.toLowerCase().startsWith('whatsapp:')) return true;
  const parsed = parseSafeHttpUrl(trimmed);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === 'wa.me' || host === 'api.whatsapp.com';
}

export function shouldRouteOutOfWebView(rawUrl?: string | null, isTopFrame = true): 'allow' | 'external' | 'block' {
  if (typeof rawUrl !== 'string') return 'block';
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return 'block';
  const lower = trimmed.toLowerCase();

  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:') || lower.startsWith('intent:')) {
    return 'block';
  }
  if (lower === 'about:blank') return 'allow';
  if (isSpecialExternalScheme(trimmed)) return 'external';
  if (isTrustedInAppOrigin(trimmed)) return 'allow';

  const parsed = parseSafeHttpUrl(trimmed);
  if (!parsed) return 'block';

  const host = parsed.hostname.toLowerCase();
  const isEmbed =
    lower.includes('youtube.com/embed') ||
    lower.includes('youtube-nocookie.com/embed') ||
    lower.includes('player.vimeo.com') ||
    lower.includes('phet.colorado.edu') ||
    lower.includes('r2.dev');

  if (isEmbed || (!isTopFrame && (lower.includes('youtube') || lower.includes('googlevideo') || lower.includes('ytimg')))) {
    return 'allow';
  }

  if (isWhatsAppUrl(trimmed) || SOCIAL_EXTERNAL_HOSTS.has(host) || (isTopFrame && YOUTUBE_EXTERNAL_HOSTS.has(host))) {
    return 'external';
  }

  if (isTopFrame) return 'external';
  return 'allow';
}
