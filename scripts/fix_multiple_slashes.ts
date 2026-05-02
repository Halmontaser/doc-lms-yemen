import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log('--- SCANNING FOR MULTIPLE SLASHES ---');

  // 1. Fix Lessons
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;
  let lessonUpdates = 0;

  while (hasMore) {
    const { data: lessons, error } = await supabase
      .from('lessons')
      .select('id, metadata')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) throw error;
    if (!lessons || lessons.length === 0) {
      hasMore = false;
      break;
    }

    for (const l of lessons) {
      if (l.metadata && l.metadata.html_path) {
        const oldPath = l.metadata.html_path;
        // Replace 2 or more slashes with 1, handles backslashes too just in case
        const nextPath = oldPath.replace(/[\\/]{2,}/g, '/');
        
        if (nextPath !== oldPath) {
          console.log(`Fixing Lesson ${l.id}: ${oldPath} -> ${nextPath}`);
          const newMetadata = { ...l.metadata, html_path: nextPath };
          const { error: updateErr } = await supabase
            .from('lessons')
            .update({ metadata: newMetadata })
            .eq('id', l.id);
          
          if (!updateErr) lessonUpdates++;
        }
      }
    }
    page++;
  }
  console.log(`Updated ${lessonUpdates} lessons.`);

  // 2. Fix Activities
  page = 0;
  hasMore = true;
  let activityUpdates = 0;

  while (hasMore) {
    const { data: activities, error } = await supabase
      .from('activities')
      .select('id, data')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) throw error;
    if (!activities || activities.length === 0) {
      hasMore = false;
      break;
    }

    for (const a of activities) {
      if (a.data && a.data.url) {
        const oldUrl = a.data.url;
        
        // Regex to replace multiple slashes NOT preceded by a colon (to avoid breaking http://)
        // [^:] selects any character except a colon
        // \/{2,} matches 2 or more slashes
        // Need to handle the start of string case separately if it's //something
        let nextUrl = oldUrl.replace(/([^:])\/{2,}/g, '$1/');
        
        // Final pass for backslashes if any escaped the first regex or mixed
        nextUrl = nextUrl.replace(/\\/g, '/').replace(/\/+/g, (match, offset) => {
            // If the slashes are at the beginning or follow a colon, be careful
            if (offset > 0 && oldUrl[offset-1] === ':') return '//'; // Keep protocol
            return '/';
        });

        if (nextUrl !== oldUrl) {
          console.log(`Fixing Activity ${a.id}: ${oldUrl} -> ${nextUrl}`);
          const newData = { ...a.data, url: nextUrl };
          const { error: updateErr } = await supabase
            .from('activities')
            .update({ data: newData })
            .eq('id', a.id);
          
          if (!updateErr) activityUpdates++;
        }
      }
    }
    page++;
  }
  console.log(`Updated ${activityUpdates} activities.`);
}

run().catch(console.error);
