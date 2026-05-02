import fs from 'fs';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log("Loading mapping data...");
  const { data: subCourses } = await supabase.from('sub_courses').select('id, slug, course_id');
  const scMap = new Map();
  subCourses?.forEach(sc => scMap.set(sc.slug, sc));

  const { data: modules } = await supabase.from('modules').select('id, sub_course_id, order_index').order('order_index');
  const modMap = new Map();
  modules?.forEach(m => {
    if (!modMap.has(m.sub_course_id)) modMap.set(m.sub_course_id, []);
    modMap.get(m.sub_course_id).push(m);
  });

  const { data: lessons } = await supabase.from('lessons').select('id, module_id, order_index').order('order_index');
  const lessMap = new Map();
  lessons?.forEach(l => {
    if (!lessMap.has(l.module_id)) lessMap.set(l.module_id, []);
    lessMap.get(l.module_id).push(l);
  });
  
  const { data: activityTypes } = await supabase.from('activity_types').select('id, name');
  const quizType = activityTypes!.find(t => t.name === 'quiz');

  // Load and merge CSVs
  const questions1 = parse(fs.readFileSync('questions_with_details.csv', 'utf-8'), { columns: true, skip_empty_lines: true });
  const questions2 = parse(fs.readFileSync('questions_with_details_lesson.csv', 'utf-8'), { columns: true, skip_empty_lines: true });
  const allQs = [...questions1, ...questions2];
  
  console.log(`Loaded ${allQs.length} questions`);

  const groups = new Map();
  for (const qRaw of allQs) {
    const q = qRaw as any;
    // Normalizing lesson
    let lessonKey = null;
    if (q.lesson && q.lesson.trim() !== '' && q.lesson.trim().toLowerCase() !== 'null') {
      lessonKey = q.lesson.trim();
    }
    
    // Some questions appear in both files, we want to group them together. 
    // And ensure no duplicates in the group based on `content`.
    const groupKey = `${q.course_slug}|${q.unit_code}|${lessonKey}`;
    
    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }
    
    const group = groups.get(groupKey);
    const contentTrimmed = q.content.trim();
    
    if (!group.some((ex: any) => ex.content.trim() === contentTrimmed)) {
      group.push(q);
    }
  }

  console.log(`Formed ${groups.size} unique quiz groups.`);

  let failCount = 0;
  let successCount = 0;
  
  for (const [key, questions] of groups.entries()) {
    const [course_slug, unit_code, lessonKey] = key.split('|');
    
    const sc = scMap.get(course_slug);
    if (!sc) {
      console.warn(`Subcourse not found: ${course_slug}`);
      failCount++;
      continue;
    }
    
    const mods = modMap.get(sc.id) || [];
    // unit_code is usually "u1", "u2" "u10" -> extract number
    const unitMatch = unit_code.match(/\d+/);
    if (!unitMatch) {
      console.warn(`Invalid unit_code: ${unit_code}`);
      failCount++;
      continue;
    }
    const unitIndex = parseInt(unitMatch[0], 10) - 1;
    const mod = mods.find((m: any) => m.order_index === unitIndex) || mods[unitIndex];
    
    if (!mod) {
      // Missing module... maybe it was not imported
      console.warn(`Module not found for ${course_slug} unit ${unitIndex}`);
      failCount++;
      continue;
    }
    
    let parent_id = mod.id;
    let parent_type = 'module';
    let activityTitle = `بنك الأسئلة - الوحدة ${unitIndex + 1}`;
    
    if (lessonKey !== 'null') {
      const lessonIndexMatch = lessonKey.match(/\d+/);
      if (lessonIndexMatch) {
         const lessonIndex = parseInt(lessonIndexMatch[0], 10) - 1;
         const less = (lessMap.get(mod.id) || []).find((l: any) => l.order_index === lessonIndex);
         if (less) {
           parent_id = less.id;
           parent_type = 'lesson';
           activityTitle = `بنك الأسئلة - الدرس ${lessonIndex + 1}`;
         } else {
           console.warn(`Lesson ${lessonIndex} not found in module ${mod.id} (${course_slug})`);
           // Fallback to module level
         }
      }
    }
    
    successCount++;
  }
  
  console.log(`Success mapping: ${successCount}, Failed: ${failCount}`);
}

run().catch(console.error);
