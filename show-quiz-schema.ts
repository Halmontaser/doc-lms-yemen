import { Client } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

async function showSchema() {
  const password = process.env.SUPABASE_DB_PASSWORD;
  const connectionString = `postgresql://postgres:${password}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`;
  const client = new Client({ connectionString });
  await client.connect();
  
  for (const table of ['activities', 'activity_types', 'quizzes', 'quiz_questions']) {
    const res = await client.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1;`, [table]);
    console.log(`Table: ${table}`);
    console.table(res.rows);
  }
  await client.end();
}
showSchema();
