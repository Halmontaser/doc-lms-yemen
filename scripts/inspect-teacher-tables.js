import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

async function run() {
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const res = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND (table_name LIKE '%teacher%' OR table_name LIKE '%profile%' OR table_name LIKE '%user%')
  `);
  console.log('Tables:', res.rows.map(r => r.table_name));

  for (const t of res.rows.map(r => r.table_name)) {
    const cols = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = $1 
      ORDER BY ordinal_position
    `, [t]);
    console.log(`\nTable ${t} columns:`);
    console.log(cols.rows.map(c => `${c.column_name} (${c.data_type})`).join(', '));
  }

  await client.end();
}

run().catch(console.error);
