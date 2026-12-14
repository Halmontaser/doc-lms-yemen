/**
 * Unified MoE Official A4 Print Helper
 * - Desktop / Mobile Web: waits for lazy portal + fonts + images, attaches bodyClass,
 *   calls window.print(), and cleans up reliably on 'afterprint' (with 30s safety fallback).
 * - Android Expo WebView: clones printable node, strips .no-print, rewrites/inlines assets
 *   for isolated print WebView, injects A4 RTL stylesheet, and dispatches PRINT_HTML.
 */

import { PRODUCTION_ORIGIN, toSafeAssetUrl } from './apiConfig';
import { isMobileApp, requestNativePrint } from './mobileBridge';

export interface PrintMoeDocumentOptions {
  elementId: string;
  title: string;
  bodyClass?: string;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
}

const FONT_AND_IMAGE_TIMEOUT_MS = 1500;
const ELEMENT_MOUNT_MAX_MS = 400;
const ELEMENT_MOUNT_MAX_FRAMES = 4;
const AFTERPRINT_FALLBACK_MS = 30000;
const INLINE_FETCH_TIMEOUT_MS = 800;

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolvePrintableAssetUrl(rawPath: string): string {
  if (!rawPath) return '';
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('file:///')) {
    const fileMatch = trimmed.match(/file:\/\/\/(?:android_asset\/web\/)?(.+)$/i);
    if (fileMatch && fileMatch[1]) {
      return `${PRODUCTION_ORIGIN}/${fileMatch[1].replace(/^\/+/, '')}`;
    }
  }

  const safe = toSafeAssetUrl(trimmed);
  if (safe.startsWith('http://') || safe.startsWith('https://') || safe.startsWith('data:')) {
    return safe;
  }
  const cleanRel = safe.replace(/^\.\//, '').replace(/^\/+/, '');
  return `${PRODUCTION_ORIGIN}/${cleanRel}`;
}

function nextAnimationTick(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

async function waitForElement(elementId: string): Promise<HTMLElement | null> {
  if (typeof document === 'undefined') return null;
  const existing = document.getElementById(elementId);
  if (existing) return existing;

  const startedAt = Date.now();
  for (let frame = 0; frame < ELEMENT_MOUNT_MAX_FRAMES; frame++) {
    if (Date.now() - startedAt >= ELEMENT_MOUNT_MAX_MS) break;
    await nextAnimationTick();
    const found = document.getElementById(elementId);
    if (found) return found;
  }
  return document.getElementById(elementId);
}

async function waitForFontsAndImages(root: HTMLElement): Promise<void> {
  const tasks: Promise<void>[] = [];

  try {
    const fontsReady = (document as any)?.fonts?.ready;
    if (fontsReady && typeof fontsReady.then === 'function') {
      tasks.push(
        Promise.race([
          fontsReady.then(() => undefined).catch(() => undefined),
          new Promise<void>((resolve) => setTimeout(resolve, FONT_AND_IMAGE_TIMEOUT_MS)),
        ])
      );
    }
  } catch {
    // Ignore unsupported FontFaceSet implementations
  }

  try {
    const images = Array.from(root.querySelectorAll('img') || []) as HTMLImageElement[];
    const pendingImages = images.filter((img) => img && img.complete === false);
    if (pendingImages.length > 0) {
      const imagesPromise = Promise.all(
        pendingImages.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (typeof img.addEventListener !== 'function') {
                resolve();
                return;
              }
              const done = () => {
                img.removeEventListener?.('load', done);
                img.removeEventListener?.('error', done);
                resolve();
              };
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
            })
        )
      ).then(() => undefined);

      tasks.push(
        Promise.race([
          imagesPromise,
          new Promise<void>((resolve) => setTimeout(resolve, FONT_AND_IMAGE_TIMEOUT_MS)),
        ])
      );
    }
  } catch {
    // Ignore non-standard DOM query failures
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

async function tryInlineAssetAsDataUri(rawSrc: string): Promise<string> {
  const resolved = resolvePrintableAssetUrl(rawSrc);
  if (!rawSrc || rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')) {
    return rawSrc;
  }

  const isLocalOrBundled =
    rawSrc.startsWith('/') ||
    rawSrc.startsWith('./') ||
    resolved.startsWith(PRODUCTION_ORIGIN);

  if (!isLocalOrBundled || typeof fetch !== 'function') {
    return resolved;
  }

  const isFileShell =
    typeof window !== 'undefined' && window.location?.protocol === 'file:';
  const fetchTarget = isFileShell
    ? rawSrc.startsWith('./')
      ? rawSrc
      : rawSrc.startsWith('/')
      ? `.${rawSrc}`
      : toSafeAssetUrl(rawSrc)
    : toSafeAssetUrl(rawSrc);
  if (!fetchTarget) return resolved;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), INLINE_FETCH_TIMEOUT_MS) : null;

  try {
    const res = await fetch(fetchTarget, controller ? { signal: controller.signal } : undefined);
    if (!res || !res.ok) return resolved;
    const contentType = (res.headers?.get('content-type') || '').toLowerCase();

    if (rawSrc.toLowerCase().endsWith('.svg') || contentType.includes('svg')) {
      const svgText = await res.text();
      if (svgText && svgText.includes('<svg')) {
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
      }
      return resolved;
    }

    if (typeof res.arrayBuffer === 'function' && typeof btoa === 'function') {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const mime = contentType || (rawSrc.toLowerCase().endsWith('.png') ? 'image/png' : 'application/octet-stream');
      return `data:${mime};base64,${btoa(binary)}`;
    }
  } catch {
    // Offline or blocked local fetch: gracefully fall back to HTTPS asset URL
  } finally {
    if (timer) clearTimeout(timer);
  }

  return resolved;
}

function collectDocumentStyles(): string {
  if (typeof document === 'undefined') return '';
  const chunks: string[] = [];

  try {
    const styleTags = Array.from(document.querySelectorAll('style') || []);
    for (const tag of styleTags) {
      if (tag?.textContent) {
        chunks.push(tag.textContent);
      }
    }
  } catch {
    // Ignore
  }

  try {
    const sheets = Array.from((document as any).styleSheets || []) as CSSStyleSheet[];
    for (const sheet of sheets) {
      try {
        if (!sheet?.cssRules) continue;
        const rules: string[] = [];
        for (let i = 0; i < sheet.cssRules.length; i++) {
          rules.push(sheet.cssRules[i].cssText);
        }
        if (rules.length > 0) {
          chunks.push(rules.join('\n'));
        }
      } catch {
        // Cross-origin stylesheet cannot be read via cssRules; skip safely
      }
    }
  } catch {
    // Ignore
  }

  return chunks.join('\n');
}

const MOE_NATIVE_PRINT_BASE_CSS = `
@page {
  size: A4 portrait;
  margin: 6mm 8mm;
}
*, *::before, *::after {
  box-sizing: border-box;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  margin: 0 !important;
  padding: 0 !important;
  background: #ffffff !important;
  color: #0f172a !important;
  direction: rtl;
  font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', 'Amiri', Arial, sans-serif;
}
.no-print, .print\\:hidden {
  display: none !important;
}
.hidden.print\\:block, [id^="moe-printable"] {
  display: block !important;
  position: static !important;
  width: 100% !important;
  max-width: 100% !important;
  background: #ffffff !important;
  color: #020617 !important;
  overflow: visible !important;
}
.moe-page-container {
  min-height: 272mm !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
  background: #ffffff !important;
}
.moe-question-block {
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}
.moe-printable-footer {
  margin-top: auto !important;
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}
table {
  width: 100%;
  border-collapse: collapse;
}
img {
  max-width: 100%;
}
`;

async function buildStandaloneNativeHtml(element: HTMLElement, title: string): Promise<string> {
  const clone = element.cloneNode(true) as HTMLElement;

  try {
    clone.classList?.remove('hidden');
    if (clone.style) {
      clone.style.display = 'block';
      clone.style.position = 'static';
    }
  } catch {
    // Ignore
  }

  // Strip .no-print / .print:hidden elements
  try {
    const noPrintNodes = Array.from(clone.querySelectorAll('.no-print, .print\\:hidden') || []);
    for (const node of noPrintNodes) {
      node.remove?.();
    }
  } catch {
    // Ignore
  }

  // Rewrite / inline images
  try {
    const imgs = Array.from(clone.querySelectorAll('img') || []) as HTMLImageElement[];
    await Promise.all(
      imgs.map(async (img) => {
        const rawSrc = img.getAttribute?.('src');
        if (!rawSrc) return;
        const resolved = await tryInlineAssetAsDataUri(rawSrc);
        if (resolved) {
          img.setAttribute?.('src', resolved);
        }
      })
    );
  } catch {
    // Ignore
  }

  // Rewrite <link> tags inside clone
  try {
    const links = Array.from(clone.querySelectorAll('link') || []) as HTMLLinkElement[];
    for (const link of links) {
      const rawHref = link.getAttribute?.('href');
      if (rawHref) {
        link.setAttribute?.('href', resolvePrintableAssetUrl(rawHref));
      }
    }
  } catch {
    // Ignore
  }

  const pageStyles = collectDocumentStyles();
  const safeTitle = escapeHtml(title || 'وثيقة وزارة التربية والتعليم');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>${pageStyles}</style>
  <style>${MOE_NATIVE_PRINT_BASE_CSS}</style>
</head>
<body dir="rtl">
  ${clone.outerHTML}
</body>
</html>`;
}

export async function printMoeDocument({
  elementId,
  title,
  bodyClass,
  onBeforePrint,
  onAfterPrint,
}: PrintMoeDocumentOptions): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  const element = await waitForElement(elementId);
  if (!element) {
    return false;
  }

  await waitForFontsAndImages(element);

  if (isMobileApp()) {
    onBeforePrint?.();
    const fullHtml = await buildStandaloneNativeHtml(element, title);
    const sent = requestNativePrint(fullHtml, title);
    onAfterPrint?.();
    return sent;
  }

  // Web browser print path
  if (bodyClass && document.body?.classList) {
    document.body.classList.add(bodyClass);
  }

  let cleanedUp = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (typeof window.removeEventListener === 'function') {
      window.removeEventListener('afterprint', cleanup);
    }
    if (bodyClass && document.body?.classList) {
      document.body.classList.remove(bodyClass);
    }
    onAfterPrint?.();
  };

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('afterprint', cleanup, { once: true });
  }
  fallbackTimer = setTimeout(cleanup, AFTERPRINT_FALLBACK_MS);

  try {
    onBeforePrint?.();
    if (typeof window.print === 'function') {
      window.print();
    }
    return true;
  } catch (err) {
    cleanup();
    console.warn('[PrintHelper] window.print failed:', err);
    return false;
  }
}
