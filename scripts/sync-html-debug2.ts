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

async function debugSync2() {
  const { data: lessons } = await supabase.from('lessons').select('id, slug, metadata').limit(5000);
  if (!lessons) return;

  let foundCount = 0;
  let alreadyEnabled = 0;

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
      foundCount++;
      if (meta.html_file_enabled) {
        alreadyEnabled++;
      } else {
        console.log(`Needs update: ${lesson.slug} -> ${courseFolder}_u${uStripped}l${lStripped}`);
      }
    }
  }

  console.log(`Found HTML files for ${foundCount} lessons.`);
  console.log(`Of those, ${alreadyEnabled} were already enabled.`);
}

debugSync2();
