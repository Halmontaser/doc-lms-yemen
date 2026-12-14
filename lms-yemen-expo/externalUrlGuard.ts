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

const SPECIAL_EXTERNAL_SCHEMES = [
  'tel:',
  'sms:',
  'mailto:',
  'whatsapp:',
  'tg:',
  'market:',
];

const SOCIAL_EXTERNAL_HOSTS = new Set([
  't.me',
  'telegram.me',
  'telegram.org',
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.com',
  'fb.me',
  'instagram.com',
  'www.instagram.com',
  'tiktok.com',
  'www.tiktok.com',
  'vm.tiktok.com',
]);

const YOUTUBE_EXTERNAL_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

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
    return host === 'lms-yemen.com' || host === 'www.lms-yemen.com' || host === 'lmsyemen.vercel.app';
  }
  return protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function isTrustedInAppNavigationUrl(rawUrl?: string | null): boolean {
  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;

  const protocol = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  if (protocol === 'https:') {
    return host === 'lms-yemen.com' || host === 'www.lms-yemen.com' || host === 'lmsyemen.vercel.app';
  }
  return protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function isSpecialExternalScheme(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  return SPECIAL_EXTERNAL_SCHEMES.some(scheme => lower.startsWith(scheme));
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

export function isExternalDocsOrStoreUrl(rawUrl?: string | null): boolean {
  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === 'docs.lms-yemen.com' || host === 'play.google.com';
}

export function isExternalSocialNavigationUrl(
  rawUrl?: string | null,
  isTopFrame = true
): boolean {
  if (isWhatsAppExternalUrl(rawUrl)) return true;

  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (SOCIAL_EXTERNAL_HOSTS.has(host)) return true;

  if (
    isTopFrame &&
    !parsed.pathname.includes('/embed/') &&
    YOUTUBE_EXTERNAL_HOSTS.has(host)
  ) {
    return true;
  }

  return false;
}

export function shouldRouteOutOfWebView(
  rawUrl?: string | null,
  isTopFrame = true
): 'allow' | 'external' | 'block' {
  if (typeof rawUrl !== 'string') return 'block';
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return 'block';
  const lower = trimmed.toLowerCase();

  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return 'block';
  }
  if (lower === 'about:blank' || lower.startsWith('file:///android_asset/web/')) {
    return 'allow';
  }
  if (isSpecialExternalScheme(trimmed)) {
    return 'external';
  }
  if (lower.startsWith('intent:')) {
    return 'block';
  }
  if (isTrustedInAppNavigationUrl(trimmed)) {
    return 'allow';
  }

  const parsed = parseSafeHttpUrl(trimmed);
  if (!parsed) return 'block';

  const isEmbedVideo =
    lower.includes('youtube.com/embed') ||
    lower.includes('youtube-nocookie.com/embed') ||
    lower.includes('player.vimeo.com');

  if (
    isEmbedVideo ||
    (!isTopFrame &&
      (lower.includes('youtube') ||
        lower.includes('youtube-nocookie') ||
        lower.includes('googlevideo.com') ||
        lower.includes('ytimg.com')))
  ) {
    return 'allow';
  }

  if (isExternalSocialNavigationUrl(trimmed, isTopFrame) || isExternalDocsOrStoreUrl(trimmed)) {
    return 'external';
  }

  // Never allow arbitrary external third-party URLs to navigate the privileged file:// top-level WebView
  if (isTopFrame) {
    return 'external';
  }

  return 'allow';
}
