import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function inspect() {
  console.log('Inspecting courses...');
  const { data: courses, error: cErr } = await supabase
    .from('courses')
    .select('id, title, slug, grade, subject, metadata')
    .limit(10);
  console.log('Sample courses:', courses);
  if (cErr) console.error('Course err:', cErr);

  // Check if islm7p1 or ara7 exists
  const { data: matchedCourses } = await supabase
    .from('courses')
    .select('id, title, slug, grade, subject')
    .or('slug.ilike.%islm%,slug.ilike.%ara7%,slug.ilike.%islam%');
  console.log('Matched courses:', matchedCourses);

  // Check sub_courses
  const { data: subCourses } = await supabase
    .from('sub_courses')
    .select('*')
    .limit(5);
  console.log('Sample sub_courses:', subCourses);

  // Check modules
  const { data: modules } = await supabase
    .from('modules')
    .select('*')
    .limit(5);
  console.log('Sample modules:', modules);

  // Check lessons
  const { data: lessons } = await supabase
    .from('lessons')
    .select('*')
    .limit(5);
  console.log('Sample lessons:', lessons);

  // Check activity_types
  const { data: activityTypes } = await supabase
    .from('activity_types')
    .select('*');
  console.log('Activity types:', activityTypes);

  // Check activities
  const { data: activities } = await supabase
    .from('activities')
    .select('*')
    .limit(5);
  console.log('Sample activities:', activities);

  // Check lesson_texts
  const { data: lessonTexts, error: ltErr } = await supabase
    .from('lesson_texts')
    .select('*')
    .limit(3);
  console.log('Sample lesson_texts:', lessonTexts, ltErr);
}

inspect().catch(console.error);
