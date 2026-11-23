const pg = require('pg');
require('dotenv').config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const client = new pg.Client({
  connectionString: `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  await client.connect();
  const res = await client.query(`
    SELECT tablename, policyname, cmd, qual 
    FROM pg_policies 
    WHERE tablename IN ('courses', 'modules', 'lessons', 'sub_courses')
    ORDER BY tablename, policyname;
  `);
  console.log(JSON.stringify(res.rows, null, 2));
  await client.end();
}
main().catch(err => { console.error(err); process.exit(1); });
