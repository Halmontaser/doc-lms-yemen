import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function cleanDuplicateActivities() {
  console.log('🔍 Finding duplicate activities per lesson...\n');

  // Get all activities grouped by parent_id
  const { data: activities, error } = await supabase
    .from('activities')
    .select('id, parent_id, title, data, order_index, created_at')
    .eq('parent_type', 'lesson')
    .order('parent_id')
    .order('order_index', { ascending: true });

  if (error || !activities) {
    console.error('Error fetching activities:', error?.message);
    return;
  }

  // Group by parent_id
  const groups = new Map<string, typeof activities>();
  for (const a of activities) {
    if (!groups.has(a.parent_id)) groups.set(a.parent_id, []);
    groups.get(a.parent_id)!.push(a);
  }

  const duplicates = [...groups.entries()].filter(([, acts]) => acts.length > 1);
  console.log(`Total activities: ${activities.length}`);
  console.log(`Unique lessons: ${groups.size}`);
  console.log(`Lessons with duplicates: ${duplicates.length}`);
  
  if (duplicates.length === 0) {
    console.log('✅ No duplicates found. Clean!');
    return;
  }

  // For each lesson with duplicates, keep the first, delete the rest
  const toDelete: string[] = [];
  const keepSummary: string[] = [];

  for (const [parentId, acts] of duplicates) {
    const keep = acts[0];  // Keep first (lowest order_index)
    const remove = acts.slice(1);
    
    toDelete.push(...remove.map(a => a.id));
    keepSummary.push(`  Lesson ${parentId.substring(0,8)}: keeping "${keep.title?.substring(0,30)}" (${acts.length} total, deleting ${remove.length})`);
  }

  console.log(`\nWill DELETE ${toDelete.length} duplicate activities, keeping 1 per lesson.\n`);
  
  // Preview first 10
  keepSummary.slice(0, 10).forEach(s => console.log(s));
  if (keepSummary.length > 10) console.log(`  ... and ${keepSummary.length - 10} more`);

  // Delete in batches of 50
  console.log(`\n🗑️  Deleting ${toDelete.length} duplicates...`);
  
  let deleted = 0;
  for (let i = 0; i < toDelete.length; i += 50) {
    const batch = toDelete.slice(i, i + 50);
    const { error: delErr } = await supabase
      .from('activities')
      .delete()
      .in('id', batch);
    
    if (delErr) {
      console.error(`  ❌ Batch ${i/50 + 1} failed: ${delErr.message}`);
    } else {
      deleted += batch.length;
      console.log(`  ✓ Deleted batch ${i/50 + 1} (${batch.length} activities) — total: ${deleted}`);
    }
  }

  console.log(`\n✅ Cleanup complete! Deleted ${deleted}/${toDelete.length} duplicate activities.`);
  console.log(`   Before: ${activities.length} activities`);
  console.log(`   After:  ~${activities.length - deleted} activities`);
}

cleanDuplicateActivities().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
