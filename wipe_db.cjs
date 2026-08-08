require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Service Role Key in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function clean() {
  console.log("Cleaning old data...");

  const tables = ['lessons', 'modules', 'sub_courses', 'courses'];

  for (const table of tables) {
    // Supabase JS doesn't support TRUNCATE easily without RPC, but we can delete all rows
    // by passing a filter that is always true. Not equal to an impossible UUID.
    const { error } = await supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) {
      console.error(`Failed to clean ${table}:`, error.message);
    } else {
      console.log(`Successfully cleaned ${table}`);
    }
  }
  
  console.log("Cleanup finished.");
}

clean();
