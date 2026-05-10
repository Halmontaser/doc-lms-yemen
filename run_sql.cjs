const { Client } = require('pg');
const fs = require('fs');

async function run() {
  const dbUrl = "postgresql://postgres:nEmTgBUGOmY6Fizm@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres";
  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log("✅ Connected to Supabase DB!");

    const sql = fs.readFileSync('update_activities_rls.sql', 'utf8');
    
    // Split into individual statements if necessary, but pg driver handles multiple statements if separated by semicolons
    console.log("⏳ Executing migration script...");
    await client.query(sql);

    console.log("✅ Migration completed successfully!");
  } catch (err) {
    console.error("❌ Error running migration:", err);
  } finally {
    await client.end();
  }
}

run();
