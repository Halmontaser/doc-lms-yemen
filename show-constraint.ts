import { Client } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

async function showConstraint() {
  const password = process.env.SUPABASE_DB_PASSWORD;
  const connectionString = `postgresql://postgres:${password}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`;
  const client = new Client({ connectionString });
  await client.connect();
  
  const res = await client.query(`SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'activities_parent_type_check';`);
  console.log(res.rows);
  await client.end();
}
showConstraint();
