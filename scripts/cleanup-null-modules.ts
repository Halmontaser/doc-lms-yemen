import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://okpruwomwojoshrbdewg.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ');

async function main() {
  // Delete ALL modules with null/None slug — they're always duplicates
  const { data: bad } = await supabase.from('modules').select('id,title,slug,sub_course_id').or('slug.is.null,slug.eq.None,slug.eq.null');
  console.log(`Found ${bad?.length} null-slug modules to cleanup`);

  for (const mod of bad || []) {
    // Find a valid module in same subcourse with similar title/unit
    const { data: siblings } = await supabase.from('modules')
      .select('id,title,slug,order_index')
      .eq('sub_course_id', mod.sub_course_id)
      .not('slug', 'is', null)
      .neq('slug', 'None')
      .neq('slug', 'null')
      .order('order_index');

    // Move lessons to first valid sibling
    if (siblings && siblings.length > 0) {
      const target = siblings[0];
      const { data: lessons } = await supabase.from('lessons').select('id').eq('module_id', mod.id);
      if (lessons && lessons.length > 0) {
        await supabase.from('lessons').update({ module_id: target.id }).in('id', lessons.map(l=>l.id));
        console.log(`  Moved ${lessons.length} lessons from ${mod.slug || 'null'} → ${target.slug}`);
      }
    }

    // Delete activities for lessons in this module
    const { data: lesIds } = await supabase.from('lessons').select('id').eq('module_id', mod.id);
    if (lesIds && lesIds.length > 0) {
      await supabase.from('activities').delete().eq('parent_type','lesson').in('parent_id', lesIds.map(l=>l.id));
    }
    // Delete lessons
    await supabase.from('lessons').delete().eq('module_id', mod.id);
    // Delete module
    await supabase.from('modules').delete().eq('id', mod.id);
    console.log(`  Deleted module: ${mod.slug || 'null'} "${mod.title}"`);
  }
  console.log(`\nDone!`);
}
main();
