import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseKey) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function exportLessonsCatalog() {
  console.log('[1/4] Fetching courses from Supabase...');
  const { data: dbCourses, error: courseError } = await supabase
    .from('courses')
    .select('id, slug, title, metadata');

  if (courseError) {
    console.error('Error fetching courses:', courseError);
    process.exit(1);
  }
  const courseMap = new Map<string, any>();
  dbCourses?.forEach(c => courseMap.set(c.id, c));
  console.log(`Loaded ${courseMap.size} courses.`);

  console.log('[2/4] Fetching modules from Supabase...');
  const { data: dbModules, error: moduleError } = await supabase
    .from('modules')
    .select('id, course_id, slug, title, order_index, metadata');

  if (moduleError) {
    console.error('Error fetching modules:', moduleError);
    process.exit(1);
  }
  const moduleMap = new Map<string, any>();
  dbModules?.forEach(m => moduleMap.set(m.id, m));
  console.log(`Loaded ${moduleMap.size} modules.`);

  console.log('[3/4] Fetching all lessons in chunks...');
  const allLessons: any[] = [];
  let from = 0;
  const step = 1000;

  while (true) {
    const { data: chunk, error } = await supabase
      .from('lessons')
      .select('id, module_id, slug, title, order_index, metadata')
      .range(from, from + step - 1)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching lessons chunk:', error);
      break;
    }
    if (!chunk || chunk.length === 0) break;
    allLessons.push(...chunk);
    if (chunk.length < step) break;
    from += step;
  }
  console.log(`Retrieved ${allLessons.length} total lessons.`);

  console.log('[4/4] Mapping lessons to requested JSON catalog structure...');
  const catalog = allLessons.map(lesson => {
    const moduleItem = lesson.module_id ? moduleMap.get(lesson.module_id) : null;
    const course = moduleItem?.course_id ? courseMap.get(moduleItem.course_id) : null;

    const lessonMeta = lesson.metadata || {};
    const courseMeta = course?.metadata || {};

    const rawLessonCode = (lesson.slug || '').split('_').pop() || '';
    const lessonCode = lessonMeta.lesson_code || lessonMeta.activity_data?.lesson_code || rawLessonCode || lesson.slug || '';

    const courseCode = courseMeta.subject_code || course?.slug || '';
    const courseName = course?.title || '';

    const htmlfolder = lessonMeta.htmlfolder || 
                       lessonMeta.activity_data?.htmlfolder || 
                       courseMeta.htmlfolder || 
                       courseMeta.folder_name || 
                       courseCode || 
                       '';

    const lessonHtml = lessonMeta.lesson_html || 
                       lesson.html_url || 
                       lessonMeta.activity_data?.lesson_html || 
                       lessonMeta.html_url || 
                       null;

    return {
      lesson_id: lesson.id,
      lesson_name: lesson.title || lessonMeta.lesson_name || 'درس',
      lesson_code: lessonCode,
      course_code: courseCode,
      course_name: courseName,
      htmlfolder: htmlfolder,
      lesson_html: lessonHtml
    };
  });

  const outputPath = path.resolve(process.cwd(), 'lessons_html_catalog.json');
  fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2), 'utf-8');

  console.log(`\nSuccessfully exported ${catalog.length} lessons to ${outputPath}`);
  console.log(`Lessons with explicit lesson_html: ${catalog.filter(l => Boolean(l.lesson_html)).length}`);
  console.log('\n--- Sample First 3 Items ---');
  console.log(JSON.stringify(catalog.slice(0, 3), null, 2));
}

exportLessonsCatalog().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
