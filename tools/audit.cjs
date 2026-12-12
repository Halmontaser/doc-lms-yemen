/* Site audit: cold-load weight, accessibility heuristics, SEO. Usage: node tools/audit.cjs [baseUrl] */
'use strict';
const path = require('path');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  ({ chromium } = require(path.join(__dirname, '..', '..', '..', 'node_modules', 'playwright')));
}

const BASE = process.argv[2] || 'http://127.0.0.1:4400';
const PAGES = ['/', '/docs/overview/', '/tutorials/student/', '/lab/features/', '/tutorials/teacher/'];

function auditInPage() {
  function parseColor(c) {
    if (!c) return { r: 255, g: 255, b: 255, a: 1 };
    if (c.indexOf('color(srgb') === 0) {
      const n = (c.match(/[\d.]+/g) || []).map(Number);
      return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n[3] === undefined ? 1 : n[3] };
    }
    const n = (c.match(/[\d.]+/g) || []).map(Number);
    if (!n.length) return { r: 255, g: 255, b: 255, a: 1 };
    return { r: n[0], g: n[1], b: n[2], a: n[3] === undefined ? 1 : n[3] };
  }
  function effectiveBg(el) {
    const layers = [];
    let node = el;
    while (node && node !== document.documentElement) {
      const c = parseColor(getComputedStyle(node).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a === 1) break;
      node = node.parentElement;
    }
    let bg = parseColor(getComputedStyle(document.body).backgroundColor);
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      bg = { r: l.r * l.a + bg.r * (1 - l.a), g: l.g * l.a + bg.g * (1 - l.a), b: l.b * l.a + bg.b * (1 - l.a), a: 1 };
    }
    return bg;
  }
  function lum(c) {
    const f = [c.r, c.g, c.b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  }
  function ratio(fg, bg) {
    const a = lum(fg), b = lum(bg);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  const out = { noAlt: 0, headingJumps: 0, dupIds: 0, unnamed: 0, lowContrast: [], jsonld: 0, lazy: 0, images: 0 };
  document.querySelectorAll('img').forEach((i) => {
    out.images++;
    if (!i.hasAttribute('alt')) out.noAlt++;
    if (i.getAttribute('loading') === 'lazy') out.lazy++;
  });
  const levels = Array.from(document.querySelectorAll('h1,h2,h3,h4')).map((h) => +h.tagName[1]);
  for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) out.headingJumps++;
  const ids = {};
  document.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; });
  Object.keys(ids).forEach((k) => { if (ids[k] > 1) out.dupIds++; });
  document.querySelectorAll('a,button').forEach((e) => {
    const name = (e.textContent || '').trim() || e.getAttribute('aria-label') || '';
    if (!name) out.unnamed++;
  });
  ['.prose p', '.prose li', '.card__desc', '.sidebar__link', '.sidebar__link.is-active', '.site-footer span',
   '.page-head p', '.page-meta', '.tour__text', '.quiz__q h4', '.breadcrumbs', '.toc__list a'].forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const value = ratio(parseColor(getComputedStyle(el).color), effectiveBg(el));
    if (value < 4.5) out.lowContrast.push(sel + ' ' + value.toFixed(1) + ':1');
  });
  out.jsonld = document.querySelectorAll('script[type="application/ld+json"]').length;
  return out;
}

(async () => {
  const browser = await chromium.launch();
  for (const route of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    let transfer = 0;
    page.on('response', async (r) => { try { transfer += (await r.body()).length; } catch (e) {} });
    const started = Date.now();
    await page.goto(BASE + route, { waitUntil: 'load' });
    const loadMs = Date.now() - started;
    const r = await page.evaluate(auditInPage);
    console.log(
      route.padEnd(21),
      'load ' + String(loadMs).padStart(4) + 'ms',
      '| ' + String(Math.round(transfer / 1024)).padStart(4) + 'KB',
      '| alt-missing ' + r.noAlt,
      '| h-jumps ' + r.headingJumps,
      '| unnamed ' + r.unnamed,
      '| lazy ' + r.lazy + '/' + r.images,
      '| jsonld ' + r.jsonld,
      '| low-contrast ' + (r.lowContrast.length ? r.lowContrast.join(', ') : 'none')
    );
    await ctx.close();
  }

  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, serviceWorkers: 'block' });
  const mobile = await mctx.newPage();
  await mobile.goto(BASE + '/', { waitUntil: 'networkidle' });
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth);
  const targets = await mobile.evaluate(() =>
    Array.from(document.querySelectorAll('button, a.icon-btn, .btn'))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width && r.height && (r.width < 40 || r.height < 40)).length
  );
  console.log('mobile 390px  scrollWidth ' + overflow + ' | controls under 40px: ' + targets);
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
