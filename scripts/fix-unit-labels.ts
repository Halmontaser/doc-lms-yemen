import { createClient } from '@supabase/supabase-js';
const s = createClient('https://okpruwomwojoshrbdewg.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ');

const AR = ['الوحدة الأولى','الوحدة الثانية','الوحدة الثالثة','الوحدة الرابعة','الوحدة الخامسة','الوحدة السادسة','الوحدة السابعة','الوحدة الثامنة','الوحدة التاسعة','الوحدة العاشرة','الوحدة الحادية عشرة','الوحدة الثانية عشرة'];

function getUnitNum(slug: string, subSlug: string): number | null {
  const escaped = subSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped + '-?u(\\d+)$', 'i');
  const m = slug.match(re);
  return m ? parseInt(m[1]) : null;
}

async function main() {
  const { data: subs } = await s.from('sub_courses').select('id,slug');
  let n = 0;
  for (const sub of subs || []) {
    const { data: mods } = await s.from('modules').select('id,slug,title,order_index').eq('sub_course_id', sub.id);
    for (const m of mods || []) {
      const un = getUnitNum(m.slug || '', sub.slug);
      if (!un || un < 1 || un > 20) continue;
      const expectedTitle = AR[un - 1] || 'الوحدة ' + un;
      const expectedOrder = un - 1;
      if (m.title !== expectedTitle || m.order_index !== expectedOrder) {
        await s.from('modules').update({ title: expectedTitle, order_index: expectedOrder }).eq('id', m.id);
        n++;
        console.log(`  ${sub.slug}/${m.slug}: "${m.title}" → "${expectedTitle}" order=${expectedOrder}`);
      }
    }
  }
  console.log(`\nFixed ${n} modules`);
}
main();
