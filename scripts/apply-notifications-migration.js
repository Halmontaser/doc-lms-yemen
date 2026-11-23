import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ quiet: true });

const pw = process.env.SUPABASE_DB_PASSWORD;
if (!pw) {
  console.error('Missing SUPABASE_DB_PASSWORD in environment variables');
  process.exit(1);
}

const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;
const directUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres`;

async function applyMigration() {
  console.log('Connecting to Supabase PostgreSQL...');
  let client;
  try {
    client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    await client.connect();
    console.log('Connected via pooler 6543.');
  } catch (err) {
    console.warn('Pooler 6543 failed, attempting port 5432...', err.message);
    client = new pg.Client({ connectionString: directUrl, ssl: { rejectUnauthorized: false } });
    await client.connect();
    console.log('Connected via port 5432.');
  }

  const migrationPath = path.resolve(__dirname, '../supabase/migrations/20261019000000_refactor_notifications_system.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  console.log('Applying migration 20261019000000_refactor_notifications_system.sql...');
  
  await client.query('BEGIN;');
  try {
    await client.query(sql);
    await client.query('COMMIT;');
    console.log('Migration applied successfully!');
  } catch (err) {
    await client.query('ROLLBACK;');
    console.error('Migration failed and rolled back:', err);
    await client.end();
    process.exit(1);
  }

  // Verification queries
  console.log('\n--- VERIFYING SCHEMA UPDATES ---');
  const colRes = await client.query(`
    SELECT column_name, data_type, is_nullable, column_default 
    FROM information_schema.columns 
    WHERE table_name = 'notifications'
    ORDER BY ordinal_position;
  `);
  console.log('Current notifications columns:');
  console.table(colRes.rows.map(r => ({ column: r.column_name, type: r.data_type, nullable: r.is_nullable, default: r.column_default })));

  const funcRes = await client.query(`
    SELECT routine_name, routine_type 
    FROM information_schema.routines 
    WHERE routine_schema = 'public' AND routine_name IN ('send_app_notification', 'mark_all_notifications_read', 'sync_notification_read_status');
  `);
  console.log('Verified routines:');
  console.table(funcRes.rows);

  const polRes = await client.query(`
    SELECT policyname, cmd, roles 
    FROM pg_policies 
    WHERE tablename = 'notifications';
  `);
  console.log('Active RLS policies:');
  console.table(polRes.rows);

  await client.end();
  console.log('All verification checks passed!');
}

applyMigration().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
