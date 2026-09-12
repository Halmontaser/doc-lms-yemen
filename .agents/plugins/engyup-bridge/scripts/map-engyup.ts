import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load from root .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// Since we're in Windows, we need to read from the WSL path using \\wsl.localhost
const wslPath = '\\\\wsl.localhost\\Ubuntu-24.04\\home\\harby\\projects\\engyup\\english-activities-export.json';

async function mapFirstLessons() {
  console.log('Loading export file...');
  let rawData;
  try {
    rawData = fs.readFileSync(wslPath, 'utf8');
  } catch(e) {
    console.error('Error reading file:', e.message);
    return;
  }
  
  const data = JSON.parse(rawData);
  const grade7 = data.courses.find((c: any) => c.title === 'Grade 7');
  if (!grade7) return console.log('Grade 7 not found in export');

  console.log('Found Grade 7. Looking for Unit 1...');
  // The Alphabet and Numbers is Unit 1
  const module1 = grade7.modules[0]; 
  
  console.log(`Processing ${module1.lessons.length} lessons from Engyup export for Module 1...`);
  
  // Get the Course ID for en7p1
  const { data: dbCourse } = await supabase.from('courses').select('id').eq('slug', 'en7p1').single();
  if (!dbCourse) return console.log('Course en7p1 not found in DB');
  
  // Get the Module ID for en7p1_1
  const { data: dbModule } = await supabase.from('modules').select('id').eq('course_id', dbCourse.id).eq('slug', 'en7p1_1').single();
  if (!dbModule) return console.log('Module en7p1_1 not found in DB');
  
  // Fetch all lessons for this module
  const { data: dbLessons } = await supabase.from('lessons').select('id, title, metadata').eq('module_id', dbModule.id);
  
  let mappedCount = 0;

  for (const exportLesson of module1.lessons) {
    const dbLesson = dbLessons?.find(l => l.title === exportLesson.title);
    if (dbLesson && exportLesson.activities && exportLesson.activities.length > 0) {
      console.log(`Mapping activities for lesson ${dbLesson.title}...`);
      
      const newMetadata = {
        ...dbLesson.metadata,
        engyup: {
          activities: exportLesson.activities
        }
      };
      
      const { error } = await supabase
        .from('lessons')
        .update({ metadata: newMetadata })
        .eq('id', dbLesson.id);
        
      if (error) {
        console.error(`Error updating lesson ${dbLesson.title}:`, error);
      } else {
        mappedCount++;
      }
    }
  }
  
  console.log(`\nSuccessfully mapped Engyup activities to ${mappedCount} lessons in the database!`);
}

mapFirstLessons().catch(console.error);
