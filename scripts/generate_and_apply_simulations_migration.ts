import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { execSync } from 'child_process';

dotenv.config({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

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
  console.log('--- Step 1: Initializing Supabase & PostgreSQL Clients ---');
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
  );

  const pw = process.env.SUPABASE_DB_PASSWORD;
  const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw!)}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

  console.log('--- Step 2: Fetching Database Courses, Modules, Lessons, Simulations ---');
  const slugs = Object.values(courseMapping);
  const { data: courses, error: cErr } = await supabase
    .from('courses')
    .select('id, slug, title')
    .in('slug', slugs);
  if (cErr) throw cErr;

  const courseIdToSlug: Record<string, string> = {};
  const courseSlugToObj: Record<string, any> = {};
  courses!.forEach(c => {
    courseIdToSlug[c.id] = c.slug;
    courseSlugToObj[c.slug] = c;
  });

  const { data: modules, error: mErr } = await supabase
    .from('modules')
    .select('id, course_id, slug, title')
    .in('course_id', courses!.map(c => c.id));
  if (mErr) throw mErr;

  const moduleIdToModule: Record<string, any> = {};
  modules!.forEach(m => (moduleIdToModule[m.id] = m));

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

  const { data: dbSims, error: sErr } = await supabase
    .from('simulations')
    .select('id, sim_key, title, url');
  if (sErr) throw sErr;
  const simKeyToObj: Record<string, any> = {};
  dbSims!.forEach(s => (simKeyToObj[s.sim_key] = s));

  console.log(`Found ${courses!.length} courses, ${allLessons.length} lessons in DB, ${dbSims!.length} simulations in catalog.`);

  console.log('--- Step 3: Parsing and Normalizing CSV Data ---');
  const parsedItemsJson = execSync('python scripts/parse_csv_helper.py', { maxBuffer: 10 * 1024 * 1024 }).toString();
  const parsedItems = JSON.parse(parsedItemsJson);

  interface NormalizedLink {
    lesson_id: string;
    simulation_id: string;
    order_index: number;
    course_slug: string;
    unit_code: string;
    lesson_code: string;
    lesson_name: string;
    sim_key: string;
    sim_title: string;
    sim_url: string;
  }

  const targetLessonIds = new Set<string>();
  const normalizedLinks: NormalizedLink[] = [];
  let duplicateCount = 0;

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

    if (!dbLesson) {
      throw new Error(`Unmatched lesson at CSV line ${item.line}: ${lesson_name} (${expectedSlug})`);
    }

    targetLessonIds.add(dbLesson.id);

    const seenSimKeysForLesson = new Set<string>();
    let currentOrderIndex = 0;

    item.sim_strings.forEach((sStr: string) => {
      const m = sStr.match(/https:\/\/phet\.colorado\.edu\/sims\/html\/([a-z0-9\-]+)\//);
      if (!m) {
        throw new Error(`Invalid PhET url at line ${item.line}: ${sStr}`);
      }
      const simKey = 'phet:' + m[1];
      const simObj = simKeyToObj[simKey];
      if (!simObj) {
        throw new Error(`Simulation key not found in catalog: ${simKey}`);
      }

      if (seenSimKeysForLesson.has(simKey)) {
        duplicateCount++;
        return; // Skip duplicate link for same lesson
      }
      seenSimKeysForLesson.add(simKey);

      normalizedLinks.push({
        lesson_id: dbLesson.id,
        simulation_id: simObj.id,
        order_index: currentOrderIndex++,
        course_slug: targetCourseSlug,
        unit_code,
        lesson_code,
        lesson_name: lesson_name.trim(),
        sim_key: simKey,
        sim_title: simObj.title || '',
        sim_url: simObj.url || '',
      });
    });
  });

  console.log(`Parsed ${parsedItems.length} lesson rows.`);
  console.log(`Target unique lessons count: ${targetLessonIds.size}`);
  console.log(`Normalized simulation links: ${normalizedLinks.length} (Skipped ${duplicateCount} duplicate links)`);

  console.log('--- Step 4: Exporting Normalized CSV ---');
  const csvHeaders = 'lesson_id,simulation_id,order_index,course_slug,unit_code,lesson_code,lesson_name,sim_key,sim_title,sim_url\n';
  const csvRows = normalizedLinks.map(l =>
    `"${l.lesson_id}","${l.simulation_id}",${l.order_index},"${l.course_slug}","${l.unit_code}","${l.lesson_code}","${l.lesson_name.replace(/"/g, '""')}","${l.sim_key}","${l.sim_title.replace(/"/g, '""')}","${l.sim_url}"`
  ).join('\n');
  const fullCsvContent = '\uFEFF' + csvHeaders + csvRows; // UTF-8 with BOM for Excel

  const localCsvPath = path.join(ROOT, 'normalized_lesson_simulations.csv');
  fs.writeFileSync(localCsvPath, fullCsvContent, 'utf8');
  console.log(`Saved normalized CSV locally: ${localCsvPath}`);

  const desktopCsvPath = 'C:\\Users\\har\\Desktop\\normalized_lesson_simulations.csv';
  try {
    fs.writeFileSync(desktopCsvPath, fullCsvContent, 'utf8');
    console.log(`Saved normalized CSV to Desktop: ${desktopCsvPath}`);
  } catch (err: any) {
    console.warn(`Could not save to Desktop: ${err.message}`);
  }

  console.log('--- Step 5: Generating SQL Migration File ---');
  const migrationPath = path.join(ROOT, 'supabase/migrations/20261011000000_update_lesson_simulations.sql');

  const lessonIdsArray = Array.from(targetLessonIds);
  const deleteLessonIdsSql = lessonIdsArray.map(id => `'${id}'`).join(',\n    ');

  const insertValuesSql = normalizedLinks.map(
    l => `  ('${l.lesson_id}', '${l.simulation_id}', ${l.order_index})`
  ).join(',\n');

  const sqlContent = `-- Migration: Update lesson_simulations from normalized PhET catalog CSV
-- Generated at: ${new Date().toISOString()}
-- Total lessons affected: ${targetLessonIds.size}
-- Total simulation links: ${normalizedLinks.length}

BEGIN;

-- 1. Remove stale/inaccurate simulation links for these 723 STEM lessons
DELETE FROM lesson_simulations
WHERE lesson_id IN (
    ${deleteLessonIdsSql}
);

-- 2. Remove any duplicate or stale PhET simulator activities for these lessons
DELETE FROM activities
WHERE parent_type = 'lesson'
  AND type_id IN (SELECT id FROM activity_types WHERE name IN ('external_simulator', 'internal_simulator'))
  AND data->>'sim_key' LIKE 'phet:%'
  AND parent_id IN (
    ${deleteLessonIdsSql}
  );

-- 3. Insert normalized lesson_simulations links
INSERT INTO lesson_simulations (lesson_id, simulation_id, order_index)
VALUES
${insertValuesSql}
ON CONFLICT (lesson_id, simulation_id) DO UPDATE
SET order_index = EXCLUDED.order_index;

COMMIT;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
`;

  fs.writeFileSync(migrationPath, sqlContent, 'utf8');
  console.log(`Generated migration SQL file: ${migrationPath} (${(fs.statSync(migrationPath).size / 1024).toFixed(1)} KB)`);

  console.log('--- Step 6: Executing SQL Migration on Supabase Database ---');
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log('Connected to PostgreSQL pooler.');

  console.log('Executing migration transaction...');
  await client.query(sqlContent);
  console.log('Migration executed successfully!');

  console.log('--- Step 7: Verifying Post-Migration Database State ---');
  const countRes = await client.query('SELECT count(*) FROM lesson_simulations;');
  console.log(`Total rows in lesson_simulations now: ${countRes.rows[0].count}`);

  const courseBreakdownRes = await client.query(`
    SELECT c.slug AS course_slug, count(ls.simulation_id) AS sim_count, count(DISTINCT ls.lesson_id) AS lessons_with_sims
    FROM lesson_simulations ls
    JOIN lessons l ON l.id = ls.lesson_id
    JOIN modules m ON m.id = l.module_id
    JOIN courses c ON c.id = m.course_id
    GROUP BY c.slug
    ORDER BY c.slug;
  `);
  console.log('Post-migration breakdown by course:');
  console.table(courseBreakdownRes.rows);

  await client.end();
  console.log('--- Done! All steps completed successfully ---');
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
