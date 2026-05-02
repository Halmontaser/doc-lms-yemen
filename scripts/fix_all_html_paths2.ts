import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log('Fixing html paths in lessons and activities with pagination...');

  const lessonSubcourseMap = new Map<string, string>();
  let hasMore = true;
  let page = 0;
  const pageSize = 1000;
  let lessonUpdates = 0;

  while(hasMore) {
    const { data: lessons, error: lErr, count } = await supabase
        .from('lessons')
        .select('id, metadata')
        .range(page * pageSize, (page + 1) * pageSize - 1);
        
    if (lErr) throw lErr;
    if (!lessons || lessons.length === 0) {
        hasMore = false;
        break;
    }

    for (const l of lessons) {
      if (l.metadata && l.metadata.sub_course_slug) {
        lessonSubcourseMap.set(l.id, l.metadata.sub_course_slug);
      }

      if (l.metadata && l.metadata.html_path) {
        let path = l.metadata.html_path;
        const parts = path.split(/[\\/]/);
        if (parts.length > 2 || (parts.length === 2 && parts[0] !== l.metadata.sub_course_slug)) {
            const filename = parts.pop();
            const newPath = `${l.metadata.sub_course_slug}/${filename}`;
            if (newPath !== path) {
                const newMetadata = { ...l.metadata, html_path: newPath };
                await supabase.from('lessons').update({ metadata: newMetadata }).eq('id', l.id);
                lessonUpdates++;
            }
        }
      }
    }
    console.log(`Lessons page ${page} processed.`);
    page++;
  }
  
  console.log(`Updated ${lessonUpdates} lessons.`);

  hasMore = true;
  page = 0;
  let activityUpdates = 0;

  while(hasMore) {
    const { data: activities, error: aErr } = await supabase
        .from('activities')
        .select('id, data, parent_type, parent_id')
        .range(page * pageSize, (page + 1) * pageSize - 1);
        
    if (aErr) throw aErr;
    if (!activities || activities.length === 0) {
        hasMore = false;
        break;
    }

    for (const a of activities) {
      if (a.data && a.data.url) {
        let path = a.data.url;
        
        if (path.includes('/static-courses/')) {
            const parts = path.split('/');
            const filename = parts.pop();
            
            let subcourse_slug = null;
            if (a.parent_type === 'lesson' && a.parent_id) {
                subcourse_slug = lessonSubcourseMap.get(a.parent_id);
            }

            if (subcourse_slug) {
                const newUrl = `/static-courses/${subcourse_slug}/${filename}`;
                if (newUrl !== path) {
                    const newData = { ...a.data, url: newUrl };
                    await supabase.from('activities').update({ data: newData }).eq('id', a.id);
                    activityUpdates++;
                }
            }
        }
      }
    }
    console.log(`Activities page ${page} processed.`);
    page++;
  }

  console.log(`Updated ${activityUpdates} activities.`);
}

run().catch(console.error);
