// Seed the simulations catalog from simulations-seed.json (PhET ar/en merged).
// Also applies the simulations migration first (CREATE TABLE IF NOT EXISTS).
// Usage: npx tsx scripts/seed-simulations.ts
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const DB_URL =
  process.env.SUPABASE_DB_URL ||
  'postgresql://postgres.okpruwomwojoshrbdewg:nEmTgBUGOmY6Fizm@aws-0-us-west-1.pooler.supabase.com:6543/postgres';

async function main() {
  const client = new pg.Client({ connectionString: DB_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log('✅ Connected to Supabase DB');

  // 1. Apply migration (idempotent)
  const migration = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20260830000000_add_simulations.sql'),
    'utf8'
  );
  await client.query(migration);
  console.log('✅ Migration applied (simulations + lesson_simulations)');

  // 2. Seed simulations
  const sims = JSON.parse(fs.readFileSync(path.join(ROOT, 'simulations-seed.json'), 'utf8'));
  let inserted = 0;
  for (const s of sims) {
    await client.query(
      `INSERT INTO simulations
         (sim_key, source, title, description, subject, grade_low, grade_high, url, doc_url, learning_goals)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (sim_key) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         subject = EXCLUDED.subject,
         grade_low = EXCLUDED.grade_low,
         grade_high = EXCLUDED.grade_high,
         url = EXCLUDED.url,
         doc_url = EXCLUDED.doc_url,
         learning_goals = EXCLUDED.learning_goals`,
      [s.sim_key, s.source, s.title, s.description, s.subject, s.grade_low, s.grade_high, s.url, s.doc_url, s.learning_goals]
    );
    inserted++;
  }
  console.log(`✅ Seeded ${inserted} simulations`);

  // Refresh PostgREST schema cache
  await client.query("NOTIFY pgrst, 'reload schema';");
  await client.end();
  console.log('✅ Done');
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});
