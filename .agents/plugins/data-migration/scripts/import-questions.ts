import fs from 'fs';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// Fix paths if this is run from within the scripts directory
const envPath = fs.existsSync('.env') ? '.env' : '../../../../.env';
dotenv.config({ path: envPath });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log("Loading mapping data...");
  const { data: courses } = await supabase.from('courses').select('id, slug, tenant_id');
  const scMap = new Map();
  courses?.forEach(sc => scMap.set(sc.slug, sc));

  const { data: modules } = await supabase.from('modules').select('id, course_id, order_index').order('order_index');
  const modMap = new Map();
  modules?.forEach(m => {
    if (!modMap.has(m.course_id)) modMap.set(m.course_id, []);
    modMap.get(m.course_id).push(m);
  });

  const { data: lessons } = await supabase.from('lessons').select('id, module_id, order_index').order('order_index');
  const lessMap = new Map();
  lessons?.forEach(l => {
    if (!lessMap.has(l.module_id)) lessMap.set(l.module_id, []);
    lessMap.get(l.module_id).push(l);
  });
  
  const { data: activityTypes } = await supabase.from('activity_types').select('id, name');
  const quizType = activityTypes!.find(t => t.name === 'quiz');

  // We assume the CSV files are in the root directory
  const csv1Path = fs.existsSync('questions_with_details.csv') ? 'questions_with_details.csv' : '../../../../questions_with_details.csv';
  const csv2Path = fs.existsSync('questions_with_details_lesson.csv') ? 'questions_with_details_lesson.csv' : '../../../../questions_with_details_lesson.csv';

  const questions1 = parse(fs.readFileSync(csv1Path, 'utf-8'), { columns: true, skip_empty_lines: true });
  const questions2 = parse(fs.readFileSync(csv2Path, 'utf-8'), { columns: true, skip_empty_lines: true });
  const allQs = [...questions1, ...questions2];
  
  console.log(`Loaded ${allQs.length} questions`);

  const groups = new Map();
  for (const qRaw of allQs) {
    const q = qRaw as any;
    let lessonKey = null;
    if (q.lesson && q.lesson.trim() !== '' && q.lesson.trim().toLowerCase() !== 'null') {
      lessonKey = q.lesson.trim();
    }
    
    const course_slug = (q.course_slug || '').trim();
    const unit_code = (q.unit_code || '').trim();
    const groupKey = `${course_slug}|${unit_code}|${lessonKey}`;
    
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
    
    function normalizeSlug(s: string) {
      let slug = s.toLowerCase();
      slug = slug.replace(/^nahw/, 'nhw');
      slug = slug.replace(/^adab/, 'adb');
      slug = slug.replace(/^read/, 'rd');
      slug = slug.replace(/^quran/, 'qrn');
      slug = slug.replace(/^ara/, 'ar');
      slug = slug.replace(/^hist/, 'hst');
      slug = slug.replace(/^islamic/, 'islm');
      if (!slug.match(/p[12]$/)) slug += 'p1';
      return slug;
    }

    const mapped_slug = normalizeSlug(course_slug);
    const sc = scMap.get(mapped_slug) || scMap.get(course_slug);
    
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
    let fallbackLessonId = null;
    
    if (lessonKey !== 'null') {
      const lessonIndexMatch = lessonKey.match(/\d+/);
      if (lessonIndexMatch) {
         const lessonIndex = parseInt(lessonIndexMatch[0], 10) - 1;
         const less = (lessMap.get(mod.id) || []).find((l: any) => l.order_index === lessonIndex);
         if (less) {
           parent_id = less.id;
           parent_type = 'lesson';
           activityTitle = `بنك الأسئلة - الدرس ${lessonIndex + 1}`;
           fallbackLessonId = less.id;
         }
      }
    }
    
    if (parent_type === 'unit') {
      const moduleLessons = lessMap.get(mod.id) || [];
      if (moduleLessons.length > 0) {
        fallbackLessonId = moduleLessons[0].id;
      } else {
        console.warn(`Module ${mod.id} has no lessons to attach quiz to. Skipping.`);
        failCount++;
        continue;
      }
    }
    
    const { data: existingAct } = await supabase.from('activities')
      .select('id, data')
      .eq('parent_id', parent_id)
      .eq('parent_type', parent_type)
      .eq('data->>variant', 'official')
      .limit(1);

    if (existingAct && existingAct.length > 0) {
      console.log(`Quiz already exists for ${parent_type}: ${parent_id}. Skipping.`);
      failCount++;
      continue;
    }

    const { data: newQuiz, error: quizError } = await supabase.from('quizzes').insert({
      tenant_id: sc.tenant_id,
      quiz_title: activityTitle,
      lesson_id: fallbackLessonId, 
      passing_score: 50
    }).select().single();
    
    if (quizError || !newQuiz) {
      console.error('Quiz creation failed:', quizError);
      failCount++;
      continue;
    }

    const { error: actError } = await supabase.from('activities').insert({
      type_id: quizType.id,
      title: activityTitle,
      parent_type: parent_type,
      parent_id: parent_id,
      data: { quiz_id: newQuiz.quiz_id, variant: 'official' },
      is_published: true,
      is_required: false
    });

    if (actError) {
      console.error('Activity creation failed:', actError);
    }

    const insertQs = questions.map((q: any, i: number) => {
      let opts = [];
      try { opts = JSON.parse(q.options); } catch (e) {}
      
      let qType = 'multiple_choice';
      if (q.type?.toLowerCase().includes('open')) qType = 'open';
      if (opts.length === 2 && opts.includes('صح')) qType = 'true_false';

      return {
        quiz_id: newQuiz.quiz_id,
        question_text: q.content,
        question_type: qType,
        options: opts,
        correct_answer: q.answer || '',
        order_index: i,
        points: parseInt(q.difficulty) || 1
      };
    });

    const { error: qError } = await supabase.from('quiz_questions').insert(insertQs);
    if (qError) {
      console.error('Questions insertion failed:', qError);
    }
    
    successCount++;
    console.log(`Inserted official quiz for ${mapped_slug} (${parent_type}: ${parent_id}) with ${insertQs.length} questions.`);
  }
  
  console.log(`Successfully imported: ${successCount}, Skipped: ${failCount}`);
}

run().catch(console.error);
