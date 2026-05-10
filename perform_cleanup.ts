import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase URL or Key');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function performCleanup() {
  try {
    console.log('--- Deleting Demo Courses ---');
    // Identify demo courses by title or slug containing "demo"
    const { data: demoCourses, error: findDemoError } = await supabase
      .from('courses')
      .select('id, title')
      .or('title.ilike.%demo%,slug.ilike.%demo%');

    if (findDemoError) throw findDemoError;

    if (demoCourses && demoCourses.length > 0) {
      const demoIds = demoCourses.map(c => c.id);
      console.log(`Deleting ${demoIds.length} demo courses:`, demoCourses.map(c => c.title).join(', '));
      
      const { error: deleteError } = await supabase
        .from('courses')
        .delete()
        .in('id', demoIds);

      if (deleteError) {
        console.error('Error deleting demo courses:', deleteError);
      } else {
        console.log('Successfully deleted demo courses.');
      }
    } else {
      console.log('No demo courses found.');
    }

    console.log('\n--- Setting Courses with No Subcourses to Inactive ---');
    const { data: allCourses, error: allError } = await supabase.from('courses').select('id, title, status');
    const { data: subCourses, error: scError } = await supabase.from('sub_courses').select('course_id');

    if (allError || scError) throw (allError || scError);

    const coursesWithSubcourses = new Set(subCourses?.map(sc => sc.course_id));
    const coursesToDeactivate = allCourses?.filter(c => !coursesWithSubcourses.has(c.id) && c.status !== 'inactive');

    if (coursesToDeactivate && coursesToDeactivate.length > 0) {
      const idsToDeactivate = coursesToDeactivate.map(c => c.id);
      console.log(`Deactivating ${idsToDeactivate.length} courses:`, coursesToDeactivate.map(c => c.title).join(', '));
      
      const { error: updateError } = await supabase
        .from('courses')
        .update({ status: 'inactive' })
        .in('id', idsToDeactivate);

      if (updateError) {
        console.error('Error deactivating courses:', updateError);
      } else {
        console.log('Successfully deactivated courses.');
      }
    } else {
      console.log('No courses found that need deactivation.');
    }

    console.log('\nCleanup complete.');
  } catch (err) {
    console.error('Cleanup failed:', err);
  }
}

performCleanup();
