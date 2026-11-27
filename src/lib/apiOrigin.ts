/**
 * Resolves API endpoints cleanly across both Web (HTTP/HTTPS) and
 * packaged Expo iOS/Android WebView (file:// / asset origin).
 */
import { isMobileApp } from './mobileBridge';

export const PUBLIC_WEB_ORIGIN = 'https://lmsyemen.vercel.app';

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (typeof window !== 'undefined') {
    const isFileOrAsset = window.location.protocol === 'file:';
    if (isFileOrAsset || (isMobileApp() && window.location.hostname === 'localhost' && !window.location.port)) {
      const configuredBase =
        (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_BASE_URL) ||
        PUBLIC_WEB_ORIGIN;
      const cleanBase = String(configuredBase).replace(/\/+$/, '');
      return `${cleanBase}${normalizedPath}`;
    }
  }

  return normalizedPath;
}

export function resolvePublicLegalUrl(slug: string): string {
  const cleanSlug = slug.startsWith('/') ? slug : `/${slug}`;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return `${PUBLIC_WEB_ORIGIN}${cleanSlug}`;
  }
  return cleanSlug;
}
