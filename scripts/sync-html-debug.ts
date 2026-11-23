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

async function debugSync() {
  const { data: lessons } = await supabase
    .from('lessons')
    .select('id, slug, metadata')
    .like('slug', 'nahw10p2%')
    .limit(10);

  if (!lessons) return;

  for (const lesson of lessons) {
    const meta = lesson.metadata || {};
    const courseFolder = meta.course_slug || meta.subject_code;
    
    if (!courseFolder) {
      console.log(`No courseFolder for ${lesson.slug}`);
      continue;
    }

    const u = cleanUnitCode(meta.unit_code || meta.unit_id);
    const l = cleanLessonCode(meta.lesson_code || meta.lesson_id);

    const candidates = [
      path.join(COURSES_DIR, courseFolder, `${courseFolder}_u${u}l${l}-lesson.html`),
      path.join(COURSES_DIR, courseFolder, `${courseFolder}_${u}${l}-lesson.html`),
      path.join(COURSES_DIR, courseFolder, `${courseFolder}_u${u}l${l}.html`),
      path.join(COURSES_DIR, courseFolder, `${courseFolder}_${u}${l}.html`),
    ];

    console.log(`Checking ${lesson.slug}:`);
    for (const candidate of candidates) {
      const exists = fs.existsSync(candidate);
      console.log(`  ${exists ? '[EXISTS]' : '[  NO  ]'} ${candidate}`);
    }
  }
}

debugSync();
