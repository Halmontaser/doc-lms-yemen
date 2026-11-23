import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function checkDetails() {
  const islmId = 'eec17452-be99-4edb-8271-89f81a3f718a';
  const arId = 'c478f72c-8c5f-4909-a492-d268ead63f5d';

  for (const [name, id, slug] of [['islm7p1', islmId, 'islm7p1'], ['ar7p1', arId, 'ar7p1']]) {
    console.log(`\n=== Checking ${name} (${id}) ===`);
    const { data: course } = await supabase.from('courses').select('*').eq('id', id).single();
    console.log('Course record:', course);

    const { data: modules } = await supabase.from('modules').select('*').eq('course_id', id);
    console.log(`Modules count: ${modules?.length}`);
    if (modules && modules.length > 0) {
      console.log('Sample module:', modules[0]);
      const modIds = modules.map(m => m.id);
      const { data: lessons } = await supabase.from('lessons').select('*').in('module_id', modIds);
      console.log(`Lessons count: ${lessons?.length}`);
      if (lessons && lessons.length > 0) {
        console.log('Sample lesson:', lessons[0]);
        const lessIds = lessons.map(l => l.id);
        const { data: acts } = await supabase.from('activities').select('*').in('parent_id', lessIds);
        console.log(`Activities count: ${acts?.length}`);
        if (acts && acts.length > 0) {
          console.log('Sample activity:', acts[0]);
        }
      }
    }

    // Check lesson_texts
    const { count: ltCount, data: ltSample } = await supabase
      .from('lesson_texts')
      .select('id, physical_page_offset', { count: 'exact' })
      .or(`course_id.eq.${slug},course_id.eq.${name}`);
    console.log(`lesson_texts count for ${slug}: ${ltCount}`);
    if (ltSample && ltSample.length > 0) {
      console.log('Sample lesson_text:', ltSample[0]);
    }
  }
}

checkDetails().catch(console.error);
