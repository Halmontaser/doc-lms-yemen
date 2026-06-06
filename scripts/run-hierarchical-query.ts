/**
 * run-hierarchical-query.ts
 * Executes the hierarchical SQL query against Supabase and saves JSON output.
 * Usage: npx tsx scripts/run-hierarchical-query.ts
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Read the SQL file
const sqlPath = path.join(PROJECT_ROOT, 'supabase', 'hierarchical_query.sql');
let sql = fs.readFileSync(sqlPath, 'utf-8');

// Extract just the first query (all courses, no tenant filter)
// Remove comments and get the first SELECT
sql = sql
  .replace(/--.*$/gm, '')           // remove single-line comments
  .replace(/\/\*[\s\S]*?\*\//g, ''); // remove block comments

// Find the query boundaries: from first SELECT to its closing );
// The query ends with: ) AS courses FROM courses c ... WHERE c.status <> 'inactive';
const queryStart = sql.indexOf('SELECT');
if (queryStart === -1) { console.error('❌ No SELECT found'); process.exit(1); }

// Find the matching closing for the outermost json_agg by counting parens
let depth = 0;
let queryEnd = -1;
for (let i = queryStart; i < sql.length; i++) {
  if (sql[i] === '(') depth++;
  if (sql[i] === ')') {
    depth--;
    if (depth === 0) { queryEnd = i + 1; break; }
  }
}
if (queryEnd === -1) { console.error('❌ Could not find query end'); process.exit(1); }

// Extend to include the rest (AS courses FROM ... WHERE ...)
const rest = sql.substring(queryEnd).trim();
const semicolonIdx = rest.indexOf(';');
if (semicolonIdx === -1) { console.error('❌ No semicolon found'); process.exit(1); }

let query = sql.substring(queryStart, queryEnd + semicolonIdx + 2).trim();

// Remove the :tenant_id placeholder
query = query
  .replace(/WHERE\s+c\.tenant_id\s*=\s*:tenant_id\s+AND\s*/i, 'WHERE ')
  .replace(/WHERE\s+c\.tenant_id\s*=\s*:tenant_id\s*;/i, ';')
  .replace(/AND\s+c\.tenant_id\s*=\s*:tenant_id/i, '');

if (!query.endsWith(';')) query += ';';

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';

console.log('🔌 Executing via Supabase SQL API...');

async function main() {
  try {
    console.log('📊 Running hierarchical query...');
    const start = Date.now();

    // Use Supabase Management SQL API
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SERVICE_KEY}`,
        'apikey': SERVICE_KEY,
      },
      body: JSON.stringify({ sql: query }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`❌ HTTP ${response.status}: ${err.substring(0, 300)}`);

      // Fallback: use the REST API to build the hierarchy manually
      console.log('\n🔄 Falling back to REST API assembly...');
      await buildViaRestApi();
      return;
    }

    const result = await response.json();
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    const data = Array.isArray(result) ? result[0]?.courses : result?.courses;

    if (!data) {
      console.log('❌ No data returned, falling back to REST...');
      await buildViaRestApi();
      return;
    }

    const courses = Array.isArray(data) ? data : [data];
    printStats(courses, elapsed);
    saveJson(courses);

  } catch (err: any) {
    console.error('❌ Error:', err.message);
    console.log('\n🔄 Falling back to REST API assembly...');
    await buildViaRestApi();
  }
}

async function buildViaRestApi() {
  const start = Date.now();

  async function fetchAll(table: string, select: string, filter?: string) {
    let all: any[] = [];
    let from = 0;
    const limit = 1000;
    while (true) {
      let url = `${SUPABASE_URL}/rest/v1/${table}?select=${select}&limit=${limit}&offset=${from}`;
      if (filter) url += `&${filter}`;
      const res = await fetch(url, {
        headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` },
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

  // Fetch all data in parallel
  const [courses, subcourses, modules, lessons, activities, activityTypes] = await Promise.all([
    fetchAll('courses', 'id,title,slug,grade,subject,status', 'status=neq.inactive&order=created_at'),
    fetchAll('sub_courses', 'id,title,slug,order_index,course_id', 'order=order_index'),
    fetchAll('modules', 'id,title,slug,order_index,sub_course_id,course_id', 'order=order_index'),
    fetchAll('lessons', 'id,title,slug,order_index,module_id', 'order=order_index'),
    fetchAll('activities', 'id,title,data,order_index,parent_id,type_id', 'parent_type=eq.lesson&order=order_index'),
    fetchAll('activity_types', 'id,name', 'name=eq.embed'),
  ]);

  const embedTypeIds = new Set(activityTypes.map(t => t.id));
  const embedsByLesson = new Map<string, any[]>();
  for (const a of activities) {
    if (!embedTypeIds.has(a.type_id)) continue;
    if (!embedsByLesson.has(a.parent_id)) embedsByLesson.set(a.parent_id, []);
    embedsByLesson.get(a.parent_id)!.push({ id: a.id, title: a.title, data: a.data });
  }

  const lesByModule = new Map<string, any[]>();
  for (const l of lessons) {
    const embeds = embedsByLesson.get(l.id) || [];
    if (!lesByModule.has(l.module_id)) lesByModule.set(l.module_id, []);
    lesByModule.get(l.module_id)!.push({ id: l.id, title: l.title, slug: l.slug, order_index: l.order_index, embeds });
  }

  const modsBySub = new Map<string, any[]>();
  for (const m of modules) {
    const less = lesByModule.get(m.id) || [];
    if (!modsBySub.has(m.sub_course_id)) modsBySub.set(m.sub_course_id, []);
    modsBySub.get(m.sub_course_id)!.push({ id: m.id, title: m.title, slug: m.slug, order_index: m.order_index, lessons: less });
  }

  const subsByCourse = new Map<string, any[]>();
  for (const sc of subcourses) {
    const mods = modsBySub.get(sc.id) || [];
    if (!subsByCourse.has(sc.course_id)) subsByCourse.set(sc.course_id, []);
    subsByCourse.get(sc.course_id)!.push({ id: sc.id, title: sc.title, slug: sc.slug, order_index: sc.order_index, modules: mods });
  }

  const result = courses.map(c => ({
    id: c.id, title: c.title, slug: c.slug, grade: c.grade, subject: c.subject, status: c.status,
    sub_courses: subsByCourse.get(c.id) || [],
  }));

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  printStats(result, elapsed);
  saveJson(result);
}

function printStats(courses: any[], elapsed: string) {
  const totalSubcourses = courses.reduce((s: number, c: any) => s + (c.sub_courses?.length || 0), 0);
  const totalModules = courses.reduce((s: number, c: any) =>
    s + (c.sub_courses || []).reduce((sm: number, sc: any) =>
      sm + (sc.modules?.length || 0), 0), 0);
  const totalLessons = courses.reduce((s: number, c: any) =>
    s + (c.sub_courses || []).reduce((sm: number, sc: any) =>
      sm + (sc.modules || []).reduce((sl: number, m: any) =>
        sl + (m.lessons?.length || 0), 0), 0), 0);
  const totalEmbeds = courses.reduce((s: number, c: any) =>
    s + (c.sub_courses || []).reduce((sm: number, sc: any) =>
      sm + (sc.modules || []).reduce((sl: number, m: any) =>
        sl + (m.lessons || []).reduce((se: number, l: any) =>
          se + (l.embeds?.length || 0), 0), 0), 0), 0);
  console.log(`   ✅ ${courses.length} courses, ${totalSubcourses} subcourses, ${totalModules} modules, ${totalLessons} lessons, ${totalEmbeds} embed activities`);
  console.log(`   ⏱️  ${elapsed}s`);
}

function saveJson(data: any) {
  const outPath = path.join(PROJECT_ROOT, 'course-hierarchy.json');
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf-8');
  const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`\n💾 Saved: ${outPath} (${sizeKB} KB)`);
}

main();
