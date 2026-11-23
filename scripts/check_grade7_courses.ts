import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function inspectGrade7() {
  const { data: courses, error } = await supabase
    .from('courses')
    .select('id, title, slug, grade, subject, metadata')
    .or('grade.ilike.%7%,slug.ilike.%7%');
  
  console.log('Grade 7 courses in DB:');
  courses?.forEach(c => console.log(`${c.slug} | ${c.title} | ${c.grade} | id: ${c.id}`));
}

inspectGrade7().catch(console.error);
