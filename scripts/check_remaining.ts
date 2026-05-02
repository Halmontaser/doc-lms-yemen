import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log('Checking remaining html paths in lessons and activities...');

  const { data: lessons, error: lErr, count } = await supabase
        .from('lessons')
        .select('id, metadata');
        
  let wrongLessons = 0;
  for (const l of lessons || []) {
      if (l.metadata && l.metadata.html_path) {
        let path = l.metadata.html_path;
        if (path.includes('\\') || path.includes('/')) {
            const parts = path.split(/[\\/]/);
            if (parts.length > 2 || (parts.length === 2 && parts[0] !== l.metadata.sub_course_slug)) {
                wrongLessons++;
            }
        }
      }
  }
  
  console.log(`Remaining Wrong Lessons: ${wrongLessons}`);

  const { data: activities, error: aErr } = await supabase
        .from('activities')
        .select('id, data, parent_type, parent_id');
        
  let wrongActivities = 0;
  for (const a of activities || []) {
      if (a.data && a.data.url) {
        let path = a.data.url;
        
        if (path.includes('/static-courses/')) {
            const parts = path.split('/');
            // Check if there are extra parts 
            // e.g. /static-courses/subcourse_slug/filename
            // => ["", "static-courses", "subcourse_slug", "filename"] -> length 4
            if (parts.length > 4) {
               wrongActivities++;
            }
        }
      }
  }
  
  console.log(`Remaining Wrong Activities: ${wrongActivities}`);
}

run().catch(console.error);
