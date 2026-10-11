/**
 * Academic-Year Versioning — apply migration, backfill, and roll over years.
 *
 * Usage (run on a machine where the Supabase DB host resolves):
 *   npx tsx scripts/academic-years.ts status
 *   npx tsx scripts/academic-years.ts migrate
 *   npx tsx scripts/academic-years.ts backfill --year 2026
 *   npx tsx scripts/academic-years.ts rollover --from 2026 --to 2027 [--activate]
 *   npx tsx scripts/academic-years.ts fork --slug math10p1 --year 2027 [--version v2] [--future]
 *   npx tsx scripts/academic-years.ts activate --year 2027
 *   npx tsx scripts/academic-years.ts verify --year 2026 [--year2 2027]
 *
 * Every command is idempotent except `fork`, which refuses to run twice for the
 * same (slug, year) and never deletes or rewrites existing content.
 */
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

// Resolve the repo root. Supports native ESM (`npx tsx`) as well as a bundled
// CJS build, where esbuild leaves `import.meta` empty (see the sandbox note in
// the commit message: tsx itself cannot run under the file sandbox).
const ROOT: string = (() => {
  try {
    const metaUrl = (import.meta as any)?.url;
    if (metaUrl) return path.resolve(path.dirname(fileURLToPath(metaUrl)), '..');
  } catch {
    /* import.meta unavailable (CJS bundle) */
  }
  return path.resolve(process.cwd());
})();

const MIGRATION = 'supabase/migrations/20261008000000_academic_year_versioning.sql';

function buildDbUrl(): string {
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;

  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!password) {
    throw new Error(
      'Missing SUPABASE_DB_PASSWORD (or SUPABASE_DB_URL) in .env — see CLAUDE.md "Gotchas".'
    );
  }

  // Prefer the pooler URL recorded by the Supabase CLI when available.
  let host = 'db.okpruwomwojoshrbdewg.supabase.co';
  let port = '5432';
  let user = 'postgres';
  const poolerFile = path.join(ROOT, 'supabase', '.temp', 'pooler-url');
  if (fs.existsSync(poolerFile)) {
    const raw = fs.readFileSync(poolerFile, 'utf8').trim();
    try {
      const u = new URL(raw);
      host = u.hostname;
      port = u.port || '5432';
      user = decodeURIComponent(u.username);
    } catch {
      /* fall back to direct host */
    }
  }
  return `postgresql://${user}:${encodeURIComponent(password)}@${host}:${port}/postgres`;
}

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : 'true';
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function connect(): Promise<pg.Client> {
  const client = new pg.Client({
    connectionString: buildDbUrl(),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  return client;
}

async function reloadSchemaCache(c: pg.Client) {
  await c.query("NOTIFY pgrst, 'reload schema';");
}

async function tableExists(c: pg.Client, name: string): Promise<boolean> {
  const r = await c.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [`public.${name}`]);
  return r.rows[0]?.ok === true;
}

// ─────────────────────────────────────────────────────────────────────────────
// migrate
// ─────────────────────────────────────────────────────────────────────────────
async function cmdMigrate() {
  const c = await connect();
  console.log('✅ Connected');
  const sql = fs.readFileSync(path.join(ROOT, MIGRATION), 'utf8');
  console.log(`▶ Applying ${MIGRATION} …`);
  await c.query(sql);
  await reloadSchemaCache(c);
  console.log('✅ Migration applied + schema cache reloaded');
  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// status
// ─────────────────────────────────────────────────────────────────────────────
async function cmdStatus() {
  const c = await connect();
  console.log('✅ Connected');

  const hasYears = await tableExists(c, 'academic_years');
  const hasMap = await tableExists(c, 'course_year_map');
  console.log(`\nacademic_years table : ${hasYears ? 'present' : 'MISSING'}`);
  console.log(`course_year_map table: ${hasMap ? 'present' : 'MISSING'}`);

  const col = await c.query(`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema='public' AND column_name='academic_year'
      AND table_name IN ('courses','modules','lessons','user_progress','enrollments','user_course_gamification','learning_events')
    ORDER BY table_name`);
  console.log('\nacademic_year columns:');
  for (const r of col.rows) console.log('  •', r.table_name);
  if (col.rows.length === 0) console.log('  (none)');

  if (hasYears) {
    const y = await c.query(`SELECT id, label_ar, is_active, is_archived, status FROM academic_years ORDER BY id`);
    console.log('\nacademic years:');
    for (const r of y.rows) {
      console.log(`  • ${r.id}  ${r.label_ar}  active=${r.is_active} archived=${r.is_archived} status=${r.status}`);
    }
    if (y.rows.length === 0) console.log('  (none — run backfill)');
  }

  // Content coverage — only queryable once the academic_year columns exist.
  const taggedTables = new Set(col.rows.map((r: any) => r.table_name));
  if (taggedTables.has('courses') && taggedTables.has('modules') && taggedTables.has('lessons')) {
    const cov = await c.query(`
      SELECT 'courses' AS t, COUNT(*) AS total, COUNT(academic_year) AS tagged FROM courses
      UNION ALL SELECT 'modules', COUNT(*), COUNT(academic_year) FROM modules
      UNION ALL SELECT 'lessons', COUNT(*), COUNT(academic_year) FROM lessons`);
    console.log('\ncontent year coverage:');
    for (const r of cov.rows) {
      const pct = r.total > 0 ? ((Number(r.tagged) / Number(r.total)) * 100).toFixed(1) : '0.0';
      console.log(`  • ${String(r.t).padEnd(9)} ${r.tagged}/${r.total} tagged (${pct}%)`);
    }
  } else {
    const raw = await c.query(`
      SELECT (SELECT COUNT(*) FROM courses) AS c,
             (SELECT COUNT(*) FROM modules) AS m,
             (SELECT COUNT(*) FROM lessons) AS l`);
    const r = raw.rows[0];
    console.log(`\ncontent totals (no year columns yet): courses=${r.c}, modules=${r.m}, lessons=${r.l}`);
  }

  if (hasMap) {
    const m = await c.query(`
      SELECT year_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE is_fork) AS forks
      FROM course_year_map WHERE is_current GROUP BY year_id ORDER BY year_id`);
    console.log('\ncourse_year_map (current rows):');
    for (const r of m.rows) console.log(`  • ${r.year_id}: ${r.n} courses (${r.forks} forked)`);
    if (m.rows.length === 0) console.log('  (empty)');
  }

  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// backfill — tag existing content with the origin year + map it
// ─────────────────────────────────────────────────────────────────────────────
async function cmdBackfill() {
  const year = Number(arg('year', '2026'));
  const label = arg('label', `العام الدراسي ${year}`);
  const c = await connect();
  console.log('✅ Connected');

  if (!(await tableExists(c, 'academic_years'))) {
    throw new Error('Run `migrate` first — academic_years is missing.');
  }

  await c.query('BEGIN');
  try {
    // 1. Year registry
    await c.query(`SELECT public.create_academic_year($1, $2)`, [year, label]);
    // First year ever → make it active.
    const anyActive = await c.query(`SELECT 1 FROM academic_years WHERE is_active LIMIT 1`);
    if (anyActive.rowCount === 0) {
      await c.query(`SELECT public.activate_academic_year($1)`, [year]);
      console.log(`✅ Year ${year} created and ACTIVATED (first year)`);
    } else {
      console.log(`✅ Year ${year} created (an active year already exists)`);
    }

    // 2. Tag untagged content. modules/lessons derive from their parent, but we
    //    update explicitly so nothing is left NULL.
    const cc = await c.query(
      `UPDATE courses SET academic_year = $1 WHERE academic_year IS NULL`, [year]
    );
    const mc = await c.query(
      `UPDATE modules SET academic_year = COALESCE(
         academic_year,
         (SELECT c.academic_year FROM courses c WHERE c.id = modules.course_id),
         $1) WHERE academic_year IS NULL`, [year]
    );
    const lc = await c.query(
      `UPDATE lessons SET academic_year = COALESCE(
         academic_year,
         (SELECT m.academic_year FROM modules m WHERE m.id = lessons.module_id),
         $1) WHERE academic_year IS NULL`, [year]
    );
    console.log(`✅ Tagged: ${cc.rowCount} courses, ${mc.rowCount} modules, ${lc.rowCount} lessons`);

    // 3. Progress / enrollments / gamification → current active year
    const activeRes = await c.query(`SELECT public.active_academic_year() AS y`);
    const activeYear = activeRes.rows[0].y;
    for (const t of ['user_progress', 'enrollments', 'user_course_gamification', 'learning_events']) {
      if (await tableExists(c, t)) {
        const r = await c.query(
          `UPDATE ${t} SET academic_year = $1 WHERE academic_year IS NULL`, [activeYear]
        );
        if (r.rowCount) console.log(`   ↳ ${t}: ${r.rowCount} rows tagged ${activeYear}`);
      }
    }

    // 4. Map every course into the year (reuse — no copies)
    const mapped = await c.query(`
      INSERT INTO course_year_map (year_id, course_id, course_slug, is_current, is_fork, status)
      SELECT $1, c.id, c.slug, TRUE, FALSE, 'active'
      FROM courses c
      WHERE c.slug IS NOT NULL
      ON CONFLICT (year_id, course_id) DO NOTHING
      RETURNING id`, [year]);
    console.log(`✅ course_year_map: ${mapped.rowCount} courses mapped to ${year}`);
    // Keep course_slug filled for any pre-existing rows.
    await c.query(`UPDATE course_year_map m SET course_slug = c.slug
                   FROM courses c WHERE c.id = m.course_id AND (m.course_slug IS NULL OR m.course_slug = '')`);

    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  }

  await reloadSchemaCache(c);
  console.log('✅ Backfill complete');
  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// rollover — seed a new year by REUSING current courses (no duplication)
// ─────────────────────────────────────────────────────────────────────────────
async function cmdRollover() {
  const from = Number(arg('from'));
  const to = Number(arg('to'));
  if (!from || !to) throw new Error('Usage: rollover --from 2026 --to 2027 [--activate]');
  const activate = hasFlag('activate');

  const c = await connect();
  console.log('✅ Connected');

  const before = await c.query(
    `SELECT COUNT(*) AS n FROM course_year_map WHERE year_id = $1 AND is_current`, [from]);
  console.log(`Source year ${from}: ${before.rows[0].n} current courses`);

  const r = await c.query(`SELECT public.rollover_academic_year($1, $2, NULL, $3) AS n`, [from, to, activate]);
  console.log(`✅ Year ${to} seeded with ${r.rows[0].n} reused course mappings (no copies made)`);
  if (activate) console.log(`✅ Year ${to} is now the ACTIVE year (latest = active)`);

  const after = await c.query(
    `SELECT COUNT(*) AS n, COUNT(*) FILTER (WHERE is_fork) AS f
     FROM course_year_map WHERE year_id = $1 AND is_current`, [to]);
  console.log(`Year ${to}: ${after.rows[0].n} current courses (${after.rows[0].f} forked)`);

  await reloadSchemaCache(c);
  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// fork — create a real new version of one course for a year
// ─────────────────────────────────────────────────────────────────────────────
async function cmdFork() {
  const slug = arg('slug');
  const year = Number(arg('year'));
  if (!slug || !year) throw new Error('Usage: fork --slug math10p1 --year 2027 [--version v2] [--future]');
  const version = arg('version');
  const future = hasFlag('future');

  const c = await connect();
  console.log('✅ Connected');
  console.log(`▶ Forking ${slug} → year ${year}${future ? ' (and all later years)' : ''} …`);

  const r = await c.query(
    `SELECT public.fork_course_for_year($1, $2, $3, $4, NULL) AS new_id`,
    [slug, year, version ?? null, future]
  );
  const newId = r.rows[0].new_id;
  console.log(`✅ New course version created: ${newId}`);

  const stats = await c.query(
    `SELECT
       (SELECT COUNT(*) FROM modules WHERE course_id = $1) AS units,
       (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id = m.id WHERE m.course_id = $1) AS lessons,
       (SELECT COUNT(*) FROM activities a
          JOIN lessons l ON a.parent_id = l.id
          JOIN modules m ON l.module_id = m.id
        WHERE a.parent_type='lesson' AND m.course_id = $1) AS activities`,
    [newId]
  );
  const s = stats.rows[0];
  console.log(`   copied: ${s.units} units, ${s.lessons} lessons, ${s.activities} activities`);
  console.log('   status: draft (review, then publish)');

  await reloadSchemaCache(c);
  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// activate
// ─────────────────────────────────────────────────────────────────────────────
async function cmdActivate() {
  const year = Number(arg('year'));
  if (!year) throw new Error('Usage: activate --year 2027');
  const c = await connect();
  await c.query(`SELECT public.activate_academic_year($1)`, [year]);
  console.log(`✅ Year ${year} is now ACTIVE`);
  await c.end();
}

// ─────────────────────────────────────────────────────────────────────────────
// verify — prove year isolation and mapping integrity
// ─────────────────────────────────────────────────────────────────────────────
async function cmdVerify() {
  const y1 = Number(arg('year', '2026'));
  const y2 = arg('year2') ? Number(arg('year2')) : undefined;
  const c = await connect();
  console.log('✅ Connected');

  const problems: string[] = [];

  const untagged = await c.query(`
    SELECT (SELECT COUNT(*) FROM courses WHERE academic_year IS NULL) AS c,
           (SELECT COUNT(*) FROM modules WHERE academic_year IS NULL) AS m,
           (SELECT COUNT(*) FROM lessons WHERE academic_year IS NULL) AS l`);
  const u = untagged.rows[0];
  console.log(`\nYear ${y1} coverage — untagged: courses=${u.c} modules=${u.m} lessons=${u.l}`);
  if (Number(u.c) || Number(u.m) || Number(u.l)) problems.push('untagged content rows remain');

  // Slug/year uniqueness (should be enforced by the index)
  const dup = await c.query(`
    SELECT slug, academic_year, COUNT(*) AS n FROM lessons
    GROUP BY slug, academic_year HAVING COUNT(*) > 1 LIMIT 5`);
  if (dup.rowCount) {
    problems.push(`duplicate lesson slugs within a year: ${JSON.stringify(dup.rows)}`);
  } else {
    console.log('Lesson slug uniqueness within a year: OK');
  }

  // Contradictory years (lesson year != module year)
  const contra = await c.query(`
    SELECT COUNT(*) AS n FROM lessons l JOIN modules m ON l.module_id = m.id
    WHERE l.academic_year IS DISTINCT FROM m.academic_year`);
  console.log(`Lesson/module year mismatches: ${contra.rows[0].n}`);
  if (Number(contra.rows[0].n)) problems.push('lesson/module year mismatch');

  // Orphan mappings
  const orphan = await c.query(`
    SELECT COUNT(*) AS n FROM course_year_map m
    LEFT JOIN courses c ON c.id = m.course_id WHERE c.id IS NULL`);
  console.log(`Orphan course_year_map rows: ${orphan.rows[0].n}`);
  if (Number(orphan.rows[0].n)) problems.push('orphan course_year_map rows');

  // Two current rows for the same slug in a year
  const twoCurrent = await c.query(`
    SELECT year_id, course_slug, COUNT(*) AS n FROM course_year_map
    WHERE is_current GROUP BY year_id, course_slug HAVING COUNT(*) > 1 LIMIT 5`);
  console.log(`Duplicate current rows per (year, slug): ${twoCurrent.rowCount}`);
  if (twoCurrent.rowCount) problems.push('duplicate current rows for a slug/year');

  if (y2) {
    // Per-year content fingerprints
    for (const y of [y1, y2]) {
      const f = await c.query(`
        SELECT
          (SELECT COUNT(*) FROM course_year_map WHERE year_id=$1 AND is_current) AS courses,
          (SELECT COUNT(*) FROM modules m WHERE m.course_id IN
             (SELECT course_id FROM course_year_map WHERE year_id=$1 AND is_current)) AS units,
          (SELECT COUNT(*) FROM lessons l JOIN modules m ON l.module_id=m.id WHERE m.course_id IN
             (SELECT course_id FROM course_year_map WHERE year_id=$1 AND is_current)) AS lessons`,
        [y]);
      const r = f.rows[0];
      console.log(`Year ${y}: ${r.courses} courses / ${r.units} units / ${r.lessons} lessons`);
    }

    // Shared rows are EXPECTED under the hybrid model (unchanged courses are reused).
    const shared = await c.query(`
      SELECT COUNT(*) AS n FROM (
        SELECT course_id FROM course_year_map WHERE year_id=$1 AND is_current
        INTERSECT
        SELECT course_id FROM course_year_map WHERE year_id=$2 AND is_current) x`, [y1, y2]);
    console.log(`Courses reused (shared) between ${y1} and ${y2}: ${shared.rows[0].n}`);

    // Year isolation: a forked course must not share lessons with its source year.
    const leaked = await c.query(`
      SELECT COUNT(*) AS n
      FROM course_year_map m1
      JOIN course_year_map m2 ON m2.course_slug = m1.course_slug AND m2.year_id = $2
      JOIN modules mo1 ON mo1.course_id = m1.course_id
      JOIN modules mo2 ON mo2.course_id = m2.course_id AND mo2.slug = mo1.slug
      WHERE m1.year_id = $1 AND m1.is_current AND m2.is_current
        AND m1.course_id <> m2.course_id
        AND EXISTS (SELECT 1 FROM lessons l1 JOIN lessons l2 ON l2.id = l1.id
                    WHERE l1.module_id = mo1.id AND l2.module_id = mo2.id)`, [y1, y2]);
    if (Number(leaked.rows[0].n)) {
      problems.push('forked course shares lesson rows with the other year');
    } else {
      console.log(`Fork isolation between ${y1} and ${y2}: OK (no shared lesson rows)`);
    }
  }

  console.log('\n' + (problems.length ? '❌ PROBLEMS:\n - ' + problems.join('\n - ') : '✅ All integrity checks passed'));
  await c.end();
  if (problems.length) process.exitCode = 1;
}

// ─────────────────────────────────────────────────────────────────────────────
const COMMANDS: Record<string, () => Promise<void>> = {
  migrate: cmdMigrate,
  status: cmdStatus,
  backfill: cmdBackfill,
  rollover: cmdRollover,
  fork: cmdFork,
  activate: cmdActivate,
  verify: cmdVerify,
};

async function main() {
  const cmd = process.argv[2];
  if (!cmd || !COMMANDS[cmd]) {
    console.log('Usage: npx tsx scripts/academic-years.ts <' + Object.keys(COMMANDS).join('|') + '> [options]');
    console.log('  migrate                       apply the versioning migration');
    console.log('  status                        show years, columns, coverage, mappings');
    console.log('  backfill --year 2026          tag existing content + map courses into the year');
    console.log('  rollover --from 2026 --to 2027 [--activate]');
    console.log('  fork --slug math10p1 --year 2027 [--version v2] [--future]');
    console.log('  activate --year 2027');
    console.log('  verify --year 2026 [--year2 2027]');
    process.exit(cmd ? 1 : 0);
  }
  await COMMANDS[cmd]();
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});
