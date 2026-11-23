import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function checkSci() {
  const sciId = 'c393dd0f-0fe2-4bc5-a2c9-a86b77024b9e';
  const { data: course } = await supabase.from('courses').select('*').eq('id', sciId).single();
  console.log('sci7p1 course:', course);

  const { data: modules } = await supabase.from('modules').select('*').eq('course_id', sciId);
  console.log(`Modules count: ${modules?.length}`);

  const { count: ltCount } = await supabase
    .from('lesson_texts')
    .select('id', { count: 'exact' })
    .or('course_id.eq.sci7p1,course_id.eq.sci7');
  console.log(`lesson_texts count for sci7p1/sci7: ${ltCount}`);
}

checkSci().catch(console.error);
