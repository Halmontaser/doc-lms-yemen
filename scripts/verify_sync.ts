import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const METADATA_PATH = './metadata_subcourse.json';

async function verify() {
  const metadata = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf8'));
  const slugs = Object.keys(metadata);
  
  let totalMissingModules = 0;
  let totalMissingLessons = 0;

  for (const slug of slugs) {
    const scData = metadata[slug];
    const { data: subCourse } = await supabase
      .from('sub_courses')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();

    if (!subCourse) continue;

    const { data: modules } = await supabase
      .from('modules')
      .select('id, slug')
      .eq('sub_course_id', subCourse.id);

    const moduleCount = modules?.length || 0;
    const expectedModules = scData.units?.length || 0;

    let lessonCount = 0;
    const expectedLessons = scData.units?.reduce((acc: number, u: any) => acc + (u.lessons?.length || 0), 0) || 0;

    if (modules && modules.length > 0) {
      const moduleIds = modules.map(m => m.id);
      const { data: lessons } = await supabase
        .from('lessons')
        .select('id')
        .in('module_id', moduleIds);
      lessonCount = lessons?.length || 0;
    }

    if (moduleCount !== expectedModules || lessonCount !== expectedLessons) {
      console.log(`Mismatch on ${slug}:`);
      console.log(`  Modules: expected ${expectedModules}, got ${moduleCount}`);
      console.log(`  Lessons: expected ${expectedLessons}, got ${lessonCount}`);
      totalMissingModules += expectedModules - moduleCount;
      totalMissingLessons += expectedLessons - lessonCount;
    }
  }

  console.log('Verification complete.');
  console.log(`Total missing modules: ${totalMissingModules}`);
  console.log(`Total missing lessons: ${totalMissingLessons}`);
}

verify().catch(console.error);
