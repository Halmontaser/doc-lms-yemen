/**
 * Fix module titles, order_index, and metadata for all subcourses
 */
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://okpruwomwojoshrbdewg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ'
);

const AR_UNITS = [
  'الوحدة الأولى', 'الوحدة الثانية', 'الوحدة الثالثة', 'الوحدة الرابعة',
  'الوحدة الخامسة', 'الوحدة السادسة', 'الوحدة السابعة', 'الوحدة الثامنة',
  'الوحدة التاسعة', 'الوحدة العاشرة', 'الوحدة الحادية عشرة', 'الوحدة الثانية عشرة',
  'الوحدة الثالثة عشرة', 'الوحدة الرابعة عشرة', 'الوحدة الخامسة عشرة',
  'الوحدة السادسة عشرة', 'الوحدة السابعة عشرة', 'الوحدة الثامنة عشرة',
  'الوحدة التاسعة عشرة', 'الوحدة العشرون',
];

async function main() {
  const { data: subs } = await supabase.from('sub_courses').select('id,title,slug');

  let fixed = 0;
  for (const sub of subs || []) {
    const { data: modules } = await supabase.from('modules')
      .select('id,title,slug,order_index,metadata')
      .eq('sub_course_id', sub.id)
      .order('order_index');

    if (!modules || modules.length === 0) continue;

    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      const expectedTitle = AR_UNITS[i] || `الوحدة ${i + 1}`;
      const expectedOrder = i;

      // Skip if already correct
      if (mod.title === expectedTitle && mod.order_index === expectedOrder && mod.slug) continue;

      const updates: any = {};
      if (mod.title !== expectedTitle) updates.title = expectedTitle;
      if (mod.order_index !== expectedOrder) updates.order_index = expectedOrder;

      // Fix null slug
      if (!mod.slug || mod.slug === 'None' || mod.slug === 'null') {
        const cleanSlug = `${sub.slug}-u${i + 1}`;
        // Check if slug already exists for another module
        const exists = modules.some(m => m.id !== mod.id && m.slug === cleanSlug);
        updates.slug = exists ? `${sub.slug}-u${i + 1}-${Date.now().toString(36)}` : cleanSlug;
      }

      if (Object.keys(updates).length > 0) {
        await supabase.from('modules').update(updates).eq('id', mod.id);
        fixed++;
        console.log(`  ${sub.slug}/${mod.slug || '(null)'} → "${expectedTitle}" order=${expectedOrder}`);
      }
    }
  }

  console.log(`\n✅ Fixed ${fixed} modules across ${subs?.length} subcourses`);
}

main().catch(err => console.error(err.message));
