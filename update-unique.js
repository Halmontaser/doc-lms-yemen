import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Client } = pg;

async function checkConstraints() {
  const password = process.env.SUPABASE_DB_PASSWORD;
  const connectionString = `postgresql://postgres:${password}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`;
  const client = new Client({ connectionString });

  try {
    await client.connect();
    
    // Drop old unique constraint
    await client.query("ALTER TABLE public.user_progress DROP CONSTRAINT IF EXISTS progress_user_id_lesson_id_key;");
    await client.query("DROP INDEX IF EXISTS progress_user_id_lesson_id_key;");
    
    // Create new unique constraint
    await client.query("ALTER TABLE public.user_progress ADD CONSTRAINT user_progress_user_lesson_activity_key UNIQUE (user_id, lesson_id, activity_id);");

    console.log("Updated unique constraints.");
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

checkConstraints();
