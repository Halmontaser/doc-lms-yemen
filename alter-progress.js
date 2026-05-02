import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Client } = pg;

async function alterTable() {
  const password = process.env.SUPABASE_DB_PASSWORD;
  const connectionString = `postgresql://postgres:${password}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`;
  const client = new Client({ connectionString });

  try {
    await client.connect();
    await client.query("ALTER TABLE user_progress ADD COLUMN IF NOT EXISTS activity_id UUID REFERENCES activities(id);");
    console.log('Altered successfully');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

alterTable();
