import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log('Fetching sub-courses...');
  const { data: subCourses, error: subError } = await supabase
    .from('sub_courses')
    .select('id, slug, metadata, course_id');

  if (subError) {
    console.error('Error fetching sub-courses:', subError);
    return;
  }

  console.log(`Found ${subCourses?.length} sub-courses.`);

  const moduleInserts: any[] = [];
  const lessonInserts: any[] = [];

  for (const sc of subCourses || []) {
    const metadata = sc.metadata as any;
    if (!metadata || !metadata.units) continue;

    const subcourseSlug = sc.slug || metadata.slug || '';
    if (!subcourseSlug) {
      console.warn(`Subcourse ${sc.id} has no slug. Skipping.`);
      continue;
    }

    metadata.units.forEach((unit: any, uIdx: number) => {
      const moduleSlug = `${subcourseSlug}${unit.unit_code}`;
      const moduleId = crypto.randomUUID();

      moduleInserts.push({
        id: moduleId,
        course_id: sc.course_id,
        sub_course_id: sc.id,
        title: unit.unit_name,
        slug: moduleSlug,
        order_index: uIdx,
        metadata: { ...unit, lessons: undefined }
      });

      if (unit.lessons) {
        unit.lessons.forEach((lesson: any, lIdx: number) => {
          const lessonSlug = `${subcourseSlug}${lesson.lesson_code}`;
          lessonInserts.push({
            module_id: moduleId,
            title: lesson.lesson_name,
            slug: lessonSlug,
            order_index: lIdx,
            metadata: lesson
          });
        });
      }
    });
  }

  console.log(`Prepared ${moduleInserts.length} modules and ${lessonInserts.length} lessons.`);

  // Generate SQL
  let sql = '-- Population script generated from sub_courses metadata\n\n';

  sql += 'BEGIN;\n\n';

  // We use DO blocks or simple inserts. Since we have many, I'll use values lists.
  // But since we want to be safe with existing data, maybe UPSERT style SQL.
  
  if (moduleInserts.length > 0) {
      sql += '-- Modules\n';
      for (const m of moduleInserts) {
          sql += `INSERT INTO modules (id, course_id, sub_course_id, title, slug, order_index, metadata)
VALUES ('${m.id}', '${m.course_id}', '${m.sub_course_id}', '${m.title.replace(/'/g, "''")}', '${m.slug}', ${m.order_index}, '${JSON.stringify(m.metadata).replace(/'/g, "''")}')
ON CONFLICT (slug) DO UPDATE SET 
    course_id = EXCLUDED.course_id,
    sub_course_id = EXCLUDED.sub_course_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;\n`;
      }
  }

  if (lessonInserts.length > 0) {
      sql += '\n-- Lessons\n';
      // For lessons, we need the module_id. 
      // But we just generated random ones. If we want stable IDs, we might need a different approach or rely on slug.
      // I'll use a subquery for module_id based on slug.
      for (const l of lessonInserts) {
          // Get the module slug from the lesson slug (or we know it from the logic)
          // Actually, we have the module slug already.
          // Wait, lesson.lesson_code often starts with unit_code (e.g. u1l1).
          // Let's find the unit code part.
          const unitCodeMatch = l.metadata.lesson_code.match(/u\d+/);
          const unitCode = unitCodeMatch ? unitCodeMatch[0] : '';
          const parentSubcourseSlug = l.slug.replace(l.metadata.lesson_code, '');
          const mSlug = `${parentSubcourseSlug}${unitCode}`;

          sql += `INSERT INTO lessons (module_id, title, slug, order_index, metadata)
SELECT id, '${l.title.replace(/'/g, "''")}', '${l.slug}', ${l.order_index}, '${JSON.stringify(l.metadata).replace(/'/g, "''")}'
FROM modules WHERE slug = '${mSlug}'
ON CONFLICT (slug) DO UPDATE SET 
    module_id = EXCLUDED.module_id,
    title = EXCLUDED.title,
    order_index = EXCLUDED.order_index,
    metadata = EXCLUDED.metadata;\n`;
      }
  }

  sql += '\nCOMMIT;';

  fs.writeFileSync('populate_modules_lessons.sql', sql);
  console.log('SQL generated in populate_modules_lessons.sql');

  // Actually perform the upserts
  console.log('Performing upserts in database...');

  // Upsert modules first
  for (const m of moduleInserts) {
    const { error } = await supabase.from('modules').upsert({
      id: m.id,
      course_id: m.course_id,
      sub_course_id: m.sub_course_id,
      title: m.title,
      slug: m.slug,
      order_index: m.order_index,
      metadata: m.metadata
    });
    if (error) console.error(`Error upserting module ${m.slug}:`, error.message);
  }
  console.log('Modules upserted.');

  // Refetch modules to get IDs for lessons (since we used specific IDs, we can just use them)
  // Actually we used m.id which is a crypto.randomUUID() in our code.
  // Wait, if it exists, upsert might use the new ID? No, ON CONFLICT (slug) DO UPDATE.
  // So we should fetch them after or use the slug in a sub-insert logic.
  // Actually, I'll use the generated IDs and hope they stay stable if created now, 
  // or I should fetch existing ones first.
  
  // Better: get all module IDs by slug from DB now.
  const { data: dbModules } = await supabase.from('modules').select('id, slug');
  const moduleSlugToId = new Map(dbModules?.map(m => [m.slug, m.id]));

  for (const l of lessonInserts) {
    const unitCodeMatch = l.metadata.lesson_code.match(/u\d+/);
    const unitCode = unitCodeMatch ? unitCodeMatch[0] : '';
    const parentSubcourseSlug = l.slug.replace(l.metadata.lesson_code, '');
    const mSlug = `${parentSubcourseSlug}${unitCode}`;
    
    const moduleId = moduleSlugToId.get(mSlug);
    if (!moduleId) {
      console.warn(`Could not find module ID for slug ${mSlug}. Skipping lesson ${l.slug}`);
      continue;
    }

    const { error } = await supabase.from('lessons').upsert({
      module_id: moduleId,
      title: l.title,
      slug: l.slug,
      order_index: l.order_index,
      metadata: l.metadata
    });
    if (error) console.error(`Error upserting lesson ${l.slug}:`, error.message);
  }
  console.log('Lessons upserted.');
}

run();
