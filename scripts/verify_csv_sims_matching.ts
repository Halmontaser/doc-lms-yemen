import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { execSync } from 'child_process';

dotenv.config({ quiet: true });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

const courseMapping: Record<string, string> = {
  'bioearth10_t3': 'bio10p1',
  'bioearth11_t3': 'bio11p1',
  'bioearth12_t3': 'bio12p1',
  'chem10_t3': 'chm10p1',
  'chem11_t3': 'chm11p1',
  'chem12_t3': 'chm12p1',
  'math10_t1': 'math10p1',
  'math10_t2': 'math10p2',
  'math11_t1': 'math11p1',
  'math11_t2': 'math11p2',
  'math12_t3': 'math12p1',
  'math7_t1': 'math7p1',
  'math8_t1': 'math8p1',
  'math8_t2': 'math8p2',
  'math9_t1': 'math9p1',
  'phy10_t3': 'phy10p1',
  'phy11_t3': 'phy11p1',
  'phy12_t3': 'phy12p1',
};

async function main() {
  const slugs = Object.values(courseMapping);
  
  // 1. Fetch courses
  const { data: courses, error: cErr } = await supabase
    .from('courses')
    .select('id, slug')
    .in('slug', slugs);
  if (cErr) throw cErr;

  const courseIdToSlug: Record<string, string> = {};
  courses!.forEach(c => (courseIdToSlug[c.id] = c.slug));

  // 2. Fetch modules
  const { data: modules, error: mErr } = await supabase
    .from('modules')
    .select('id, course_id, slug, title')
    .in('course_id', courses!.map(c => c.id));
  if (mErr) throw mErr;

  const moduleIdToModule: Record<string, any> = {};
  modules!.forEach(m => (moduleIdToModule[m.id] = m));

  // 3. Fetch lessons
  let allLessons: any[] = [];
  const moduleIds = modules!.map(m => m.id);
  for (let i = 0; i < moduleIds.length; i += 50) {
    const chunk = moduleIds.slice(i, i + 50);
    const { data: lChunk, error: lErr } = await supabase
      .from('lessons')
      .select('id, module_id, slug, title')
      .in('module_id', chunk);
    if (lErr) throw lErr;
    allLessons.push(...lChunk!);
  }

  const lessonBySlug: Record<string, any> = {};
  const lessonsByCourseAndTitle: Record<string, Record<string, any>> = {};
  const lessonsByCourseAndCode: Record<string, Record<string, any>> = {};

  allLessons.forEach(l => {
    lessonBySlug[l.slug] = l;
    const courseSlug = courseIdToSlug[moduleIdToModule[l.module_id]?.course_id];
    if (courseSlug) {
      if (!lessonsByCourseAndTitle[courseSlug]) lessonsByCourseAndTitle[courseSlug] = {};
      lessonsByCourseAndTitle[courseSlug][l.title.trim()] = l;

      const parts = l.slug.split('_');
      const lCode = parts[parts.length - 1];
      if (!lessonsByCourseAndCode[courseSlug]) lessonsByCourseAndCode[courseSlug] = {};
      lessonsByCourseAndCode[courseSlug][lCode] = l;
    }
  });

  // 4. Fetch simulations
  const { data: dbSims, error: sErr } = await supabase.from('simulations').select('id, sim_key');
  if (sErr) throw sErr;
  const simKeyToId: Record<string, string> = {};
  dbSims!.forEach(s => (simKeyToId[s.sim_key] = s.id));

  // 5. Parse CSV using python helper
  const parsedItemsJson = execSync('python scripts/parse_csv_helper.py', { maxBuffer: 10 * 1024 * 1024 }).toString();
  const parsedItems = JSON.parse(parsedItemsJson);

  console.log(`Total CSV rows to match: ${parsedItems.length}`);

  let matched = 0;
  const unmatched: any[] = [];
  let totalSimPairs = 0;
  let matchedSimPairs = 0;

  parsedItems.forEach((item: any) => {
    const [subject, subject_name, subj_code, grade, term, unit_code, unit_name, lesson_code, lesson_name] = item.lesson_cols;
    const courseKey = `${subj_code}_t${term}`;
    const targetCourseSlug = courseMapping[courseKey];

    const expectedSlug = `${targetCourseSlug}_${unit_code}_${lesson_code}`;
    let dbLesson = lessonBySlug[expectedSlug];

    if (!dbLesson && targetCourseSlug) {
      dbLesson = lessonsByCourseAndCode[targetCourseSlug]?.[lesson_code];
    }
    if (!dbLesson && targetCourseSlug) {
      dbLesson = lessonsByCourseAndTitle[targetCourseSlug]?.[lesson_name.trim()];
    }

    if (dbLesson) {
      matched++;
      item.sim_strings.forEach((sStr: string) => {
        totalSimPairs++;
        const m = sStr.match(/https:\/\/phet\.colorado\.edu\/sims\/html\/([a-z0-9\-]+)\//);
        if (m) {
          const simKey = 'phet:' + m[1];
          if (simKeyToId[simKey]) {
            matchedSimPairs++;
          } else {
            console.warn('Unknown sim_key:', simKey);
          }
        }
      });
    } else {
      unmatched.push({ line: item.line, courseKey, targetCourseSlug, expectedSlug, lesson_code, lesson_name });
    }
  });

  console.log(`Matched lessons: ${matched} / ${parsedItems.length}`);
  console.log(`Unmatched lessons: ${unmatched.length}`);
  if (unmatched.length > 0) {
    console.log('Sample unmatched:', unmatched.slice(0, 10));
  }
  console.log(`Sim pairs: ${matchedSimPairs} / ${totalSimPairs}`);
}

main().catch(console.error);
