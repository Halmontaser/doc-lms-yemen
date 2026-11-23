import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';

const sb = createClient(supabaseUrl, supabaseKey);

async function checkCourses() {
  const { data: courses, error } = await sb.from('courses').select('id, title, slug, metadata').limit(10);
  if (error) {
    console.error('Error:', error);
    return;
  }
  console.log(`Found ${courses?.length} courses:`);
  courses?.forEach((c) => console.log(`- [${c.slug}] ${c.title}`));

  const { data: classrooms } = await sb.from('classrooms').select('id, lesson_id, lesson_code, name').limit(10);
  console.log(`\nFound ${classrooms?.length} classrooms:`);
  classrooms?.forEach((cr) => console.log(`- [${cr.id}] ${cr.name} (lesson: ${cr.lesson_code || cr.lesson_id})`));
}

checkCourses();
