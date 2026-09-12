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
  const args = process.argv.slice(2);
  const mappingFile = args[0] || 'phet-lessons-mapping.json';
  const seedFile = args[1] || 'simulations-seed.json';

  if (!fs.existsSync(mappingFile) || !fs.existsSync(seedFile)) {
      console.error(`Missing files! Make sure ${mappingFile} and ${seedFile} exist.`);
      console.log(`Usage: npx tsx import-interactive.ts <mapping_json_file> <seed_json_file>`);
      process.exit(1);
  }

  console.log("Loading activity types...");
  let { data: interactiveTypes } = await supabase.from('activity_types').select('id, name').eq('name', 'external_simulator');
  let interactiveType = interactiveTypes && interactiveTypes.length > 0 ? interactiveTypes[0] : null;

  if (!interactiveType) {
      console.error("Critical error: 'external_simulator' activity type is missing from the database.");
      process.exit(1);
  }

  const mappings = JSON.parse(fs.readFileSync(mappingFile, 'utf-8'));
  const simsSeed = JSON.parse(fs.readFileSync(seedFile, 'utf-8'));
  const simMap = new Map();
  for (const sim of simsSeed) simMap.set(sim.sim_key, sim);

  console.log("Loading DB structure to resolve lesson keys...");
  const { data: courses } = await supabase.from('courses').select('id, slug, tenant_id');
  const scMap = new Map();
  courses?.forEach(sc => {
      if (!scMap.has(sc.slug)) scMap.set(sc.slug, []);
      scMap.get(sc.slug).push(sc);
  });

  const { data: modules } = await supabase.from('modules').select('id, course_id, order_index');
  const { data: lessons } = await supabase.from('lessons').select('id, module_id, order_index');
  
  let successCount = 0;
  let failCount = 0;

  for (const [simKey, lessonKeys] of Object.entries(mappings)) {
      if (!Array.isArray(lessonKeys) || lessonKeys.length === 0) continue;
      
      const simData = simMap.get(simKey);
      if (!simData) {
          console.warn(`Could not find simulation data for key: ${simKey}`);
          continue;
      }

      // Determine the provider from the sim_key (e.g. phet:..., geogebra:..., ophysics:...)
      const provider = simKey.split(':')[0] || 'unknown';

      for (const rawLessonKey of lessonKeys as string[]) {
          const parts = rawLessonKey.split('_');
          if (parts.length !== 3) continue;
          
          let [courseSlug, unitCode, lessonCode] = parts;
          
          courseSlug = courseSlug.replace(/^chem/, 'chm');
          
          const possibleSlugs = [courseSlug, courseSlug + 'p1', courseSlug + 'p2', courseSlug + 'p3'];
          let matchingCourses = [];
          for (const s of possibleSlugs) {
              const cList = scMap.get(s);
              if (cList) matchingCourses.push(...cList);
          }
          
          if (matchingCourses.length === 0) {
              console.warn(`Could not find any course for ${courseSlug}`);
              failCount++;
              continue;
          }

          // Sort courses by slug so p1 comes before p2
          matchingCourses.sort((a,b) => a.slug.localeCompare(b.slug));

          const unitMatch = unitCode.match(/u(\d+)/i) || unitCode.match(/\d+/);
          const lessMatch = lessonCode.match(/l(\d+)/i) || lessonCode.match(/\d+/);
          if (!unitMatch || !lessMatch) continue;

          // Note: match[1] if we matched 'u1', or match[0] if fallback to just digits
          const uStr = unitMatch[1] || unitMatch[0];
          const lStr = lessMatch[1] || lessMatch[0];
          
          const unitIndex = parseInt(uStr, 10) - 1;
          const lessonIndex = parseInt(lStr, 10) - 1;

          // Flatten modules across all parts of the course
          let flatModules = [];
          for (const course of matchingCourses) {
              const cMods = modules?.filter(m => m.course_id === course.id)
                                  .sort((a,b) => a.order_index - b.order_index) || [];
              flatModules.push(...cMods);
          }

          const targetMod = flatModules[unitIndex];
          if (!targetMod) {
              console.warn(`Could not find module at global index ${unitIndex} for ${rawLessonKey}`);
              failCount++;
              continue;
          }

          const { data: matchedLessons } = await supabase.from('lessons')
              .select('id')
              .eq('module_id', targetMod.id)
              .eq('order_index', lessonIndex)
              .limit(1);

          const dbLesson = matchedLessons && matchedLessons.length > 0 ? matchedLessons[0] : null;
          
          if (!dbLesson) {
              console.warn(`Could not find lesson for ${rawLessonKey} in mod ${targetMod.id}`);
              failCount++;
              continue;
          }

          const { data: existingAct } = await supabase.from('activities')
              .select('id')
              .eq('parent_id', dbLesson.id)
              .eq('parent_type', 'lesson')
              .eq('title', simData.title)
              .limit(1);

          if (existingAct && existingAct.length > 0) continue;

          const { error: actError } = await supabase.from('activities').insert({
              type_id: interactiveType.id,
              title: simData.title,
              parent_type: 'lesson',
              parent_id: dbLesson.id,
              data: { 
                  variant: provider, // 'phet', 'geogebra', 'ophysics', etc.
                  url: simData.url, 
                  description: simData.description,
                  sim_key: simData.sim_key
              },
              is_published: true,
              is_required: false
          });

          if (actError) {
              failCount++;
          } else {
              successCount++;
              console.log(`Linked [${provider}] ${simData.title} -> Lesson: ${rawLessonKey}`);
          }
      }
  }
  
  console.log(`\nImport complete! Successfully linked: ${successCount}, Failed: ${failCount}`);
}

run().catch(console.error);
