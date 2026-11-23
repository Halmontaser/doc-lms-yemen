// Rename English course slugs eng1p1..eng6p1 -> eng..eng (match metadata subject codes),
// cascading to module + lesson slugs. Dry-run with DRY_RUN=1.
const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const DRY_RUN = process.env.DRY_RUN === '1';

async function rest(method, p, body) {
  const res = await fetch(SUPABASE_URL + '/rest/v1' + p, {
    method,
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${p} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function runWithConcurrency(tasks, limit = 25) {
  const results = [];
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const i = cursor++;
      try { results[i] = await tasks[i](); } catch (e) { results[i] = e; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

async function main() {
  const courses = await rest('GET', '/courses?select=id,slug,grade&slug=like.eng*&limit=50');
  console.log('English courses found:', courses.length, '\n');

  const ops = [];

  for (const c of courses) {
    const grade = Number(c.grade);
    if (!grade || grade < 7 || grade > 12) {
      console.log(`  SKIP ${c.slug} (grade=${c.grade})`);
      continue;
    }
    const newSlug = `en${grade}p1`;
    const oldSlug = c.slug;
    if (oldSlug === newSlug) continue;

    console.log(`  ${oldSlug} -> ${newSlug} (grade ${grade})`);

    ops.push({ method: 'PATCH', path: `/courses?id=eq.${c.id}`, body: { slug: newSlug } });

    const modules = await rest('GET', `/modules?select=id,slug&course_id=eq.${c.id}`);
    for (const m of modules) {
      const newMod = m.slug.startsWith(oldSlug) ? newSlug + m.slug.slice(oldSlug.length) : m.slug;
      if (newMod !== m.slug) {
        ops.push({ method: 'PATCH', path: `/modules?id=eq.${m.id}`, body: { slug: newMod } });
      }
    }

    const modIds = modules.map((m) => m.id);
    if (modIds.length) {
      const lessons = await rest('GET', `/lessons?select=id,slug&module_id=in.(${modIds.join(',')})&limit=1000`);
      for (const l of lessons) {
        const newLes = l.slug.startsWith(oldSlug) ? newSlug + l.slug.slice(oldSlug.length) : l.slug;
        if (newLes !== l.slug) {
          ops.push({ method: 'PATCH', path: `/lessons?id=eq.${l.id}`, body: { slug: newLes } });
        }
      }
    }
  }

  console.log(`\nTotal write ops: ${ops.length}`);
  if (DRY_RUN) {
    console.log('[DRY RUN — no changes written]');
    return;
  }
  const results = await runWithConcurrency(ops.map((o) => () => rest(o.method, o.path, o.body)), 25);
  const errors = results.filter((r) => r instanceof Error);
  console.log(`Done. ${results.length} ops, ${errors.length} errors.`);
  if (errors.length) console.log('First error:', errors[0].message);
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
