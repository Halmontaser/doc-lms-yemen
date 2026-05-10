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

async function runTask() {
  try {
    console.log('--- Checking courses table schema ---');
    // We can try to select one row and check keys
    const { data: sampleRow, error: sampleError } = await supabase.from('courses').select('*').limit(1);
    
    if (sampleError) {
      console.error('Error fetching sample course:', sampleError);
    } else if (sampleRow && sampleRow.length > 0) {
      console.log('Columns in courses:', Object.keys(sampleRow[0]));
    } else {
      console.log('No courses found to check columns.');
      // Try to get columns using a dummy insert or another way if possible
      // But let's assume we have some courses.
    }

    console.log('\n--- Finding Demo Courses ---');
    const { data: demoCourses, error: demoError } = await supabase
      .from('courses')
      .select('id, title, slug')
      .or('title.ilike.%demo%,slug.ilike.%demo%');

    if (demoError) {
      console.error('Error finding demo courses:', demoError);
    } else {
      console.log(`Found ${demoCourses?.length || 0} demo courses:`);
      demoCourses?.forEach(c => console.log(`- ${c.title} (${c.id})` || `- ${c.slug} (${c.id})`));
    }

    console.log('\n--- Finding Courses with no Subcourses ---');
    const { data: allCourses, error: allError } = await supabase.from('courses').select('id, title');
    const { data: subCourses, error: scError } = await supabase.from('sub_courses').select('course_id');

    if (allError || scError) {
      console.error('Error fetching data:', allError || scError);
    } else {
      const coursesWithSubcourses = new Set(subCourses?.map(sc => sc.course_id));
      const coursesWithoutSubcourses = allCourses?.filter(c => !coursesWithSubcourses.has(c.id));
      
      console.log(`Found ${coursesWithoutSubcourses?.length || 0} courses without subcourses:`);
      coursesWithoutSubcourses?.forEach(c => console.log(`- ${c.title} (${c.id})`));
    }
  } catch (err) {
    console.error('Unexpected error:', err);
  }
}

runTask();
