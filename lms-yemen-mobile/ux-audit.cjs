const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto('file:///' + path.join(__dirname, 'template-preview.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.waitForSelector('.phone');

  const report = await page.evaluate(() => {
    function parseColor(str) {
      const m = str && str.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map((x) => parseFloat(x.trim()));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    function lum(c) {
      const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    }
    function composite(fg, bg) {
      const a = fg.a;
      return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
    }
    function bgFor(el) {
      let cur = el; let acc = null;
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        const c = parseColor(cs.backgroundColor);
        if (c && c.a > 0) { acc = acc ? composite(acc, c) : c; if (acc.a >= 0.99) return acc; }
        cur = cur.parentElement;
      }
      return acc || { r: 6, g: 26, b: 56, a: 1 };
    }
    function contrast(el) {
      const cs = getComputedStyle(el);
      const fg = parseColor(cs.color); if (!fg) return null;
      const bg = bgFor(el);
      const f = composite(fg, bg);
      const L1 = lum(f), L2 = lum(bg);
      const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    }
    const interactive = [];
    document.querySelectorAll('button, [onclick], a, input, textarea').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const label = (el.getAttribute('aria-label') || el.innerText || el.value || '').trim();
      interactive.push({ tag: el.tagName.toLowerCase(), cls: el.className, w: Math.round(r.width), h: Math.round(r.height), label: label.slice(0, 40), html: el.outerHTML.slice(0, 90) });
    });
    const smallTargets = interactive.filter((x) => x.w < 44 || x.h < 44);
    const smallText = [];
    document.querySelectorAll('.phone *').forEach((el) => {
      if (el.children.length > 0) return;
      const txt = (el.textContent || '').trim(); if (!txt) return;
      const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (fs < 12) smallText.push({ fs, text: txt.slice(0, 30), cls: el.className });
    });
    const lowContrast = [];
    document.querySelectorAll('.phone *').forEach((el) => {
      if (el.children.length > 0) return;
      const txt = (el.textContent || '').trim(); if (!txt) return;
      const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      const ratio = contrast(el);
      const fs = parseFloat(cs.fontSize);
      const large = fs >= 18.66 || (fs >= 14 && parseInt(cs.fontWeight) >= 700);
      if (ratio !== null && ratio < (large ? 3 : 4.5)) lowContrast.push({ ratio, fs, text: txt.slice(0, 30), cls: el.className });
    });
    const iconButtonsNoLabel = interactive.filter((x) => x.tag === 'button' && x.label.replace(/[\u2039\u203a\u25b6\u2713\u2715\u2190\u2192\s]/g, '').length === 0 && !x.label.includes('aria'));
    const root = document.getElementById('phone');
    return {
      dir: document.documentElement.dir, lang: document.documentElement.lang,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      interactiveCount: interactive.length,
      smallTargets,
      smallTextCount: smallText.length,
      smallText: smallText.slice(0, 20),
      lowContrastCount: lowContrast.length,
      lowContrast: lowContrast.slice(0, 20),
      phoneWidth: root ? Math.round(root.getBoundingClientRect().width) : 0,
      hasReducedMotion: Array.from(document.styleSheets).some((ss) => { try { return Array.from(ss.cssRules).some((r) => String(r.cssText).includes('prefers-reduced-motion')); } catch(e) { return false; } }),
      hasFocusVisible: Array.from(document.styleSheets).some((ss) => { try { return Array.from(ss.cssRules).some((r) => String(r.cssText).includes('focus-visible')); } catch(e) { return false; } }),
      hasSafeArea: Array.from(document.styleSheets).some((ss) => { try { return Array.from(ss.cssRules).some((r) => String(r.cssText).includes('safe-area-inset')); } catch(e) { return false; } }),
      headings: { h1: document.querySelectorAll('h1').length, h2: document.querySelectorAll('h2').length, h3: document.querySelectorAll('h3').length },
    };
  });
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})();
