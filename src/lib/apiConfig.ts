/**
 * Safe Origin, API, and Asset URL Resolvers.
 * Guarantees that the web application on https://lms-yemen.com runs 100% untouched,
 * while mobile clients (under file:// or LMSYemenApp WebView) safely resolve
 * root-relative paths to the production authority rather than nonexistent local paths.
 */

import { isMobileApp } from './mobileBridge';

export const PRODUCTION_ORIGIN = 'https://lms-yemen.com';

/**
 * Returns a guaranteed valid HTTP/HTTPS origin.
 * In standard web browsers, returns window.location.origin.
 * In Android WebView (where window.location.origin is literally 'null', '', or 'file://'),
 * falls back safely to 'https://lms-yemen.com'.
 */
export function getAppOrigin(): string {
  if (typeof window === 'undefined') return PRODUCTION_ORIGIN;
  const origin = window.location?.origin;
  if (!origin || origin === 'null' || origin.startsWith('file:') || origin === 'undefined') {
    return PRODUCTION_ORIGIN;
  }
  return origin;
}

/**
 * Checks whether the current runtime is running under the local file:// protocol
 * (e.g. Android WebView file:///android_asset/web/index.html).
 */
export function isFileProtocol(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location?.protocol === 'file:';
}

/**
 * Converts a root-relative API path (e.g. '/api/academic-years') into a safe URL.
 * - On web (https://lms-yemen.com or localhost): returns path untouched.
 * - On Android WebView (file:// protocol or mobile container): prefixes with production authority.
 */
export function toApiUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // In mobile client or file:// protocol, prefix remote origin so Android Chromium
  // doesn't search device filesystem file:///api/...
  if (isFileProtocol() || (isMobileApp() && !(window.location?.origin || '').startsWith('http'))) {
    return `${PRODUCTION_ORIGIN}${normalizedPath}`;
  }

  return normalizedPath;
}

const BUNDLED_LOCAL_ASSETS = new Set([
  '/logo.png',
  '/logo.svg',
  '/logo.webp',
  '/moe-yemen-logo.png',
  '/yemen-emblem.svg',
  '/almotahib-logo.png',
  '/engyup-logo.png',
]);

/**
 * Converts an asset path (e.g. '/courses_data.csv' or '/logo.png') into a safe URL.
 * - On web: returns path untouched.
 * - On Android WebView under file://: bundled shell assets (logos/emblems) resolve
 *   locally as './<asset>' for instant offline rendering; data assets resolve to HTTPS origin.
 */
export function toSafeAssetUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('./') || path.startsWith('data:')) {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (isFileProtocol()) {
    if (BUNDLED_LOCAL_ASSETS.has(normalizedPath)) {
      return `.${normalizedPath}`;
    }
    return `${PRODUCTION_ORIGIN}${normalizedPath}`;
  }

  return normalizedPath;
}

/**
 * Returns a clean, router-friendly path for redirects.
 * In browser: pathname + search.
 * In Android WebView (under file:// + HashRouter): extracts the actual active route from hash.
 */
export function getSafeCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  if (window.location.protocol === 'file:' && window.location.hash) {
    const cleanHash = window.location.hash.replace(/^#/, '');
    return cleanHash || '/';
  }
  return window.location.pathname + window.location.search;
}
