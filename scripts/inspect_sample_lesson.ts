import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function inspectLesson() {
  const { data: lesson } = await supabase
    .from('lessons')
    .select('*')
    .eq('slug', 'ar7p1_u1_u1l1')
    .single();
  console.log('ar7p1_u1_u1l1 lesson full record:');
  console.dir(lesson, { depth: null });

  // Let's also check lesson_texts for ar7p1
  const { data: lt } = await supabase
    .from('lesson_texts')
    .select('*')
    .eq('course_id', 'ar7p1')
    .order('physical_page_offset')
    .limit(5);
  console.log('ar7p1 lesson_texts sample:');
  console.dir(lt, { depth: null });
}

inspectLesson().catch(console.error);
