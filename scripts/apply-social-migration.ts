import { Client } from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

async function runSocialMigration() {
  const password = process.env.SUPABASE_DB_PASSWORD || 'nEmTgBUGOmY6Fizm';

  // Supabase connection pooler on port 6543 (transaction mode) or 5432 (session mode)
  const connectionString = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(password)}@aws-0-us-west-1.pooler.supabase.com:5432/postgres`;
  
  const client = new Client({ 
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('Connecting to Supabase Pooler (aws-0-us-west-1:5432)...');
    await client.connect();
    console.log('✅ Connected successfully to database!');

    const migrationPath = path.join(process.cwd(), 'supabase/migrations/20240402015000_social_features.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8');

    console.log('Applying social features migration...');
    await client.query(sql);
    console.log('✅ Social features migration applied successfully!');

    // Check tables & views
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name IN ('posts', 'comments', 'likes', 'friendships', 'post_details');
    `);
    console.log('Verified social tables in DB:', res.rows.map(r => r.table_name));

  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await client.end();
  }
}

runSocialMigration();
