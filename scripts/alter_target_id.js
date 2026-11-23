const { Client } = require('pg');
require('dotenv').config();

async function run() {
  const connectionString = `postgresql://postgres:${process.env.SUPABASE_DB_PASSWORD}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`;
  
  const client = new Client({
    connectionString,
  });

  try {
    await client.connect();
    console.log("Connected to Supabase.");

    // Alter notes table
    await client.query(`
      ALTER TABLE notes 
      ALTER COLUMN target_id TYPE TEXT 
      USING target_id::text;
    `);
    console.log("Successfully altered 'notes' table target_id to TEXT.");

    // Alter quizzes table
    await client.query(`
      ALTER TABLE quizzes 
      ALTER COLUMN target_id TYPE TEXT 
      USING target_id::text;
    `);
    console.log("Successfully altered 'quizzes' table target_id to TEXT.");

  } catch (error) {
    console.error("Error executing query:", error);
  } finally {
    await client.end();
  }
}

run();
