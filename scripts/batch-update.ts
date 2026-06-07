import fs from 'fs';

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';

async function patch(table: string, body: object, slug: string) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?slug=eq.${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}`, 'Prefer': 'return=minimal' },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch { return false; }
}

async function main() {
  const sql = fs.readFileSync('update_database.sql', 'utf-8');
  const lines = sql.split('\n').filter(l => /^UPDATE\s+(modules|lessons)/i.test(l.trim()));

  // Build batches
  const modUpdates: {slug:string, order_index?:number, title?:string}[] = [];
  const lesUpdates: {slug:string, module_id?:string, title?:string, modSlug?:string}[] = [];

  for (const stmt of lines.map(l => l.trim())) {
    let m = stmt.match(/modules\s+SET\s+order_index\s*=\s*(\d+)\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m && m[2] !== 'None') modUpdates.push({ slug: m[2], order_index: parseInt(m[1]) });

    m = stmt.match(/modules\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m && m[2] !== 'None') modUpdates.push({ slug: m[2], title: m[1] });

    m = stmt.match(/lessons\s+SET\s+module_id\s*=\s*\(SELECT\s+id\s+FROM\s+modules\s+WHERE\s+slug\s*=\s*'([^']+)'\)\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m) lesUpdates.push({ slug: m[2], modSlug: m[1] });

    m = stmt.match(/lessons\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m && m[2] !== 'None') lesUpdates.push({ slug: m[2], title: m[1] });
  }

  console.log(`Module updates: ${modUpdates.length}, Lesson updates: ${lesUpdates.length}`);

  // Batch modules in parallel (10 at a time)
  let ok = 0, fail = 0;
  for (let i = 0; i < modUpdates.length; i += 10) {
    const batch = modUpdates.slice(i, i + 10);
    const results = await Promise.all(batch.map(u => patch('modules', u.order_index !== undefined ? { order_index: u.order_index } : { title: u.title! }, u.slug)));
    ok += results.filter(Boolean).length;
    fail += results.filter(r => !r).length;
    if ((i/10) % 5 === 0) console.log(`  modules: ${i}/${modUpdates.length}`);
  }
  console.log(`Modules: ${ok} ok, ${fail} failed`);

  // Batch lessons
  ok = 0; fail = 0;
  for (let i = 0; i < lesUpdates.length; i += 10) {
    const batch = lesUpdates.slice(i, i + 10);
    const toProcess = await Promise.all(batch.map(async u => {
      const body: any = {};
      if (u.modSlug) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/modules?select=id&slug=eq.${encodeURIComponent(u.modSlug)}`, {
          headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` },
        });
        const data = await res.json();
        if (data?.[0]) body.module_id = data[0].id;
        else return null;
      }
      if (u.title) body.title = u.title;
      return { slug: u.slug, body };
    }));
    const results = await Promise.all(toProcess.map(u => u ? patch('lessons', u.body, u.slug) : Promise.resolve(false)));
    ok += results.filter(Boolean).length;
    fail += results.filter(r => !r).length;
  }
  console.log(`Lessons: ${ok} ok, ${fail} failed`);
}

main().catch(err => console.error(err.message));
