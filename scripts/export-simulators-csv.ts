/**
 * Export simulator activities as CSV from Supabase.
 * Usage: npx tsx scripts/export-simulators-csv.ts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

async function fetchAll(table: string, select: string, filter?: string) {
  let all: any[] = [];
  let from = 0;
  const limit = 1000;
  while (true) {
    let url = `${SUPABASE_URL}/rest/v1/${table}?select=${select}&limit=${limit}&offset=${from}`;
    if (filter) url += `&${filter}`;
    const res = await fetch(url, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    });
    if (!res.ok) throw new Error(`${table}: ${res.status}`);
    const data = await res.json();
    if (!data || data.length === 0) break;
    all = all.concat(data);
    if (data.length < limit) break;
    from += limit;
  }
  return all;
}

async function main() {
  console.log('🔌 Fetching simulator activities...');

  // Get simulator type IDs
  const types = await fetchAll('activity_types', 'id,name', 'name=in.(external_simulator,internal_simulator)');
  const typeIds = new Set(types.map(t => t.id));
  const typeNameById = new Map(types.map(t => [t.id, t.name]));
  console.log(`   Simulator types: ${types.map(t => t.name).join(', ')}`);

  // Fetch all activities
  const activities = await fetchAll('activities', 'id,title,data,order_index,parent_type,parent_id,type_id,is_published,xp_reward,created_at');

  // Filter to simulators only
  const sims = activities.filter(a => typeIds.has(a.type_id));
  console.log(`   Total simulator activities: ${sims.length}`);

  // Collect parent IDs
  const lessonIds = [...new Set(sims.filter(a => a.parent_type === 'lesson').map(a => a.parent_id))];
  const unitIds = [...new Set(sims.filter(a => a.parent_type === 'unit').map(a => a.parent_id))];

  // Fetch lessons and their modules
  const lessonMap = new Map<string, any>();
  if (lessonIds.length > 0) {
    const lessons = await fetchAll('lessons', 'id,title,slug,order_index,module_id', `id=in.(${lessonIds.join(',')})`);
    for (const l of lessons) lessonMap.set(l.id, l);
  }

  // Fetch modules
  const moduleIds = [...new Set([...Array.from(lessonMap.values()).map(l => l.module_id), ...unitIds])];
  const moduleMap = new Map<string, any>();
  if (moduleIds.length > 0) {
    const modules = await fetchAll('modules', 'id,title,slug,order_index,sub_course_id,course_id', `id=in.(${moduleIds.join(',')})`);
    for (const m of modules) moduleMap.set(m.id, m);
  }

  // Fetch subcourses
  const subIds = [...new Set(Array.from(moduleMap.values()).map(m => m.sub_course_id).filter(Boolean))];
  const subMap = new Map<string, any>();
  if (subIds.length > 0) {
    const subs = await fetchAll('sub_courses', 'id,title,slug,course_id', `id=in.(${subIds.join(',')})`);
    for (const s of subs) subMap.set(s.id, s);
  }

  // Fetch courses
  const courseIds = [...new Set([
    ...Array.from(moduleMap.values()).map(m => m.course_id),
    ...Array.from(subMap.values()).map(s => s.course_id),
  ])];
  const courseMap = new Map<string, any>();
  if (courseIds.length > 0) {
    const courses = await fetchAll('courses', 'id,title,slug,grade,subject', `id=in.(${courseIds.join(',')})`);
    for (const c of courses) courseMap.set(c.id, c);
  }

  // Build rows
  const rows: string[][] = [];
  for (const sim of sims) {
    let courseTitle = '', subcourseTitle = '', moduleTitle = '', lessonTitle = '';

    if (sim.parent_type === 'lesson') {
      const lesson = lessonMap.get(sim.parent_id);
      if (lesson) {
        lessonTitle = lesson.title;
        const mod = moduleMap.get(lesson.module_id);
        if (mod) {
          moduleTitle = mod.title;
          const sub = subMap.get(mod.sub_course_id);
          const course = courseMap.get(mod.course_id);
          if (sub) subcourseTitle = sub.title;
          if (course) courseTitle = course.title;
        }
      }
    } else if (sim.parent_type === 'unit') {
      const mod = moduleMap.get(sim.parent_id);
      if (mod) {
        moduleTitle = mod.title;
        const sub = subMap.get(mod.sub_course_id);
        const course = courseMap.get(mod.course_id);
        if (sub) subcourseTitle = sub.title;
        if (course) courseTitle = course.title;
      }
    }

    const data = sim.data || {};
    const url = data.url || data.js_url || data.html || '';
    const simType = typeNameById.get(sim.type_id) || 'unknown';

    rows.push([
      sim.id,
      sim.title || '',
      simType,
      url,
      sim.is_published ? 'yes' : 'no',
      String(sim.xp_reward || 0),
      courseTitle,
      subcourseTitle,
      moduleTitle,
      lessonTitle,
    ]);
  }

  // Sort by course → subcourse → module → lesson
  rows.sort((a, b) => {
    for (let i = 6; i <= 9; i++) {
      const cmp = a[i].localeCompare(b[i], 'ar');
      if (cmp !== 0) return cmp;
    }
    return 0;
  });

  // Write CSV
  const header = 'id,title,type,url,is_published,xp_reward,course,subcourse,module,lesson';
  const csvLines = [header, ...rows.map(r => r.map(c => `"${(c || '').replace(/"/g, '""')}"`).join(','))];
  const csv = csvLines.join('\n');

  const outPath = path.join(PROJECT_ROOT, 'simulators.csv');
  fs.writeFileSync(outPath, '\ufeff' + csv, 'utf-8'); // BOM for Excel Arabic
  console.log(`\n💾 Saved: ${outPath}`);
  console.log(`   ${rows.length} simulator activities exported`);
}

main().catch(err => { console.error('❌', err.message); process.exit(1); });
