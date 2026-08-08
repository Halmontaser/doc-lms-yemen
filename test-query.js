import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Read supabase URL and KEY from .env
const envFile = fs.readFileSync('.env', 'utf-8');
const envVars = {};
envFile.split('\n').forEach(line => {
  const [key, ...rest] = line.split('=');
  if (key && rest.length > 0) {
    envVars[key.trim()] = rest.join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const supabaseUrl = envVars.VITE_SUPABASE_URL;
const supabaseKey = envVars.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data: courses } = await supabase.from('courses').select('id, slug, title').limit(10);
  console.log("Courses:", courses);
  
  if (courses && courses.length > 0) {
    const course = courses[0];
    console.log("Checking first course:", course);
    
    // Check if it has modules linked by course_id
    const { data: mods1 } = await supabase.from('modules').select('id, title, course_id, sub_course_id').eq('course_id', course.id);
    console.log(`Modules linked directly to course_id (${course.id}):`, mods1?.length || 0);
    
    // Check if it has subcourses
    const { data: scs } = await supabase.from('sub_courses').select('id, slug, course_id').eq('course_id', course.id);
    console.log(`Subcourses for course:`, scs?.length || 0);
    
    if (scs && scs.length > 0) {
      const { data: mods2 } = await supabase.from('modules').select('id, title, course_id, sub_course_id').eq('sub_course_id', scs[0].id);
      console.log(`Modules linked to first subcourse (${scs[0].id}):`, mods2?.length || 0);
    }
  }
}

test();
