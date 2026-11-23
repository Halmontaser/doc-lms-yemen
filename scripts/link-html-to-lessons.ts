import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseKey) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const COURSES_DIR = path.resolve(process.cwd(), 'public/courses');

// Mapping from Disk Course Folder to Database Course slug prefixes / subject codes
const FOLDER_TO_PREFIXES: Record<string, string[]> = {
  adab10: ['adb10p1', 'adab10', 'adb10'],
  adab11: ['adb11p1', 'adab11', 'adb11'],
  adab12p1: ['adb12p1', 'adab12p1', 'adb12'],
  ar7p1: ['ar7p1', 'ara7p1'],
  ara7p1: ['ar7p1', 'ara7p1'],
  ar7p2: ['ar7p2', 'ara7p2'],
  ar8p1: ['ar8p1', 'ara8p1'],
  ar8p2: ['ar8p2', 'ara8p2'],
  ara8p2: ['ar8p2', 'ara8p2'],
  ar9p1: ['ar9p1', 'ara9p1'],
  ar9p2: ['ar9p2', 'ara9p2'],
  bioearth10: ['bio10p1', 'bioearth10', 'bio10'],
  bioearth11: ['bio11p1', 'bioearth11', 'bio11'],
  bioearth12: ['bio12p1', 'bioearth12', 'bio12'],
  chem10: ['chm10p1', 'chem10', 'chm10'],
  chem11: ['chm11p1', 'chem11', 'chm11'],
  chem12: ['chm12p1', 'chem12', 'chm12'],
  fiqh10: ['fkh10p1', 'fiqh10'],
  fiqh12p1: ['fkh12p1', 'fiqh12p1', 'fiqh12'],
  geo10: ['geo10p1', 'geo10'],
  geo7: ['geo7p1', 'geo7'],
  geo8: ['geo8p1', 'geo8'],
  geo9p1: ['geo9p1', 'geo9'],
  hadith10: ['hdth10p1', 'hadith10'],
  hadith11: ['hdth11p1', 'hadith11'],
  hadith12p1: ['hdth12p1', 'hadith12p1', 'hadith12'],
  hist7p1: ['hst7p1', 'hist7p1'],
  hist7p2: ['hst7p2', 'hist7p2'],
  hist8p1: ['hst8p1', 'hist8p1'],
  hist8p2: ['hst8p2', 'hist8p2'],
  hist9p1: ['hst9p1', 'hist9p1'],
  hist9p2: ['hst9p2', 'hist9p2'],
  iman10p1: ['imn10p1', 'iman10p1', 'iman10'],
  iman11: ['imn11p1', 'iman11p1', 'iman11'],
  iman12p1: ['imn12p1', 'iman12p1', 'iman12'],
  islamic7p1: ['islm7p1', 'islamic7p1'],
  islamic7p2: ['islm7p2', 'islamic7p2'],
  islamic8p1: ['islm8p1', 'islamic8p1'],
  islamic8p2: ['islm8p2', 'islamic8p2'],
  islamic9p1: ['islm9p1', 'islamic9p1'],
  math10p1: ['mth10p1', 'math10p1', 'mth10', 'math10'],
  math11p1: ['mth11p1', 'math11p1', 'mth11', 'math11'],
  math11p2: ['mth11p2', 'math11p2'],
  math12: ['mth12', 'math12', 'mth12p1', 'math12p1'],
  math7p1: ['mth7p1', 'math7p1', 'mth7', 'math7'],
  math8p1: ['mth8p1', 'math8p1', 'mth8', 'math8'],
  math8p2: ['mth8p2', 'math8p2'],
  math9p1: ['mth9p1', 'math9p1', 'mth9', 'math9'],
  nahw10p1: ['nhw10p1', 'nahw10p1'],
  nahw10p2: ['nhw10p2', 'nahw10p2'],
  nahw11p1: ['nhw11p1', 'nahw11p1'],
  nahw11p2: ['nhw11p2', 'nahw11p2'],
  nahw12p2: ['nhw12p2', 'nhw12p1', 'nahw12p2'],
  ne7p0: ['ne7p0', 'ne7p1', 'eng7p1'],
  ne8p1: ['ne8p1', 'eng8p1'],
  ne9p1: ['ne9p1', 'eng9p1'],
  phy10: ['phy10p1', 'phy10'],
  phy11: ['phy11p1', 'phy11'],
  phy12: ['phy12p1', 'phy12'],
  quran10p1: ['qrn10p1', 'quran10p1'],
  quran11p1: ['qrn11p1', 'quran11p1'],
  quran12p1: ['qrn12p1', 'quran12p1'],
  quran7p1: ['qrn7p1', 'quran7p1'],
  quran8p1: ['qrn8p1', 'quran8p1'],
  quran9p1: ['qrn9p1', 'quran9p1'],
  read10p1: ['rd10p1', 'read10p1'],
  read10p2: ['rd10p2', 'read10p2'],
  read11p1: ['rd11p1', 'read11p1'],
  read11p2: ['rd11p2', 'read11p2'],
  sci7p1: ['sci7p1'],
  sci7p2: ['sci7p2'],
  sci8p1: ['sci8p1'],
  sci8p2: ['sci8p2'],
  sci9p1: ['sci9p1'],
  sci9p2: ['sci9p2'],
  sira10: ['sra10p1', 'sira10'],
  sira11: ['sra11p1', 'sira11'],
  sira11p2: ['sra11p2', 'sira11p2'],
  sira12p1: ['sra12p1', 'sira12p1', 'sira12'],
  soc10p1: ['soc10p1', 'ysoc10p1', 'soc10', 'ysoc10', 'ysoc', 'soc']
};

// Invert prefix to list of folders
const PREFIX_TO_FOLDERS: Record<string, string[]> = {};
for (const [folder, prefixes] of Object.entries(FOLDER_TO_PREFIXES)) {
  for (const p of prefixes) {
    const lp = p.toLowerCase();
    if (!PREFIX_TO_FOLDERS[lp]) PREFIX_TO_FOLDERS[lp] = [];
    if (!PREFIX_TO_FOLDERS[lp].includes(folder)) {
      PREFIX_TO_FOLDERS[lp].push(folder);
    }
  }
}

interface HtmlFileInfo {
  folder: string;
  relativePath: string;
  unit: number | null;
  lesson: number | null;
  filename: string;
}

// 1. Gather all HTML files on disk
const allHtmlFiles: HtmlFileInfo[] = [];
// Map of: `${folder}_u${unit}_l${lesson}` -> relativePath
const htmlByUnitLesson = new Map<string, string>();
// Map of: `${folder}/${filenameWithoutExt}` -> relativePath
const htmlByExactFilename = new Map<string, string>();

const diskFolders = fs.readdirSync(COURSES_DIR).filter(f => {
  const p = path.join(COURSES_DIR, f);
  return fs.statSync(p).isDirectory() && f !== 'assets';
});

for (const folder of diskFolders) {
  function walk(d: string) {
    for (const item of fs.readdirSync(d)) {
      const ip = path.join(d, item);
      if (fs.statSync(ip).isDirectory()) {
        if (item !== 'assets') walk(ip);
      } else if (item.endsWith('.html') && item.toLowerCase() !== 'index.html') {
        const rel = path.relative(COURSES_DIR, ip).replace(/\\/g, '/');
        const filename = path.basename(item, '.html');

        let u: number | null = null;
        let l: number | null = null;

        // Pattern 1: u{unit}l{lesson} or u{unit}_l{lesson}
        let m = filename.match(/u(\d+)[_l](\d+)/i) || filename.match(/u(\d+)l(\d+)/i);
        if (m) {
          u = parseInt(m[1], 10);
          l = parseInt(m[2], 10);
        } else {
          // Pattern 2: unit{unit}/lesson{lesson} e.g. math10p1/units/unit1/lesson1.html
          let m2 = rel.match(/units?[/\\]unit(\d+)[/\\]lesson(\d+)/i) || rel.match(/unit(\d+)[/\\]lesson(\d+)/i);
          if (m2) {
            u = parseInt(m2[1], 10);
            l = parseInt(m2[2], 10);
          } else {
            // Pattern 3: sci8p2/html/u10l1.html
            let m3 = rel.match(/u(\d+)l(\d+)/i);
            if (m3) {
              u = parseInt(m3[1], 10);
              l = parseInt(m3[2], 10);
            } else {
              // Pattern 4: unit overview e.g. ar7p2_u1.html or sci7p1_u1.html
              let m4 = filename.match(/_u(\d+)$/i) || filename.match(/u(\d+)$/i);
              if (m4) {
                u = parseInt(m4[1], 10);
              }
            }
          }
        }

        const info: HtmlFileInfo = {
          folder: folder.toLowerCase(),
          relativePath: rel,
          unit: u,
          lesson: l,
          filename: filename.toLowerCase()
        };
        allHtmlFiles.push(info);

        htmlByExactFilename.set(`${folder.toLowerCase()}/${filename.toLowerCase()}`, rel);

        if (u !== null && l !== null) {
          htmlByUnitLesson.set(`${folder.toLowerCase()}_u${u}_l${l}`, rel);
        }
      }
    }
  }
  walk(path.join(COURSES_DIR, folder));
}

console.log(`[Catalog] Found ${allHtmlFiles.length} interactive HTML files across ${diskFolders.length} folders.`);
console.log(`[Catalog] Indexed ${htmlByUnitLesson.size} HTML files by (folder + unit + lesson).`);

// Helper to extract unit and lesson numbers from a lesson DB record
function extractUnitLessonFromDb(slug: string, meta: any, moduleItem?: any): { unit: number | null; lesson: number | null } {
  let u: number | null = null;
  let l: number | null = null;

  const cleanSlug = slug.toLowerCase();

  // 1. Check slug patterns like: ysoc10p1_u1_u1l3, adb10p1_u2_u2l5, mth10p1_u2l3, chm11p1_u1l1
  const m1 = cleanSlug.match(/_u(\d+).*?l(\d+)/i) || cleanSlug.match(/u(\d+)l(\d+)/i);
  if (m1 && m1[1] && m1[2]) {
    u = parseInt(m1[1], 10);
    l = parseInt(m1[2], 10);
  }

  // 2. If unit is still null, check moduleItem or metadata
  if (u === null) {
    if (meta?.unit_code) {
      const mu = String(meta.unit_code).match(/\d+/);
      if (mu) u = parseInt(mu[0], 10);
    } else if (moduleItem?.slug) {
      const mu = String(moduleItem.slug).match(/_u(\d+)/i) || String(moduleItem.slug).match(/u(\d+)/i);
      if (mu) u = parseInt(mu[1], 10);
    } else if (cleanSlug.match(/_u(\d+)/i)) {
      const mu = cleanSlug.match(/_u(\d+)/i);
      if (mu) u = parseInt(mu[1], 10);
    }
  }

  // 3. If lesson is still null, check lesson_code or order_index
  if (l === null) {
    if (meta?.lesson_code) {
      const ml = String(meta.lesson_code).match(/\d+/);
      if (ml) l = parseInt(ml[0], 10);
    } else if (cleanSlug.match(/l(\d+)/i)) {
      const ml = cleanSlug.match(/l(\d+)/i);
      if (ml) l = parseInt(ml[1], 10);
    }
  }

  return { unit: u, lesson: l };
}

async function main() {
  console.log('[Sync] Fetching all modules from Supabase...');
  const { data: dbModules, error: moduleError } = await supabase.from('modules').select('id, course_id, slug, order_index, metadata');
  if (moduleError) {
    console.error('Error fetching modules:', moduleError);
    return;
  }
  const moduleMap = new Map<string, any>();
  dbModules?.forEach(m => moduleMap.set(m.id, m));

  console.log('[Sync] Fetching all courses from Supabase...');
  const { data: dbCourses, error: courseError } = await supabase.from('courses').select('id, slug, title, metadata');
  if (courseError) {
    console.error('Error fetching courses:', courseError);
    return;
  }
  const courseMap = new Map<string, any>();
  dbCourses?.forEach(c => courseMap.set(c.id, c));

  console.log('[Sync] Fetching all lessons from Supabase...');
  let allLessons: any[] = [];
  let from = 0;
  const step = 1000;
  while (true) {
    const { data: chunk, error } = await supabase
      .from('lessons')
      .select('id, module_id, slug, title, order_index, metadata')
      .range(from, from + step - 1);
    if (error) {
      console.error('Error fetching lessons:', error);
      break;
    }
    if (!chunk || chunk.length === 0) break;
    allLessons.push(...chunk);
    if (chunk.length < step) break;
    from += step;
  }
  console.log(`[Sync] Retrieved ${allLessons.length} lessons from Supabase.`);

  let matchedCount = 0;
  let alreadyMatchedCount = 0;
  let newlyMatchedCount = 0;
  const updates: Array<{ id: string; slug: string; oldHtml?: string; newHtml: string; folder: string }> = [];

  for (const lesson of allLessons) {
    const slug = lesson.slug || '';
    const prefix = slug.toLowerCase().split('_')[0];
    const moduleItem = lesson.module_id ? moduleMap.get(lesson.module_id) : null;
    const course = moduleItem?.course_id ? courseMap.get(moduleItem.course_id) : null;

    // Determine candidate course folders
    const candidateFolders = new Set<string>();

    if (lesson.metadata?.htmlfolder) candidateFolders.add(lesson.metadata.htmlfolder.toLowerCase());
    if (course?.metadata?.folder_name) candidateFolders.add(course.metadata.folder_name.toLowerCase());
    if (course?.metadata?.htmlfolder) candidateFolders.add(course.metadata.htmlfolder.toLowerCase());
    if (course?.slug) {
      const cs = course.slug.toLowerCase();
      candidateFolders.add(cs);
      if (PREFIX_TO_FOLDERS[cs]) {
        PREFIX_TO_FOLDERS[cs].forEach(f => candidateFolders.add(f.toLowerCase()));
      }
    }

    if (PREFIX_TO_FOLDERS[prefix]) {
      PREFIX_TO_FOLDERS[prefix].forEach(f => candidateFolders.add(f.toLowerCase()));
    }

    // Also try direct prefix as folder
    candidateFolders.add(prefix);
    if (prefix.startsWith('mth')) candidateFolders.add(prefix.replace(/^mth/, 'math'));
    if (prefix.startsWith('math')) candidateFolders.add(prefix.replace(/^math/, 'mth'));

    // Extract unit and lesson numbers
    const { unit: uNum, lesson: lNum } = extractUnitLessonFromDb(slug, lesson.metadata, moduleItem);

    let matchedHtml: string | null = null;
    let matchedFolder: string | null = null;

    // 1. Exact match by folder + unit + lesson
    if (uNum !== null && lNum !== null) {
      for (const folder of candidateFolders) {
        const key = `${folder}_u${uNum}_l${lNum}`;
        if (htmlByUnitLesson.has(key)) {
          matchedHtml = htmlByUnitLesson.get(key)!;
          matchedFolder = folder;
          break;
        }
      }
    }

    // 2. Exact match by filename in candidate folders
    if (!matchedHtml) {
      for (const folder of candidateFolders) {
        const directKey = `${folder}/${slug.toLowerCase()}`;
        if (htmlByExactFilename.has(directKey)) {
          matchedHtml = htmlByExactFilename.get(directKey)!;
          matchedFolder = folder;
          break;
        }
      }
    }

    // 3. Fallback: match unit overview if this is a single unit summary lesson
    if (!matchedHtml && uNum !== null && lNum === 1) {
      for (const folder of candidateFolders) {
        const unitOnlyKey = `${folder}/${folder}_u${uNum}`;
        if (htmlByExactFilename.has(unitOnlyKey)) {
          matchedHtml = htmlByExactFilename.get(unitOnlyKey)!;
          matchedFolder = folder;
          break;
        }
      }
    }

    if (matchedHtml && matchedFolder) {
      matchedCount++;
      const currentHtml = lesson.metadata?.lesson_html;
      const normalizedCurrent = currentHtml ? currentHtml.replace(/\\/g, '/') : null;

      if (normalizedCurrent === matchedHtml && lesson.metadata?.html_file_enabled === true) {
        alreadyMatchedCount++;
      } else {
        newlyMatchedCount++;
        updates.push({
          id: lesson.id,
          slug: lesson.slug,
          oldHtml: currentHtml,
          newHtml: matchedHtml,
          folder: matchedFolder
        });
      }
    }
  }

  console.log(`\n--- MATCHING RESULTS ---`);
  console.log(`Total lessons matched to HTML: ${matchedCount}`);
  console.log(`Already up-to-date in DB: ${alreadyMatchedCount}`);
  console.log(`Newly matched / needing updates: ${newlyMatchedCount}`);

  if (updates.length > 0) {
    console.log(`\n[Sync] Applying updates in batches of 100 to Supabase...`);
    let applied = 0;
    const batchSize = 50;

    for (let i = 0; i < updates.length; i += batchSize) {
      const batch = updates.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async item => {
          // Fetch existing metadata to preserve all existing fields
          const existing = allLessons.find(l => l.id === item.id);
          const newMetadata = {
            ...(existing?.metadata || {}),
            lesson_html: item.newHtml,
            htmlfolder: item.folder,
            html_file_enabled: true,
            html_view_enabled: true
          };

          return supabase.from('lessons').update({ metadata: newMetadata }).eq('id', item.id);
        })
      );
      applied += batch.length;
      console.log(`Updated ${applied}/${updates.length} lessons...`);
    }
    console.log(`[Sync] Successfully updated all ${updates.length} lessons in Supabase!`);
  } else {
    console.log(`[Sync] All matched lessons are already accurately linked in Supabase!`);
  }
}

main().catch(err => {
  console.error('Fatal error running sync:', err);
  process.exit(1);
});
