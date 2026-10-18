#!/usr/bin/env node
/**
 * Discovery probe: log in, walk catalog -> course -> lesson, and dump the
 * clickable affordances at each stage so the capture script can target them
 * reliably instead of guessing selectors.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = (process.argv.find(a => a.startsWith('--base=')) || '').split('=')[1]
  || 'http://localhost:3000';
const ROLE = (process.argv.find(a => a.startsWith('--role=')) || '').split('=')[1] || 'student';
const OUT = path.resolve(__dirname, '..', 'handbook-live', 'discovery');
const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const ANON = () => (process.env.LMS_ANON_KEY || '').trim();

const ACCOUNTS = {
  student: { email: 'student11@lms.com', password: 'yasmin81' },
  teacher: { email: 'hossam@lms.com', password: 'harby2026' },
};

async function signIn(email, password) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) throw new Error(`sign-in ${r.status}`);
  return r.json();
}

async function dump(page, tag) {
  const info = await page.evaluate(() => {
    const items = [];
    document.querySelectorAll('a,button,[role="button"]').forEach(el => {
      const t = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const href = el.getAttribute('href') || '';
      const onclick = (el.getAttribute('onclick') || '').slice(0, 40);
      if (t || href) items.push({ tag: el.tagName.toLowerCase(), text: t, href, onclick });
    });
    return { url: location.href, title: document.title, items: items.slice(0, 120) };
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${tag}.json`), JSON.stringify(info, null, 2), 'utf8');
  console.log(`\n=== ${tag} :: ${info.url}`);
  info.items.forEach(i => {
    if (i.href) console.log(`  <${i.tag}> href=${i.href}  "${i.text}"`);
  });
  const noHref = info.items.filter(i => !i.href).slice(0, 25);
  console.log('  --- non-anchor controls ---');
  noHref.forEach(i => console.log(`  <${i.tag}> "${i.text}"`));
  return info;
}

(async () => {
  const acct = ACCOUNTS[ROLE];
  const session = await signIn(acct.email, acct.password);
  const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1234',
    'chrome-win64', 'chrome.exe');
  const browser = await chromium.launch({ headless: true, executablePath: exe });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([k, v]) => localStorage.setItem(k, v),
    ['sb-okpruwomwojoshrbdewg-auth-token', JSON.stringify({
      access_token: session.access_token, token_type: 'bearer',
      expires_in: session.expires_in,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: session.refresh_token, user: session.user,
    })]);
  const page = await context.newPage();
  await page.goto(`${BASE}/courses-v2?grade=10&term=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  await dump(page, `${ROLE}-1-catalog`);

  // try to open a course
  const opened = await page.evaluate(() => {
    const el = [...document.querySelectorAll('a,button,[role="button"]')]
      .find(e => (e.innerText || '').includes('استعراض المنهج'));
    if (!el) return null;
    el.scrollIntoView();
    el.click();
    return { tag: el.tagName, href: el.getAttribute('href') };
  });
  console.log('\nclicked "استعراض المنهج":', JSON.stringify(opened));
  await page.waitForTimeout(8000);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${ROLE}-2-after-course-click.png`), fullPage: true });
  await dump(page, `${ROLE}-2-course`);

  await browser.close();
})();
