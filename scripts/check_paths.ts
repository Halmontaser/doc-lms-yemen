import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function check() {
  const { data: lessons, error: lErr } = await supabase.from('lessons').select('id, title, metadata');
  if (lErr) console.error("lErr", lErr);
  
  if (lessons) {
    let wrongPaths = 0;
    for (const l of lessons) {
      if (l.metadata && l.metadata.html_path) {
        let path = l.metadata.html_path;
        if (path.includes('\\') || path.includes('/')) {
            // Check if it has more than one slash, or starts with folder that is not subcourse_slug
            const parts = path.split(/[\\/]/);
            if (parts.length > 2 || (parts.length === 2 && parts[0] !== l.metadata.sub_course_slug)) {
                wrongPaths++;
            }
        }
      }
    }
    console.log(`Lessons with wrong paths: ${wrongPaths}`);
  }

  const { data: activities, error: aErr } = await supabase.from('activities').select('id, data');
  if (aErr) console.error("aErr", aErr);

  if (activities) {
    let wrongActivityPaths = 0;
    for (const a of activities) {
      if (a.data && a.data.url) {
        let path = a.data.url;
        if (path.includes('\\') || path.includes('/')) {
            const parts = path.split(/[\\/]/);
            // It might be URL like http://... or something. Let's see what is stored.
            wrongActivityPaths++;
            if (wrongActivityPaths <= 5) console.log("Activity path example:", path);
        }
      }
    }
    console.log(`Activities with slashes in url: ${wrongActivityPaths}`);
  }
}

check();
