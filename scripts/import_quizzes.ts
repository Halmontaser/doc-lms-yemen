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
    let lessonKey = null;
    if (q.lesson && q.lesson.trim() !== '' && q.lesson.trim().toLowerCase() !== 'null') {
      lessonKey = q.lesson.trim();
    }
    
    const groupKey = `${q.course_slug}|${q.unit_code}|${lessonKey}`;
    
    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }
    
    const group = groups.get(groupKey);
    const contentTrimmed = q.content.trim();
    
    // Prevent duplicates in the same group by question text
    if (!group.some((ex: any) => ex.content.trim() === contentTrimmed)) {
      group.push(q);
    }
  }

  console.log(`Formed ${groups.size} unique quiz groups.`);

  let failCount = 0;
  let successCount = 0;
  let skippedCount = 0;
  
  // First let's get existing quizzes so we don't insert duplicates
  const { data: existingQuizzes } = await supabase.from('activities').select('id, parent_id, parent_type, title').eq('type_id', quizType!.id);
  
  for (const [key, questions] of groups.entries()) {
    const [course_slug, unit_code, lessonKey] = key.split('|');
    
    const sc = scMap.get(course_slug);
    if (!sc) {
      failCount++;
      continue;
    }
    
    const mods = modMap.get(sc.id) || [];
    const unitMatch = unit_code.match(/\d+/);
    if (!unitMatch) {
      failCount++;
      continue;
    }
    const unitIndex = parseInt(unitMatch[0], 10) - 1;
    const mod = mods.find((m: any) => m.order_index === unitIndex) || mods[unitIndex];
    
    if (!mod) {
      failCount++;
      continue;
    }
    
    let parent_id = mod.id;
    let parent_type = 'unit';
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
         }
      }
    }
    
    // Check if exactly this activity exists already
    const exists = existingQuizzes?.find(a => a.parent_id === parent_id && a.title === activityTitle);
    if (exists) {
      skippedCount++;
      continue;
    }
    
    // Build the questions payload
    const payloadQuestions = questions.map(q => {
      let opts = [];
      try {
        opts = JSON.parse(q.options || '[]');
      } catch(e) {
        // Fallback or bad json
        opts = [];
      }
      
      const isMultipleChoice = opts.length > 0;
      let correctIndex = -1;
      let ansText = q.answer ? q.answer.trim() : null;
      
      if (isMultipleChoice) {
        if (ansText !== null) {
          correctIndex = opts.findIndex((o: string) => o.trim() === ansText);
        }
        return {
          question: q.content,
          type: "multiple-choice",
          options: opts,
          correctAnswer: correctIndex !== -1 ? correctIndex : null
        };
      } else {
        return {
          question: q.content,
          type: "open",
          options: [],
          correctAnswer: ansText
        };
      }
    });

    const activityData = {
      variant: 'book quiz',
      source: 'book quiz',
      questions: payloadQuestions
    };

    // Insert
    const { error } = await supabase.from('activities').insert({
      type_id: quizType!.id,
      title: activityTitle,
      data: activityData,
      parent_type,
      parent_id,
      is_published: true,
      order_index: 999 // usually quizzes are at the end
    });
    
    if (error) {
       console.warn(`Failed specifically on ${activityTitle}: ${error.message}`);
       failCount++;
    } else {
       successCount++;
    }
  }
  
  console.log(`Success inserted: ${successCount}, Skipped existing: ${skippedCount}, Failed: ${failCount}`);
}

run().catch(console.error);
