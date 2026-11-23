import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

async function run() {
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const tpCount = await client.query('SELECT count(*) FROM teacher_profiles');
  console.log('teacher_profiles count:', tpCount.rows[0].count);

  const teacherProfilesSample = await client.query('SELECT * FROM teacher_profiles LIMIT 3');
  console.log('teacher_profiles sample:', teacherProfilesSample.rows);

  const pCount = await client.query("SELECT count(*) FROM profiles WHERE role = 'teacher'");
  console.log("profiles where role = 'teacher' count:", pCount.rows[0].count);

  const pSample = await client.query("SELECT id, full_name, username, phone, role FROM profiles WHERE role = 'teacher' LIMIT 3");
  console.log('teacher profiles in profiles table:', pSample.rows);

  await client.end();
}

run().catch(console.error);
