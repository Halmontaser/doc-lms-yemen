import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load from root .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const mapping = {
  'en7p1': 'eng1p1',
  'en8p1': 'eng2p1',
  'en9p1': 'eng3p1',
  'en10p1': 'eng4p1',
  'en11p1': 'eng5p1',
  'en12p1': 'eng6p1'
};

async function updateSlugs() {
  console.log('Starting slug updates...');

  for (const [oldSlug, newSlug] of Object.entries(mapping)) {
    console.log(`\nProcessing ${oldSlug} -> ${newSlug}...`);
    
    // 1. Update Course
    const { data: course, error: cErr } = await supabase
      .from('courses')
      .update({ slug: newSlug })
      .eq('slug', oldSlug)
      .select('id')
      .single();
      
    if (cErr && cErr.code !== 'PGRST116') {
      console.error(`  Error updating course ${oldSlug}:`, cErr);
    } else if (course) {
      console.log(`  Course updated successfully (ID: ${course.id}).`);
    } else {
      console.log(`  Course ${oldSlug} not found or already updated.`);
    }

    // Since we might have already updated the course, let's find the course ID using newSlug
    const { data: currentCourse } = await supabase
      .from('courses')
      .select('id')
      .eq('slug', newSlug)
      .single();

    if (!currentCourse) continue;
    const courseId = currentCourse.id;

    // 2. Update Modules
    const { data: modules } = await supabase
      .from('modules')
      .select('id, slug')
      .eq('course_id', courseId);
      
    if (modules) {
      let modUpdates = 0;
      for (const mod of modules) {
        if (mod.slug && mod.slug.startsWith(oldSlug + '_')) {
          const newModSlug = mod.slug.replace(oldSlug + '_', newSlug + '_');
          await supabase.from('modules').update({ slug: newModSlug }).eq('id', mod.id);
          modUpdates++;
        }
      }
      console.log(`  Updated ${modUpdates} module slugs.`);
    }

    // 3. Update Lessons
    // To find lessons, we query by module_id
    if (modules) {
      let lessUpdates = 0;
      for (const mod of modules) {
        const { data: lessons } = await supabase.from('lessons').select('id, slug, metadata').eq('module_id', mod.id);
        if (lessons) {
          for (const less of lessons) {
            let needsUpdate = false;
            let updatePayload: any = {};
            
            if (less.slug && less.slug.startsWith(oldSlug + '_')) {
              updatePayload.slug = less.slug.replace(oldSlug + '_', newSlug + '_');
              needsUpdate = true;
            }
            
            // Update metadata.lesson_code if it starts with oldSlug
            if (less.metadata && less.metadata.lesson_code && less.metadata.lesson_code.startsWith(oldSlug + '_')) {
              updatePayload.metadata = {
                ...less.metadata,
                lesson_code: less.metadata.lesson_code.replace(oldSlug + '_', newSlug + '_')
              };
              needsUpdate = true;
            }
            
            if (needsUpdate) {
              await supabase.from('lessons').update(updatePayload).eq('id', less.id);
              lessUpdates++;
            }
          }
        }
      }
      console.log(`  Updated ${lessUpdates} lesson slugs and metadata.`);
    }
  }
  
  console.log('\nAll done!');
}

updateSlugs().catch(console.error);
