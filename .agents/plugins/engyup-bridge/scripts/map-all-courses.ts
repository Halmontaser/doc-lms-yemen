import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load from root .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const wslPath = '//wsl.localhost/Ubuntu-24.04/home/harby/projects/engyup/english-activities-export.json';

const courseToSlug: Record<string, string> = {
  'Grade 7': 'eng1p1',
  'Grade 8': 'eng2p1',
  'Grade 9': 'eng3p1',
  'Grade 10': 'eng4p1',
  'Grade 11': 'eng5p1',
  'Grade 12': 'eng6p1'
};

async function mapAllCourses() {
  console.log('Loading export file...');
  const rawData = fs.readFileSync(wslPath, 'utf8');
  const data = JSON.parse(rawData);
  
  let totalMapped = 0;

  for (const exportCourse of data.courses) {
    const slug = courseToSlug[exportCourse.title];
    if (!slug) {
      console.log(`Skipping unknown course: ${exportCourse.title}`);
      continue;
    }

    console.log(`\n===================`);
    console.log(`Processing ${exportCourse.title} (Slug: ${slug})`);
    
    // 1. Find DB Course
    const { data: dbCourse } = await supabase.from('courses').select('id').eq('slug', slug).single();
    if (!dbCourse) {
      console.log(`  -> Course ${slug} not found in DB`);
      continue;
    }

    // 2. Find Modules for Course
    const { data: dbModules } = await supabase.from('modules').select('id, slug, title').eq('course_id', dbCourse.id);
    if (!dbModules || dbModules.length === 0) {
      console.log(`  -> No modules found for ${slug}`);
      continue;
    }

    for (let i = 0; i < exportCourse.modules.length; i++) {
      const exportModule = exportCourse.modules[i];
      const unitNumber = i + 1;
      const expectedModuleSlug = `${slug}_${unitNumber}`;
      
      // Match by slug first (e.g. eng1p1_1), fallback to title (e.g. Unit 1)
      const dbModule = dbModules.find(m => m.slug === expectedModuleSlug || (m.title && m.title.toLowerCase() === `unit ${unitNumber}`));
      
      if (!dbModule) {
        console.log(`  -> Module Unit ${unitNumber} (${expectedModuleSlug}) not found in DB for course ${slug}`);
        continue;
      }
      
      console.log(`  Mapping Unit ${unitNumber} (DB Module ID: ${dbModule.id})`);

      // 3. Find Lessons for Module
      const { data: dbLessons } = await supabase.from('lessons').select('id, title, metadata').eq('module_id', dbModule.id);
      if (!dbLessons || dbLessons.length === 0) continue;

      let moduleMappedCount = 0;
      
      // For Grade 7 Unit 1, we already mapped. That's fine, we will just overwrite with the same data.
      for (const exportLesson of exportModule.lessons) {
        // Find matching lesson by title. The title in DB is usually exactly "1.1", "1.2", "The alphabet", etc.
        const dbLesson = dbLessons.find(l => l.title === exportLesson.title || l.title?.trim() === exportLesson.title?.trim());
        
        if (dbLesson && exportLesson.activities && exportLesson.activities.length > 0) {
          const newMetadata = {
            ...dbLesson.metadata,
            engyup: {
              activities: exportLesson.activities
            }
          };
          
          await supabase.from('lessons').update({ metadata: newMetadata }).eq('id', dbLesson.id);
          moduleMappedCount++;
          totalMapped++;
        }
      }
      console.log(`    Mapped ${moduleMappedCount} lessons in Unit ${unitNumber}.`);
    }
  }
  
  console.log(`\n===================`);
  console.log(`Successfully mapped Engyup activities to ${totalMapped} total lessons across all courses!`);
}

mapAllCourses().catch(console.error);
