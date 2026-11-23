import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function checkHierarchy() {
  // Let's check sub_courses table count
  const { count: scCount } = await supabase.from('sub_courses').select('*', { count: 'exact' });
  console.log('sub_courses count:', scCount);

  // Let's check ar7p1 modules
  const { data: arMods } = await supabase
    .from('modules')
    .select('id, course_id, title, slug, order_index, sub_course_id')
    .eq('course_id', 'c478f72c-8c5f-4909-a492-d268ead63f5d')
    .order('order_index');
  console.log('ar7p1 modules count:', arMods?.length);
  console.log('ar7p1 modules sample:', arMods?.slice(0, 3));

  if (arMods && arMods.length > 0) {
    const { data: arLessons } = await supabase
      .from('lessons')
      .select('id, module_id, title, slug, order_index, metadata')
      .eq('module_id', arMods[0].id)
      .order('order_index');
    console.log('ar7p1 first module lessons:', arLessons?.map(l => ({ id: l.id, title: l.title, slug: l.slug, order: l.order_index, metaKeys: Object.keys(l.metadata || {}) })));
  }

  // Let's check other courses that have modules, e.g. math7p1, geo7p1, etc.
  const { data: m7Mods } = await supabase
    .from('modules')
    .select('id, course_id, title, slug')
    .eq('slug', 'math7p1_u1');
  console.log('math7p1_u1 module:', m7Mods);
}

checkHierarchy().catch(console.error);
