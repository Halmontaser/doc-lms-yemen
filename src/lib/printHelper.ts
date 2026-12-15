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
const ELEMENT_MOUNT_MAX_MS = 1000;
const ELEMENT_MOUNT_MAX_FRAMES = 30;
const AFTERPRINT_FALLBACK_MS = 30000;
const INLINE_FETCH_TIMEOUT_MS = 800;
const MAX_DIRECT_INLINE_BYTES = 24 * 1024;
const MAX_RASTERIZED_LOGO_PX = 96;
const COMPACT_PRINT_CSS_MAX_BYTES = 24 * 1024;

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

async function rasterizeBlobToCompactDataUri(blob: Blob): Promise<string | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = objectUrl;
    });
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    const scale = Math.min(1, MAX_RASTERIZED_LOGO_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    const compactWebp = canvas.toDataURL('image/webp', 0.86);
    if (compactWebp && compactWebp.startsWith('data:image/webp') && compactWebp.length <= MAX_DIRECT_INLINE_BYTES) {
      return compactWebp;
    }
    const compactPng = canvas.toDataURL('image/png');
    return compactPng && compactPng.length <= MAX_DIRECT_INLINE_BYTES * 2 ? compactPng : null;
  } catch {
    return null;
  } finally {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Ignore cleanup errors
    }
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
        if (svgText.length <= MAX_DIRECT_INLINE_BYTES) {
          return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
        }
        const rasterizedSvg = await rasterizeBlobToCompactDataUri(
          new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
        );
        return rasterizedSvg || resolved;
      }
      return resolved;
    }

    if (typeof res.arrayBuffer === 'function' && typeof btoa === 'function') {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const mime = contentType || (rawSrc.toLowerCase().endsWith('.png') ? 'image/png' : 'application/octet-stream');
      if (bytes.length > MAX_DIRECT_INLINE_BYTES) {
        const rasterized = await rasterizeBlobToCompactDataUri(new Blob([bytes], { type: mime }));
        return rasterized || resolved;
      }
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      return `data:${mime};base64,${btoa(binary)}`;
    }
  } catch {
    // Offline or blocked local fetch: gracefully fall back to HTTPS asset URL
  } finally {
    if (timer) clearTimeout(timer);
  }

  return resolved;
}

const COMPACT_MOE_PRINT_CSS = `
@page { size: A4; margin: 12mm; }
html, body { direction: rtl; font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', 'Amiri', Arial, sans-serif; color: #020617; background: #ffffff; }
.hidden { display: none; }
.block { display: block; }
.inline-block { display: inline-block; }
.flex { display: flex; }
.inline-flex { display: inline-flex; }
.flex-col { flex-direction: column; }
.flex-row { flex-direction: row; }
.flex-wrap { flex-wrap: wrap; }
.flex-1 { flex: 1 1 0%; }
.shrink-0 { flex-shrink: 0; }
.items-center { align-items: center; }
.items-start { align-items: flex-start; }
.justify-between { justify-content: space-between; }
.justify-center { justify-content: center; }
.grid { display: grid; }
.grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
.grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.static { position: static; }
.relative { position: relative; }
.absolute { position: absolute; }
.inset-0 { inset: 0; }
.z-0 { z-index: 0; }
.overflow-hidden { overflow: hidden; }
.overflow-visible { overflow: visible; }
.pointer-events-none { pointer-events: none; }
.select-none { user-select: none; }
.mx-auto { margin-left: auto; margin-right: auto; }
.m-auto { margin: auto; }
.my-0\\.5 { margin-top: 2px; margin-bottom: 2px; }
.my-1\\.5 { margin-top: 6px; margin-bottom: 6px; }
.my-2 { margin-top: 8px; margin-bottom: 8px; }
.mt-0\\.5 { margin-top: 2px; }
.mt-1 { margin-top: 4px; }
.mt-2 { margin-top: 8px; }
.mt-auto { margin-top: auto; }
.mb-0\\.5 { margin-bottom: 2px; }
.mb-1 { margin-bottom: 4px; }
.mb-1\\.5 { margin-bottom: 6px; }
.p-0 { padding: 0; }
.p-1 { padding: 4px; }
.p-1\\.5 { padding: 6px; }
.p-2 { padding: 8px; }
.p-2\\.5 { padding: 10px; }
.p-3 { padding: 12px; }
.p-4 { padding: 16px; }
.p-6 { padding: 24px; }
.px-0\\.5 { padding-left: 2px; padding-right: 2px; }
.px-1 { padding-left: 4px; padding-right: 4px; }
.px-1\\.5 { padding-left: 6px; padding-right: 6px; }
.px-2 { padding-left: 8px; padding-right: 8px; }
.px-3 { padding-left: 12px; padding-right: 12px; }
.py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
.py-1 { padding-top: 4px; padding-bottom: 4px; }
.py-1\\.5 { padding-top: 6px; padding-bottom: 6px; }
.py-2 { padding-top: 8px; padding-bottom: 8px; }
.pt-0\\.5 { padding-top: 2px; }
.pt-1 { padding-top: 4px; }
.pt-1\\.5 { padding-top: 6px; }
.pt-2 { padding-top: 8px; }
.pt-6 { padding-top: 24px; }
.pb-0\\.5 { padding-bottom: 2px; }
.pb-1 { padding-bottom: 4px; }
.pb-2 { padding-bottom: 8px; }
.pb-3 { padding-bottom: 12px; }
.pr-1 { padding-right: 4px; }
.pr-1\\.5 { padding-right: 6px; }
.pr-2 { padding-right: 8px; }
.pr-4 { padding-right: 16px; }
.gap-0\\.5 { gap: 2px; }
.gap-1 { gap: 4px; }
.gap-1\\.5 { gap: 6px; }
.gap-2 { gap: 8px; }
.gap-2\\.5 { gap: 10px; }
.gap-3 { gap: 12px; }
.gap-4 { gap: 16px; }
.gap-6 { gap: 24px; }
.space-y-0\\.5 > * + * { margin-top: 2px; }
.space-y-1 > * + * { margin-top: 4px; }
.space-y-1\\.5 > * + * { margin-top: 6px; }
.space-y-2 > * + * { margin-top: 8px; }
.space-y-3 > * + * { margin-top: 12px; }
.space-y-4 > * + * { margin-top: 16px; }
.w-full { width: 100%; }
.w-auto { width: auto; }
.w-1\\/4 { width: 25%; }
.w-1\\/3 { width: 33.3333%; }
.w-1\\/2 { width: 50%; }
.w-3\\.5 { width: 14px; }
.w-4 { width: 16px; }
.w-9 { width: 36px; }
.w-10 { width: 40px; }
.w-20 { width: 80px; }
.w-24 { width: 96px; }
.w-28 { width: 112px; }
.w-64 { width: 256px; }
.w-80 { width: 320px; }
.max-w-\\[210mm\\] { max-width: 210mm; }
.max-w-\\[60px\\] { max-width: 60px; }
.min-h-\\[45px\\] { min-height: 45px; }
.min-h-\\[272mm\\] { min-height: 272mm; }
.h-3\\.5 { height: 14px; }
.h-4 { height: 16px; }
.h-9 { height: 36px; }
.h-64 { height: 256px; }
.h-80 { height: 320px; }
.font-serif { font-family: 'Amiri', 'Cairo', 'Tajawal', Georgia, serif; }
.font-sans { font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', Arial, sans-serif; }
.font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.font-medium { font-weight: 500; }
.font-semibold { font-weight: 600; }
.font-bold { font-weight: 700; }
.font-black { font-weight: 900; }
.italic { font-style: italic; }
.text-right { text-align: right; }
.text-center { text-align: center; }
.text-left { text-align: left; }
.leading-tight { line-height: 1.25; }
.leading-snug { line-height: 1.375; }
.leading-relaxed { line-height: 1.625; }
.leading-3 { line-height: 12px; }
.tracking-wide { letter-spacing: 0.025em; }
.tracking-wider { letter-spacing: 0.05em; }
.text-\\[8\\.5px\\] { font-size: 8.5px; }
.text-\\[9px\\] { font-size: 9px; }
.text-\\[9\\.5px\\] { font-size: 9.5px; }
.text-\\[10px\\] { font-size: 10px; }
.text-\\[11px\\] { font-size: 11px; }
.text-xs { font-size: 12px; line-height: 16px; }
.text-sm { font-size: 14px; line-height: 20px; }
.text-base { font-size: 16px; line-height: 24px; }
.text-lg { font-size: 18px; line-height: 26px; }
.list-decimal { list-style-type: decimal; }
.list-disc { list-style-type: disc; }
.list-inside { list-style-position: inside; }
.bg-white { background-color: #ffffff; }
.bg-slate-50 { background-color: #f8fafc; }
.bg-slate-50\\/60 { background-color: rgba(248, 250, 252, 0.6); }
.bg-slate-100 { background-color: #f1f5f9; }
.bg-emerald-50 { background-color: #ecfdf5; }
.bg-emerald-50\\/40 { background-color: rgba(236, 253, 245, 0.4); }
.bg-emerald-50\\/60 { background-color: rgba(236, 253, 245, 0.6); }
.bg-amber-50 { background-color: #fffbeb; }
.bg-cyan-50 { background-color: #ecfeff; }
.text-black { color: #000000; }
.text-slate-950 { color: #020617; }
.text-slate-900 { color: #0f172a; }
.text-slate-800 { color: #1e293b; }
.text-slate-700 { color: #334155; }
.text-slate-600 { color: #475569; }
.text-slate-500 { color: #64748b; }
.text-slate-400 { color: #94a3b8; }
.text-emerald-950 { color: #022c22; }
.text-emerald-900 { color: #064e3b; }
.text-emerald-800 { color: #065f46; }
.text-emerald-700 { color: #047857; }
.text-blue-600 { color: #2563eb; }
.text-red-700 { color: #b91c1c; }
.text-amber-700 { color: #b45309; }
.border { border-width: 1px; border-style: solid; }
.border-2 { border-width: 2px; border-style: solid; }
.border-t { border-top-width: 1px; border-top-style: solid; }
.border-t-2 { border-top-width: 2px; border-top-style: solid; }
.border-b { border-bottom-width: 1px; border-bottom-style: solid; }
.border-b-2 { border-bottom-width: 2px; border-bottom-style: solid; }
.border-l { border-left-width: 1px; border-left-style: solid; }
.border-r { border-right-width: 1px; border-right-style: solid; }
.border-y { border-top-width: 1px; border-bottom-width: 1px; border-top-style: solid; border-bottom-style: solid; }
.border-dashed { border-style: dashed; }
.border-collapse { border-collapse: collapse; }
.border-slate-950 { border-color: #020617; }
.border-slate-900 { border-color: #0f172a; }
.border-slate-800 { border-color: #1e293b; }
.border-slate-700 { border-color: #334155; }
.border-slate-400 { border-color: #94a3b8; }
.border-slate-300 { border-color: #cbd5e1; }
.border-slate-200 { border-color: #e2e8f0; }
.border-emerald-950 { border-color: #022c22; }
.border-emerald-900\\/30 { border-color: rgba(6, 78, 59, 0.3); }
.border-emerald-900\\/40 { border-color: rgba(6, 78, 59, 0.4); }
.border-emerald-800\\/80 { border-color: rgba(6, 95, 70, 0.8); }
.rounded { border-radius: 4px; }
.rounded-none { border-radius: 0; }
.rounded-lg { border-radius: 8px; }
.rounded-xl { border-radius: 12px; }
.rounded-2xl { border-radius: 16px; }
.rounded-full { border-radius: 9999px; }
.shadow-none { box-shadow: none; }
.shadow-xs { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05); }
.divide-y > * + * { border-top: 1px solid #e2e8f0; }
.opacity-\\[0\\.035\\] { opacity: 0.035; }
.-rotate-12 { transform: rotate(-12deg); }
.grayscale { filter: grayscale(100%); }
.object-contain { object-fit: contain; }
.break-inside-avoid { page-break-inside: avoid; break-inside: avoid; }
.break-after-page { page-break-after: always; break-after: page; }
.page-break-before { page-break-before: always; break-before: page; }
`;

function extractSelectiveMoePrintRules(maxExtraBytes: number): string {
  if (typeof document === 'undefined' || maxExtraBytes <= 0) return '';
  const extracted: string[] = [];
  let currentBytes = 0;

  const appendIfFits = (ruleText: string) => {
    if (!ruleText) return;
    if (currentBytes + ruleText.length + 1 > maxExtraBytes) return;
    extracted.push(ruleText);
    currentBytes += ruleText.length + 1;
  };

  try {
    const sheets = Array.from((document as any).styleSheets || []) as CSSStyleSheet[];
    for (const sheet of sheets) {
      try {
        if (!sheet?.cssRules) continue;
        for (let i = 0; i < sheet.cssRules.length; i++) {
          const cssText = sheet.cssRules[i]?.cssText || '';
          if (!cssText) continue;
          const isPrintMedia = cssText.startsWith('@media print');
          const isMoeSelector = cssText.includes('.moe-') || cssText.includes('#moe-printable');
          if (isPrintMedia || isMoeSelector) {
            appendIfFits(cssText);
          }
        }
      } catch {
        // Cross-origin stylesheet cannot be read via cssRules; skip safely
      }
    }
  } catch {
    // Ignore
  }

  return extracted.join('\n');
}

/**
 * Builds a compact (< 25 KB), self-contained A4 RTL print stylesheet for native WebView / Expo Print,
 * avoiding the ~612 KB full Tailwind bundle over Android Binder/WebView IPC.
 */
export function buildCompactPrintStyles(): string {
  const base = COMPACT_MOE_PRINT_CSS.trim();
  const remainingBudget = Math.max(0, COMPACT_PRINT_CSS_MAX_BYTES - base.length - 16);
  const selectiveRules = extractSelectiveMoePrintRules(remainingBudget);
  return selectiveRules ? `${base}\n${selectiveRules}` : base;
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

  // Rewrite / inline images (deduplicated per src so logos are fetched/rasterized once)
  try {
    const imgs = Array.from(clone.querySelectorAll('img') || []) as HTMLImageElement[];
    const srcCache = new Map<string, Promise<string>>();
    await Promise.all(
      imgs.map(async (img) => {
        const rawSrc = img.getAttribute?.('src');
        if (!rawSrc) return;
        let pending = srcCache.get(rawSrc);
        if (!pending) {
          pending = tryInlineAssetAsDataUri(rawSrc);
          srcCache.set(rawSrc, pending);
        }
        const resolved = await pending;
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

  const pageStyles = buildCompactPrintStyles();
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
