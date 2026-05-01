import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const EMBED_TYPE_ID = 'd395b31e-1ff1-4598-bf93-eb15b7614a9b';

async function batch() {
  const data = JSON.parse(fs.readFileSync('metadata_subcourse.json', 'utf8'));
  const slugs = Object.keys(data);
  let missingLessons = 0;
  
  const { data: existingActivities } = await supabase.from('activities').select('id, parent_id').eq('type_id', EMBED_TYPE_ID).eq('parent_type', 'lesson');
  const activityMap = new Map();
  existingActivities?.forEach(a => activityMap.set(a.parent_id, a.id));

  let updates = [];
  let inserts = [];

  for (const slug of slugs) {
    const sc = data[slug];
    if (!sc.units) continue;
    
    for (let uIdx = 0; uIdx < sc.units.length; uIdx++) {
      const unit = sc.units[uIdx];
      if (!unit.lessons) continue;

      const lessonSlugs = unit.lessons.map((l: any) => slug + l.lesson_code);
      const { data: dbLessons } = await supabase.from('lessons').select('id, slug, title').in('slug', lessonSlugs);
      
      const lessonMap = new Map();
      dbLessons?.forEach(l => lessonMap.set(l.slug, l));

      for (let lIdx = 0; lIdx < unit.lessons.length; lIdx++) {
        const lesson = unit.lessons[lIdx];
        
        let html_path = lesson.html_path;
        const unitCode = unit.unit_code || 'u' + (uIdx + 1);
        const lCode = lesson.lesson_code || 'l' + (lIdx + 1);
        const strippedSlug = slug.replace(/p\\d+$/, '');
        
        if (slug.startsWith('math') || slug.startsWith('ne')) {
          html_path = `${slug}/${strippedSlug}${lCode}.html`;
        } else if ((slug.startsWith('ar') || slug.startsWith('ara') || slug.startsWith('sci')) && (slug.includes('7') || slug.includes('8') || slug.includes('9'))) {
          html_path = `${slug}/${strippedSlug}${unitCode}.html`;
        }
        
        if (!html_path) continue;
        
        const keySlug = slug + lesson.lesson_code;
        const dbLesson = lessonMap.get(keySlug);
        if (!dbLesson) {
          missingLessons++;
          continue;
        }

        const activityUrl = '/static-courses/' + html_path.replace(/\\\\/g, '/');
        const existingId = activityMap.get(dbLesson.id);

        if (existingId) {
          updates.push({
            id: existingId,
            parent_id: dbLesson.id,
            parent_type: 'lesson',
            type_id: EMBED_TYPE_ID,
            title: dbLesson.title,
            data: { url: activityUrl },
            order_index: 0
          });
        } else {
          inserts.push({
            parent_id: dbLesson.id,
            parent_type: 'lesson',
            type_id: EMBED_TYPE_ID,
            title: dbLesson.title,
            data: { url: activityUrl },
            order_index: 0
          });
        }
      }
    }
  }

  console.log(`Inserts: ${inserts.length}, Updates: ${updates.length}, Missing lessons: ${missingLessons}`);

  // Process updates
  for (let i = 0; i < updates.length; i += 50) {
    const batch = updates.slice(i, i + 50);
    await Promise.all(batch.map(async (b) => {
      const { id, ...rest } = b;
      const { error } = await supabase.from('activities').update(rest).eq('id', id);
      if (error) console.error('Error updating:', error);
    }));
  }

  // Process inserts
  for (let i = 0; i < inserts.length; i += 100) {
    const batch = inserts.slice(i, i + 100);
    const { error } = await supabase.from('activities').insert(batch);
    if (error) {
      console.error('Error inserting batch:', error);
    }
  }
  console.log('Done!');
}

batch().catch(console.error);
