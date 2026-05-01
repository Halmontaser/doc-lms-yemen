import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function check() {
  const { data } = await supabase.from('activities').select('data, title, type_id, activity_types!inner(name)').eq('activity_types.name', 'quiz').limit(5);
  console.log(JSON.stringify(data, null, 2));
}
check();
