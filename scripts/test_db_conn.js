import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config({ quiet: true });

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;
const dbUrlDirect = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres`;

async function test(url, name) {
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const res = await client.query('SELECT count(*) FROM lesson_simulations;');
    console.log(`Connected via ${name}! lesson_simulations count:`, res.rows[0].count);
    await client.end();
    return true;
  } catch (e) {
    console.log(`Failed ${name}:`, e.message);
    try { await client.end(); } catch(_) {}
    return false;
  }
}

async function main() {
  const ok1 = await test(dbUrl, 'pooler 6543');
  if (!ok1) {
    await test(dbUrlDirect, 'pooler 5432');
  }
}
main();
