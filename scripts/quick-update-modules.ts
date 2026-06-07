/**
 * Quick module order_index updater
 */
import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

async function main() {
  const sql = fs.readFileSync('update_database.sql', 'utf-8');
  const lines = sql.split('\n').filter(l => /^UPDATE\s+(modules|lessons)/i.test(l.trim()));

  let modOrder = 0, modTitle = 0, lesModId = 0, lesTitle = 0, skipped = 0, errors = 0;

  for (const line of lines) {
    const stmt = line.trim();
    
    // UPDATE modules SET order_index = N WHERE slug = 'X'
    let m = stmt.match(/UPDATE\s+modules\s+SET\s+order_index\s*=\s*(\d+)\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m) {
      const [_, orderIdx, slug] = m;
      if (slug === 'None') { skipped++; continue; }
      const { error } = await supabase.from('modules').update({ order_index: parseInt(orderIdx) }).eq('slug', slug);
      if (error) { errors++; } else { modOrder++; }
      continue;
    }

    // UPDATE modules SET title = 'X' WHERE slug = 'Y'
    m = stmt.match(/UPDATE\s+modules\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m) {
      const [_, title, slug] = m;
      if (slug === 'None') { skipped++; continue; }
      const { error } = await supabase.from('modules').update({ title }).eq('slug', slug);
      if (error) { errors++; } else { modTitle++; }
      continue;
    }

    // UPDATE lessons SET module_id = (SELECT id FROM modules WHERE slug = 'X') WHERE slug = 'Y'
    m = stmt.match(/UPDATE\s+lessons\s+SET\s+module_id\s*=\s*\(SELECT\s+id\s+FROM\s+modules\s+WHERE\s+slug\s*=\s*'([^']+)'\)\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m) {
      const [_, modSlug, lesSlug] = m;
      const { data: mod } = await supabase.from('modules').select('id').eq('slug', modSlug).single();
      if (mod) {
        const { error } = await supabase.from('lessons').update({ module_id: mod.id }).eq('slug', lesSlug);
        if (error) { errors++; } else { lesModId++; }
      } else { errors++; }
      continue;
    }

    // UPDATE lessons SET title = 'X' WHERE slug = 'Y'
    m = stmt.match(/UPDATE\s+lessons\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
    if (m) {
      const [_, title, slug] = m;
      if (slug === 'None') { skipped++; continue; }
      const { error } = await supabase.from('lessons').update({ title }).eq('slug', slug);
      if (error) { errors++; } else { lesTitle++; }
      continue;
    }
  }

  console.log(`Modules order_index: ${modOrder}, title: ${modTitle}`);
  console.log(`Lessons module_id: ${lesModId}, title: ${lesTitle}`);
  console.log(`Skipped (slug=None): ${skipped}, Errors: ${errors}`);
}

main().catch(err => console.error(err.message));
