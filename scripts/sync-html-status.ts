import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const COURSES_DIR = path.resolve(process.cwd(), 'public/courses');

function cleanUnitCode(unitCode?: string | number): string {
  if (!unitCode) return 'u1';
  const str = String(unitCode).trim();
  const match = str.match(/[cu](\d+)/i);
  if (match) return `u${match[1]}`;
  const numMatch = str.match(/^\d+$/);
  if (numMatch) return `u${numMatch[0]}`;
  return str.replace(/.*_/, '') || 'u1';
}

function cleanLessonCode(lessonCode?: string | number): string {
  if (!lessonCode) return 'l1';
  const str = String(lessonCode).trim();
  const match = str.match(/l(\d+)/i);
  if (match) return `l${match[1]}`;
  const numMatch = str.match(/^\d+$/);
  if (numMatch) return `l${numMatch[0]}`;
  return str.replace(/.*_/, '') || 'l1';
}

async function syncHtmlStatus() {
  console.log('Fetching all lessons from Supabase...');
  let hasMore = true;
  let offset = 0;
  const limit = 1000;
  
  let updatedCount = 0;
  let totalLessons = 0;
  let totalFound = 0;

  while (hasMore) {
    const { data: lessons, error } = await supabase
      .from('lessons')
      .select('id, slug, metadata')
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching lessons:', error);
      break;
    }

    if (!lessons || lessons.length === 0) {
      hasMore = false;
      break;
    }

    totalLessons += lessons.length;
    console.log(`Processing batch: ${offset} to ${offset + limit} ...`);

    for (const lesson of lessons) {
      const meta = lesson.metadata || {};
      const courseFolder = meta.course_slug || meta.subject_code;
      
      if (!courseFolder) continue;

      const u = cleanUnitCode(meta.unit_code || meta.unit_id);
      const l = cleanLessonCode(meta.lesson_code || meta.lesson_id);

      const uStripped = u.replace('u', '');
      const lStripped = l.replace('l', '');

      let altFolder = courseFolder;
      if (courseFolder.startsWith('nhw')) altFolder = courseFolder.replace('nhw', 'nahw');
      if (courseFolder.startsWith('ar') && !courseFolder.startsWith('ara') && !courseFolder.startsWith('art')) altFolder = courseFolder.replace('ar', 'ara');

      const folders = [...new Set([courseFolder, altFolder])];
      if (meta.htmlfolder) folders.push(meta.htmlfolder);
      
      const candidates = [];
      for (const f of folders) {
        candidates.push(path.join(COURSES_DIR, f, `${f}_u${uStripped}l${lStripped}-lesson.html`));
        candidates.push(path.join(COURSES_DIR, f, `${f}_${uStripped}${lStripped}-lesson.html`));
        candidates.push(path.join(COURSES_DIR, f, `${f}_u${uStripped}l${lStripped}.html`));
        candidates.push(path.join(COURSES_DIR, f, `${f}_${uStripped}${lStripped}.html`));
      }

      let found = false;
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          found = true;
          break;
        }
      }

      if (found) {
        totalFound++;
        if (!meta.html_file_enabled) {
          meta.html_file_enabled = true;
          const { error: updateError } = await supabase
            .from('lessons')
            .update({ metadata: meta })
            .eq('id', lesson.id);
            
          if (updateError) {
            console.error(`Failed to update lesson ${lesson.slug}:`, updateError);
          } else {
            updatedCount++;
          }
        }
      }
    }

    offset += limit;
  }

  console.log(`\nFinished! Processed ${totalLessons} lessons.`);
  console.log(`Found local HTML files for ${totalFound} lessons.`);
  console.log(`Updated ${updatedCount} lessons to set html_file_enabled = true.`);
}

syncHtmlStatus();
