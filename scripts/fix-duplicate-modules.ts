/**
 * Fix duplicate modules — merge lessons into canonical module, delete orphans
 */
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://okpruwomwojoshrbdewg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ'
);

async function main() {
  // Get all subcourses
  const { data: subs } = await supabase.from('sub_courses').select('id,title,slug');
  console.log(`Processing ${subs?.length} subcourses...`);

  let totalDeleted = 0, totalMoved = 0;

  for (const sub of subs || []) {
    const { data: modules } = await supabase.from('modules')
      .select('id,title,slug,order_index')
      .eq('sub_course_id', sub.id)
      .order('order_index');

    if (!modules || modules.length <= 1) continue;

    // Group by order_index (duplicate detection)
    const byOrder = new Map<number, any[]>();
    for (const m of modules) {
      if (!byOrder.has(m.order_index)) byOrder.set(m.order_index, []);
      byOrder.get(m.order_index)!.push(m);
    }

    for (const [orderIdx, group] of byOrder) {
      if (group.length <= 1) continue;

      // Canonical = the one whose slug matches the pattern "slug-uN"
      const subSlug = sub.slug;
      const expectedSlug = `${subSlug}-u${orderIdx}`;
      let canonical = group.find((m: any) => m.slug === expectedSlug);
      if (!canonical) {
        // Fallback: prefer the one that has a non-null slug
        canonical = group.find((m: any) => m.slug && m.slug !== 'None' && m.slug !== 'null');
      }
      if (!canonical) canonical = group[0];

      const duplicates = group.filter((m: any) => m.id !== canonical.id);

      for (const dup of duplicates) {
        // Move lessons to canonical
        const { data: lessons } = await supabase.from('lessons')
          .select('id,title,slug')
          .eq('module_id', dup.id);

        if (lessons && lessons.length > 0) {
          const lessonIds = lessons.map(l => l.id);
          const { error } = await supabase.from('lessons')
            .update({ module_id: canonical.id })
            .in('id', lessonIds);
          if (error) {
            console.log(`  ⚠️  ${sub.slug}: failed to move ${lessons.length} lessons from ${dup.slug} → ${canonical.slug}: ${error.message}`);
          } else {
            console.log(`  ✅ ${sub.slug}: moved ${lessons.length} lessons from ${dup.slug || '(null)'} → ${canonical.slug}`);
            totalMoved += lessons.length;
          }
        }

        // Delete duplicate module
        const { error: delErr } = await supabase.from('modules').delete().eq('id', dup.id);
        if (delErr) {
          console.log(`  ⚠️  ${sub.slug}: failed to delete duplicate module ${dup.slug}: ${delErr.message}`);
        } else {
          totalDeleted++;
        }
      }
    }
  }

  console.log(`\n✅ Done! Moved: ${totalMoved} lessons, Deleted: ${totalDeleted} duplicate modules`);
}

main().catch(err => console.error(err.message));
