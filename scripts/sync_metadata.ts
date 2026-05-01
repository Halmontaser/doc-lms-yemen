import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const METADATA_PATH = './metadata_subcourse.json';
const EMBED_TYPE_ID = 'd395b31e-1ff1-4598-bf93-eb15b7614a9b';

async function sync() {
  if (!fs.existsSync(METADATA_PATH)) {
    console.error('Metadata file not found at ' + METADATA_PATH);
    return;
  }

  const metadata = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf8'));
  const metadataSlugs = Object.keys(metadata);

  // Get list of sub-course IDs that already have at least one module
  const { data: modules } = await supabase.from('modules').select('sub_course_id');
  const subCourseWithModules = new Set(modules?.map(m => m.sub_course_id) || []);

  console.log(`Total sub-courses in metadata: ${metadataSlugs.length}`);
  console.log(`Sub-courses already having modules in DB: ${subCourseWithModules.size}`);

  for (const slug of metadataSlugs) {
    const scData = metadata[slug];
    
    const { data: subCourse, error: scFetchError } = await supabase
      .from('sub_courses')
      .select('id, course_id')
      .eq('slug', slug)
      .maybeSingle();

    if (scFetchError || !subCourse) {
      console.warn(`Sub-course ${slug} not found or error. Skipping.`);
      continue;
    }

    console.log(`+ Processing ${slug}...`);

    // 2. Update metadata
    await supabase.from('sub_courses').update({ 
        metadata: scData
    }).eq('id', subCourse.id);

    // 3. Process Units (Modules)
    if (scData.units) {
      for (let uIdx = 0; uIdx < scData.units.length; uIdx++) {
        const unit = scData.units[uIdx];
        const unitSlug = `${slug}-${unit.unit_code || `u${uIdx + 1}`}`;
        
        const { data: moduleData, error: moduleError } = await supabase
          .from('modules')
          .upsert({
            sub_course_id: subCourse.id,
            course_id: subCourse.course_id,
            title: unit.unit_name,
            slug: unitSlug,
            order_index: uIdx
          }, { onConflict: 'slug' })
          .select()
          .maybeSingle();

        if (moduleError || !moduleData) {
          console.error(`  Error upserting module ${unitSlug}:`, moduleError);
          continue;
        }

        // 4. Process Lessons
        if (unit.lessons) {
          for (let lIdx = 0; lIdx < unit.lessons.length; lIdx++) {
            const lesson = unit.lessons[lIdx];
            const lessonSlug = `${slug}${lesson.lesson_code}`;
            
            const { data: lessonData, error: lessonError } = await supabase
              .from('lessons')
              .upsert({
                module_id: moduleData.id,
                title: lesson.lesson_name,
                slug: lessonSlug,
                order_index: lIdx,
                metadata: {
                    ...lesson,
                    unit_slug: unitSlug,
                    sub_course_slug: slug
                }
              }, { onConflict: 'slug' })
              .select()
              .maybeSingle();

            if (lessonError || !lessonData) {
              console.error(`    Error upserting lesson ${lessonSlug}:`, lessonError);
              continue;
            }

            // 5. Check for html_path and manage activities
            if (lesson.html_path) {
              const activityUrl = `/static-courses/${lesson.html_path.replace(/\\/g, '/')}`;
              
              const { data: existingActivities } = await supabase
                .from('activities')
                .select('id')
                .eq('parent_id', lessonData.id)
                .eq('parent_type', 'lesson')
                .eq('type_id', EMBED_TYPE_ID);

              if (existingActivities && existingActivities.length > 0) {
                await supabase.from('activities').update({
                   title: lesson.lesson_name,
                   data: { url: activityUrl },
                   order_index: 0
                }).eq('id', existingActivities[0].id);
              } else {
                await supabase.from('activities').insert({
                  parent_id: lessonData.id,
                  parent_type: 'lesson',
                  type_id: EMBED_TYPE_ID,
                  title: lesson.lesson_name,
                  data: { url: activityUrl },
                  order_index: 0
                });
              }
            }
          }
        }
      }
    }
  }
  console.log('Sync complete!');
}

sync().catch(error => {
    console.error('Fatal sync error:', error);
});
