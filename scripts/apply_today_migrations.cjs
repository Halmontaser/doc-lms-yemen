const fs = require('fs');
const path = require('path');
const pg = require('pg');
require('dotenv').config();

const pw = process.env.SUPABASE_DB_PASSWORD;
if (!pw) {
  console.error('SUPABASE_DB_PASSWORD is missing in .env');
  process.exit(1);
}

const client = new pg.Client({
  connectionString: `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`,
  ssl: { rejectUnauthorized: false }
});

const migrationFiles = [
  'supabase/migrations/20260925000000_teacher_ecosystem.sql',
  'supabase/migrations/20261017000000_content_protection_and_offline.sql',
  'supabase/migrations/20261018000000_teacher_public_profiles_and_followers.sql',
  'supabase/migrations/20261018000001_teacher_reviews_crud.sql',
  'supabase/migrations/20261018000002_teacher_verification_system.sql',
  'supabase/migrations/20261018000003_teacher_tutoring_store_and_bookings.sql'
];

async function main() {
  try {
    await client.connect();
    console.log('Successfully connected to Supabase PostgreSQL database.');

    for (const relPath of migrationFiles) {
      const fullPath = path.resolve(process.cwd(), relPath);
      if (!fs.existsSync(fullPath)) {
        console.warn(`File not found: ${relPath}`);
        continue;
      }

      console.log(`\n==================================================`);
      console.log(`Applying migration: ${path.basename(relPath)}...`);
      const sql = fs.readFileSync(fullPath, 'utf-8');

      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log(`[SUCCESS] Applied ${path.basename(relPath)}`);
      } catch (sqlErr) {
        await client.query('ROLLBACK');
        console.error(`[ERROR] Failed to apply ${path.basename(relPath)}:`, sqlErr.message);
      }
    }

    // Refresh PostgREST schema cache
    console.log('\nReloading PostgREST schema cache...');
    await client.query("NOTIFY pgrst, 'reload schema';");
    console.log('[SUCCESS] PostgREST schema cache reload signal dispatched.');

    // Verify created tables
    const tableRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name IN (
          'teacher_profiles',
          'teacher_followers',
          'teacher_reviews',
          'teacher_tutoring_offerings',
          'teacher_availability_slots',
          'teacher_booking_orders',
          'content_devices',
          'unit_download_licenses'
        )
      ORDER BY table_name;
    `);

    console.log('\nVerified tables in database:');
    tableRes.rows.forEach(r => console.log(` - ${r.table_name}`));

  } catch (err) {
    console.error('Migration runner error:', err);
  } finally {
    await client.end();
  }
}

main();
