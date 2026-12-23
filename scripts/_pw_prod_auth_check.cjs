const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const bad = [];
  page.on('response', r => { const u=r.url(); if (u.includes('/assets/') && (r.headers()['content-type']||'').includes('text/html')) bad.push(r.status()+' '+u.slice(-120)); });
  await page.goto('https://lms-yemen.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  console.log('bad assets:', JSON.stringify(bad));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });