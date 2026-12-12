import fs from 'node:fs';
import path from 'node:path';

const DIST = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'dist');

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (full === path.join(DIST, 'assets')) continue;
      out.push(...walk(full));
      continue;
    }
    else out.push(full);
  }
  return out;
}

const files = walk(DIST);
const html = files.filter((f) => f.endsWith('.html'));
let problems = [];

function targetExists(rawUrl) {
  const url = rawUrl.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/^</, '').replace(/>$/, '');
  const clean = url.split('#')[0].split('?')[0];
  if (!clean.startsWith('/')) return true;
  let p = path.join(DIST, decodeURIComponent(clean));
  if (clean.endsWith('/')) p = path.join(p, 'index.html');
  return fs.existsSync(p);
}

let links = 0;
for (const file of html) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(DIST, file);
  if (!src.includes('lang="ar"') || !src.includes('dir="rtl"')) problems.push(rel + ': missing lang/dir');
  if (!/<title>[^<]{5,}<\/title>/.test(src)) problems.push(rel + ': missing title');
  if (!src.includes('name="description"')) problems.push(rel + ': missing description');
  if (!/<h1[ >]/.test(src)) problems.push(rel + ': missing h1');

  for (const m of src.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const url = m[1];
    if (url.startsWith('//')) continue;
    links++;
    if (/&lt;|&gt;/.test(url)) problems.push(rel + ' -> encoded href ' + url);
    else if (!targetExists(url)) problems.push(rel + ' -> ' + url);
  }
}

const idx = JSON.parse(fs.readFileSync(path.join(DIST, 'search-index.json'), 'utf8'));
for (const e of idx) if (!targetExists(e.url)) problems.push('search-index -> ' + e.url);

console.log('html files:', html.length, '| links checked:', links, '| search entries:', idx.length);
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].slice(0, 40).join('\n') : 'ALL LINKS OK');
