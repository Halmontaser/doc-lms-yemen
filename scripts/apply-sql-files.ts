/**
 * apply-sql-files.ts — Executes SQL files against Supabase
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

let totalDeleted = 0;
let totalUpdated = 0;
let totalErrors = 0;

async function main() {
  // ── FILE 1: Delete duplicate activities ──
  console.log('📄 delete_duplicate_activities.sql');
  const delPath = path.join(PROJECT_ROOT, 'delete_duplicate_activities.sql');
  if (fs.existsSync(delPath)) {
    const sql = fs.readFileSync(delPath, 'utf-8');
    // Extract all UUIDs
    const allIds = sql.match(/'([a-f0-9-]{36})'/g);
    if (allIds) {
      const ids = [...new Set(allIds.map((s: string) => s.replace(/'/g, '')))];
      console.log(`   ${ids.length} unique duplicate activity IDs to delete`);

      // Delete in batches of 100
      for (let i = 0; i < ids.length; i += 100) {
        const batch = ids.slice(i, i + 100);
        const { error } = await supabase.from('activities').delete().in('id', batch);
        if (error) {
          console.log(`   ⚠️  Batch ${i}: ${error.message}`);
          totalErrors++;
        } else {
          console.log(`   ✅ Batch ${Math.floor(i/100)+1}/${Math.ceil(ids.length/100)}: deleted ${batch.length}`);
          totalDeleted += batch.length;
        }
        await new Promise(r => setTimeout(r, 300));
      }
    }
  }

  // ── FILE 2: Update database ──
  console.log('\n📄 update_database.sql');
  const updPath = path.join(PROJECT_ROOT, 'update_database.sql');
  if (fs.existsSync(updPath)) {
    const sql = fs.readFileSync(updPath, 'utf-8');

    // Extract UPDATE sub_courses
    const subUpdates = sql.match(/UPDATE\s+sub_courses\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/g);
    if (subUpdates) {
      console.log(`   ${subUpdates.length} sub_course title updates`);
      for (const stmt of subUpdates) {
        const m = stmt.match(/SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/);
        if (m) {
          const { error } = await supabase.from('sub_courses').update({ title: m[1] }).eq('slug', m[2]);
          if (error) totalErrors++;
          else totalUpdated++;
        }
      }
      console.log(`   ✅ ${totalUpdated} sub_course titles updated`);
    }

    // Extract UPDATE modules (title and order_index)
    const modTitleUpdates = sql.match(/UPDATE\s+modules\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/g);
    if (modTitleUpdates) {
      let modCount = 0;
      for (const stmt of modTitleUpdates) {
        const m = stmt.match(/SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/);
        if (m) {
          const { error } = await supabase.from('modules').update({ title: m[1] }).eq('slug', m[2]);
          if (error) totalErrors++; else modCount++;
        }
      }
      console.log(`   ✅ ${modCount} module titles updated`);
      totalUpdated += modCount;
    }

    const modOrderUpdates = sql.match(/UPDATE\s+modules\s+SET\s+order_index\s*=\s*(\d+)\s+WHERE\s+slug\s*=\s*'([^']+)'/g);
    if (modOrderUpdates) {
      let modCount = 0;
      for (const stmt of modOrderUpdates) {
        const m = stmt.match(/SET\s+order_index\s*=\s*(\d+)\s+WHERE\s+slug\s*=\s*'([^']+)'/);
        if (m) {
          const { error } = await supabase.from('modules').update({ order_index: parseInt(m[1]) }).eq('slug', m[2]);
          if (error) totalErrors++; else modCount++;
        }
      }
      console.log(`   ✅ ${modCount} module order_index updated`);
      totalUpdated += modCount;
    }

    // Extract UPDATE lessons (title and module_id)
    const lesTitleUpdates = sql.match(/UPDATE\s+lessons\s+SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/g);
    if (lesTitleUpdates) {
      let lesCount = 0;
      for (const stmt of lesTitleUpdates) {
        const m = stmt.match(/SET\s+title\s*=\s*'([^']+)'\s+WHERE\s+slug\s*=\s*'([^']+)'/);
        if (m) {
          const { error } = await supabase.from('lessons').update({ title: m[1] }).eq('slug', m[2]);
          if (error) totalErrors++; else lesCount++;
        }
      }
      console.log(`   ✅ ${lesCount} lesson titles updated`);
      totalUpdated += lesCount;
    }

    // UPDATE lessons SET module_id = (SELECT ...) WHERE slug = '...'
    const lesModUpdates = sql.match(/UPDATE\s+lessons\s+SET\s+module_id\s*=\s*\(SELECT\s+id\s+FROM\s+modules\s+WHERE\s+slug\s*=\s*'([^']+)'\)\s+WHERE\s+slug\s*=\s*'([^']+)'/g);
    if (lesModUpdates) {
      let lesCount = 0;
      for (const stmt of lesModUpdates) {
        const m = stmt.match(/modules\s+WHERE\s+slug\s*=\s*'([^']+)'\)\s+WHERE\s+slug\s*=\s*'([^']+)'/);
        if (m) {
          // Get the module ID first
          const { data: mod } = await supabase.from('modules').select('id').eq('slug', m[1]).single();
          if (mod) {
            const { error } = await supabase.from('lessons').update({ module_id: mod.id }).eq('slug', m[2]);
            if (error) totalErrors++; else lesCount++;
          }
        }
      }
      console.log(`   ✅ ${lesCount} lesson module_id reassigned`);
      totalUpdated += lesCount;
    }

    // Handle DELETE statements (orphan module/lesson cleanup)
    const delStmts = sql.match(/DELETE\s+FROM\s+(modules|lessons|activities)[^;]+;/gi);
    if (delStmts) {
      console.log(`   ${delStmts.length} cleanup DELETE statements`);
      for (const stmt of delStmts) {
        if (stmt.includes('WHERE slug =')) {
          const m = stmt.match(/DELETE\s+FROM\s+(\w+)\s+WHERE\s+slug\s*=\s*'([^']+)'/i);
          if (m) {
            const table = m[1];
            const slug = m[2];
            const { error } = await supabase.from(table).delete().eq('slug', slug);
            if (error) {
              // Non-fatal — may already be deleted
            } else {
              totalDeleted++;
            }
          }
        }
      }
      console.log(`   ✅ cleanup DELETEs processed`);
    }
  }

  console.log(`\n═══════════════════════════════════`);
  console.log(`✅ Done! Deleted: ${totalDeleted}, Updated: ${totalUpdated}, Errors: ${totalErrors}`);
}

main().catch(err => { console.error('❌', err.message); process.exit(1); });
