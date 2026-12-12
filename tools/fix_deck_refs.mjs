import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'decks');
let n = 0;
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.html')) continue;
  const p = path.join(dir, f);
  const src = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, src.replace(/\.gif/g, '.webp'), 'utf8');
  n++;
}
console.log('rewrote refs in', n, 'deck files (utf-8)');
