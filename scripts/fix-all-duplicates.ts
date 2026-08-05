import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://okpruwomwojoshrbdewg.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ');

const AR_UNITS = ['الوحدة الأولى','الوحدة الثانية','الوحدة الثالثة','الوحدة الرابعة','الوحدة الخامسة','الوحدة السادسة','الوحدة السابعة','الوحدة الثامنة','الوحدة التاسعة','الوحدة العاشرة','الوحدة الحادية عشرة','الوحدة الثانية عشرة','الوحدة الثالثة عشرة','الوحدة الرابعة عشرة','الوحدة الخامسة عشرة','الوحدة السادسة عشرة','الوحدة السابعة عشرة','الوحدة الثامنة عشرة','الوحدة التاسعة عشرة','الوحدة العشرون'];

/** Extract unit number from module slug like "bioearth12-u3" or "bioearth12u3" */
function extractUnitNum(slug: string, subSlug: string): number | null {
  // Pattern: subSlug-uN or subSluguN
  const re = new RegExp(`${subSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-?u(\\d+)`, 'i');
  const m = slug?.match(re);
  return m ? parseInt(m[1]) : null;
}

async function main() {
  const { data: subs } = await supabase.from('sub_courses').select('id,title,slug');

  let totalMoved = 0, totalDeleted = 0;
  for (const sub of subs || []) {
    const { data: mods } = await supabase.from('modules')
      .select('id,title,slug,order_index')
      .eq('sub_course_id', sub.id)
      .order('order_index');

    if (!mods || mods.length <= 1) continue;

    // Parse unit numbers from slugs
    const withUnits = mods.map(m => ({
      ...m,
      unitNum: extractUnitNum(m.slug, sub.slug)
    }));

    // Find modules without parseable unit numbers — these are likely very wrong
    const unparseable = withUnits.filter(m => m.unitNum === null);
    if (unparseable.length > 0 && withUnits.length > unparseable.length) {
      // Assign lessons to nearest unit module, delete this one
      for (const bad of unparseable) {
        const target = withUnits.find(m => m.unitNum !== null && m.id !== bad.id);
        if (!target) continue;
        const { data: lessons } = await supabase.from('lessons').select('id').eq('module_id', bad.id);
        if (lessons?.length) {
          await supabase.from('lessons').update({ module_id: target.id }).in('id', lessons.map(l=>l.id));
          totalMoved += lessons.length;
        }
        await supabase.from('lessons').delete().eq('module_id', bad.id);
        await supabase.from('modules').delete().eq('id', bad.id);
        totalDeleted++;
        console.log(`  ${sub.slug}: deleted unparseable "${bad.slug}" → ${target.slug}`);
      }
    }

    // Re-fetch after cleanup
    const { data: fresh } = await supabase.from('modules')
      .select('id,title,slug,order_index')
      .eq('sub_course_id', sub.id)
      .order('order_index');

    if (!fresh || fresh.length <= 1) continue;

    // Group by unit number — detect duplicates
    const freshWithUnits = fresh.map(m => ({
      ...m,
      unitNum: extractUnitNum(m.slug, sub.slug)
    }));

    const byUnit = new Map<number, any[]>();
    for (const m of freshWithUnits) {
      if (m.unitNum === null) continue;
      if (!byUnit.has(m.unitNum)) byUnit.set(m.unitNum, []);
      byUnit.get(m.unitNum)!.push(m);
    }

    for (const [unitNum, group] of byUnit) {
      if (group.length <= 1) continue;

      // Canonical = slug matches "subSlug-uN" exactly
      const canonicalSlug = `${sub.slug}-u${unitNum}`;
      let canonical = group.find((m: any) => m.slug === canonicalSlug);
      if (!canonical) canonical = group[0]; // fallback to first

      for (const dup of group) {
        if (dup.id === canonical.id) continue;
        const { data: lessons } = await supabase.from('lessons').select('id').eq('module_id', dup.id);
        if (lessons?.length) {
          await supabase.from('lessons').update({ module_id: canonical.id }).in('id', lessons.map(l=>l.id));
          totalMoved += lessons.length;
        }
        await supabase.from('lessons').delete().eq('module_id', dup.id);
        await supabase.from('modules').delete().eq('id', dup.id);
        totalDeleted++;
        console.log(`  ${sub.slug}: merged ${dup.slug} → ${canonical.slug} (unit ${unitNum})`);
      }
    }

    // Final: re-index order_index to match unit number, set clean title
    const { data: final } = await supabase.from('modules')
      .select('id,title,slug,order_index')
      .eq('sub_course_id', sub.id)
      .order('order_index');

    if (final) {
      let idx = 0;
      for (const m of final) {
        const un = extractUnitNum(m.slug, sub.slug);
        if (un === null) continue;
        const expectedTitle = AR_UNITS[un - 1] || `الوحدة ${un}`;
        const expectedOrder = un - 1;
        if (m.order_index !== expectedOrder || m.title !== expectedTitle) {
          await supabase.from('modules').update({ order_index: expectedOrder, title: expectedTitle }).eq('id', m.id);
        }
        idx++;
      }
    }
  }

  console.log(`\n✅ Done! Moved: ${totalMoved} lessons, Deleted: ${totalDeleted} duplicates`);
}
main().catch(err => console.error(err.message));
