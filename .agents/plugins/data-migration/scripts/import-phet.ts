import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const envPath = fs.existsSync('.env') ? '.env' : '../../../../.env';
dotenv.config({ path: envPath });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log("Loading activity types...");
  const { data: activityTypes } = await supabase.from('activity_types').select('id, name');
  
  // Assuming a 'phet_simulation' or 'interactive' type exists, fallback to a generic or custom one.
  let phetType = activityTypes!.find(t => t.name === 'interactive' || t.name === 'phet_simulation');
  if (!phetType) {
     console.log("Creating 'interactive' activity type...");
     const { data: newType } = await supabase.from('activity_types').insert({ name: 'interactive' }).select().single();
     phetType = newType;
  }

  // Determine which mapping file to use.
  // Prefer user-exported mappings if they exist, otherwise use top AI suggestions.
  let mappings = {};
  if (fs.existsSync('phet-lessons-mapping.json')) {
      console.log("Using user-exported phet-lessons-mapping.json...");
      mappings = JSON.parse(fs.readFileSync('phet-lessons-mapping.json', 'utf-8'));
  } else if (fs.existsSync('phet-classification-suggestions.json')) {
      console.log("Using top AI suggestions from phet-classification-suggestions.json...");
      const suggestions = JSON.parse(fs.readFileSync('phet-classification-suggestions.json', 'utf-8'));
      for (const sim of suggestions) {
          if (sim.suggestions && sim.suggestions.length > 0) {
              // Take the highest scoring suggestion
              mappings[sim.sim_key] = [sim.suggestions[0].lesson_id];
          }
      }
  } else {
      console.error("No mapping files found. Run the classification tools first.");
      process.exit(1);
  }

  // Load simulations seed to get full metadata (url, etc)
  const simsSeed = JSON.parse(fs.readFileSync('simulations-seed.json', 'utf-8'));
  const simMap = new Map();
  for (const sim of simsSeed) simMap.set(sim.sim_key, sim);

  // We need to fetch all lessons to resolve lesson_id (the file uses subject_unit_lesson format, e.g., 'phy10_u1_l1')
  // We need a robust way to map lesson_code strings back to db UUIDs.
  console.log("Loading DB structure to resolve lesson keys...");
  const { data: courses } = await supabase.from('courses').select('id, slug, tenant_id');
  const scMap = new Map();
  courses?.forEach(sc => scMap.set(sc.slug, sc));

  const { data: modules } = await supabase.from('modules').select('id, course_id, order_index');
  const { data: lessons } = await supabase.from('lessons').select('id, module_id, order_index');
  
  let successCount = 0;
  let failCount = 0;

  for (const [simKey, lessonKeys] of Object.entries(mappings)) {
      if (!Array.isArray(lessonKeys) || lessonKeys.length === 0) continue;
      
      const simData = simMap.get(simKey);
      if (!simData) continue;

      for (const rawLessonKey of lessonKeys as string[]) {
          // rawLessonKey e.g. "phy11_u2_l3" or similar
          const parts = rawLessonKey.split('_');
          if (parts.length !== 3) {
             console.warn(`Unrecognized lesson key format: ${rawLessonKey}`);
             continue;
          }
          
          let [courseSlug, unitCode, lessonCode] = parts;
          
          // Helper to normalize the slug (e.g. phy10 -> phy10p1 or whatever the DB uses)
          let dbSlug = courseSlug;
          if (!scMap.has(dbSlug) && scMap.has(dbSlug + 'p1')) dbSlug += 'p1';
          if (!scMap.has(dbSlug) && scMap.has(dbSlug + 'p2')) dbSlug += 'p2';

          const course = scMap.get(dbSlug);
          if (!course) {
              console.warn(`Course not found for slug: ${courseSlug} (tried ${dbSlug})`);
              failCount++;
              continue;
          }

          // Parse unit and lesson indexes
          const unitMatch = unitCode.match(/\d+/);
          const lessMatch = lessonCode.match(/\d+/);
          if (!unitMatch || !lessMatch) continue;

          const unitIndex = parseInt(unitMatch[0], 10) - 1;
          const lessonIndex = parseInt(lessMatch[0], 10) - 1;

          // Find module
          const mod = modules?.find(m => m.course_id === course.id && m.order_index === unitIndex);
          if (!mod) {
              console.warn(`Module index ${unitIndex} not found for course ${dbSlug}`);
              failCount++;
              continue;
          }

          // Find lesson
          const dbLesson = lessons?.find(l => l.module_id === mod.id && l.order_index === lessonIndex);
          if (!dbLesson) {
              console.warn(`Lesson index ${lessonIndex} not found in module ${mod.id}`);
              failCount++;
              continue;
          }

          // Check if activity already exists
          const { data: existingAct } = await supabase.from('activities')
              .select('id')
              .eq('parent_id', dbLesson.id)
              .eq('parent_type', 'lesson')
              .eq('title', simData.title)
              .limit(1);

          if (existingAct && existingAct.length > 0) {
              console.log(`Simulation ${simData.title} already exists on this lesson. Skipping.`);
              continue;
          }

          // Insert the activity
          const { error: actError } = await supabase.from('activities').insert({
              type_id: phetType.id,
              title: simData.title,
              parent_type: 'lesson',
              parent_id: dbLesson.id,
              data: { 
                  variant: 'phet', 
                  url: simData.url, 
                  description: simData.description,
                  sim_key: simData.sim_key
              },
              is_published: true,
              is_required: false
          });

          if (actError) {
              console.error(`Failed to insert activity for ${simData.title}:`, actError);
              failCount++;
          } else {
              successCount++;
              console.log(`Linked ${simData.title} -> Lesson: ${rawLessonKey}`);
          }
      }
  }
  
  console.log(`\nImport complete! Successfully linked: ${successCount}, Failed: ${failCount}`);
}

run().catch(console.error);
