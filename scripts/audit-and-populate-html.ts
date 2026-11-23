import * as fs from 'fs';
import * as path from 'path';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const COURSES_DIR = path.resolve(process.cwd(), 'public/courses');

// 1. Scan public/courses on disk
interface DiskHtmlFile {
  folder: string;
  relativePath: string;
  filename: string;
  unit: number | null;
  lesson: number | null;
}

const diskFiles: DiskHtmlFile[] = [];
const diskByFolderUnitLesson = new Map<string, string>();
const diskByFolderFilename = new Map<string, string>();

if (fs.existsSync(COURSES_DIR)) {
  function scan(dir: string, currentFolder = '') {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, item.name);
      if (item.isDirectory() && item.name !== 'assets') {
        scan(fullPath, currentFolder ? `${currentFolder}/${item.name}` : item.name);
      } else if (item.isFile() && item.name.endsWith('.html') && item.name.toLowerCase() !== 'index.html') {
        const topFolder = currentFolder.split('/')[0].toLowerCase();
        const rel = path.relative(COURSES_DIR, fullPath).replace(/\\/g, '/');
        const fname = path.basename(item.name, '.html').toLowerCase();

        let u: number | null = null;
        let l: number | null = null;

        // Pattern: u1l1 or u1_l1
        const m1 = fname.match(/u(\d+)[_l](\d+)/i) || fname.match(/u(\d+)l(\d+)/i);
        if (m1) {
          u = parseInt(m1[1], 10);
          l = parseInt(m1[2], 10);
        } else {
          // Pattern: units/unit1/lesson1.html
          const m2 = rel.match(/unit(\d+)[/\\]lesson_?(\d+)/i);
          if (m2) {
            u = parseInt(m2[1], 10);
            l = parseInt(m2[2], 10);
          }
        }

        diskFiles.push({
          folder: topFolder,
          relativePath: rel,
          filename: fname,
          unit: u,
          lesson: l
        });

        diskByFolderFilename.set(`${topFolder}/${fname}`, rel);
        if (u !== null && l !== null) {
          diskByFolderUnitLesson.set(`${topFolder}_u${u}_l${l}`, rel);
        }
      }
    }
  }
  scan(COURSES_DIR);
}

console.log(`[Audit] Indexed ${diskFiles.length} interactive HTML files on disk in public/courses/`);
console.log(`[Audit] Indexed ${diskByFolderUnitLesson.size} distinct (folder + unit + lesson) coordinates.`);

// 2. Read lessons_html_catalog.json
const catalogPath = path.resolve(process.cwd(), 'lessons_html_catalog.json');
if (!fs.existsSync(catalogPath)) {
  console.error(`Missing catalog file at ${catalogPath}`);
  process.exit(1);
}

const lessons = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));

// Aliases for course folders
const FOLDER_MAP: Record<string, string> = {
  nhw10p1: 'nahw10p1', nhw10p2: 'nahw10p2',
  nhw11p1: 'nahw11p1', nhw11p2: 'nahw11p2',
  nhw12p2: 'nahw12p2',
  adb10p1: 'adab10', adb11p1: 'adab11', adb12p1: 'adab12p1',
  chm10p1: 'chem10', chm11p1: 'chem11', chm12p1: 'chem12',
  bio10p1: 'bioearth10', bio11p1: 'bioearth11', bio12p1: 'bioearth12',
  phy10p1: 'phy10', phy11p1: 'phy11', phy12p1: 'phy12',
  mth10p1: 'math10p1', mth10p2: 'math10p2',
  mth11p1: 'math11p1', mth11p2: 'math11p2',
  mth7p1: 'math7p1', mth8p1: 'math8p1', mth8p2: 'math8p2',
  mth9p1: 'math9p1', mth9p2: 'math9p2',
  mth12: 'math12', mth12p1: 'math12',
  fkh10p1: 'fiqh10', fkh11p1: 'iman11', fkh12p1: 'fiqh12p1',
  hdth10p1: 'hadith10', hdth11p1: 'hadith11', hdth12p1: 'hadith12p1',
  iman10p1: 'iman10p1', iman11: 'iman11', iman12p1: 'iman12p1',
  imn10p1: 'iman10p1', imn11p1: 'iman11', imn12p1: 'iman12p1',
  sra10p1: 'sira10', sra11p1: 'sira11', sra11p2: 'sira11p2', sra12p1: 'sira12p1',
  geo7p1: 'geo7', geo8p1: 'geo8', geo9p1: 'geo9p1', geo10p1: 'geo10',
  hst7p1: 'hist7p1', hst7p2: 'hist7p2', hst8p1: 'hist8p1', hst8p2: 'hist8p2', hst9p1: 'hist9p1', hst9p2: 'hist9p2',
  soc7p1: 'geo7', soc8p1: 'geo8', soc9p1: 'geo9p1', soc10p1: 'soc10p1', ysoc10p1: 'soc10p1',
  rd10p1: 'read10p1', rd10p2: 'read10p2', rd11p1: 'read11p1', rd11p2: 'read11p2',
  islm7p1: 'islamic7p1', islm7p2: 'islamic7p2', islm8p1: 'islamic8p1', islm8p2: 'islamic8p2', islm9p1: 'islamic9p1',
  qrn7p1: 'quran7p1', qrn8p1: 'quran8p1', qrn9p1: 'quran9p1', qrn10p1: 'quran10p1', qrn11p1: 'quran11p1', qrn12p1: 'quran12p1'
};

let alreadyLinked = 0;
let primaryOrEnglish = 0;
let newlyMatched = 0;
let unmatchable = 0;

const newlyMatchedList: Array<{
  lesson_id: string;
  lesson_name: string;
  course_code: string;
  matched_html: string;
}> = [];

for (const lesson of lessons) {
  if (lesson.lesson_html) {
    alreadyLinked++;
    continue;
  }

  const cCode = (lesson.course_code || '').toLowerCase().trim();
  const gradeMatch = cCode.match(/(\d+)/);
  const grade = gradeMatch ? parseInt(gradeMatch[1], 10) : 0;
  const isEnglish = cCode.startsWith('en') || cCode.startsWith('ne');

  // Primary grades 1-6 and English courses don't have HTML courseware by design
  if ((grade >= 1 && grade <= 6) || isEnglish) {
    primaryOrEnglish++;
    continue;
  }

  // Extract unit and lesson numbers
  const lCode = String(lesson.lesson_code || '').toLowerCase();
  const uMatch = lCode.match(/u(\d+)/) || lCode.match(/c(\d+)/);
  const lMatch = lCode.match(/l(\d+)/) || lCode.match(/(\d+)$/);

  const uNum = uMatch ? parseInt(uMatch[1], 10) : 1;
  const lNum = lMatch ? parseInt(lMatch[1], 10) : 1;

  // Folder candidates
  const folder = FOLDER_MAP[cCode] || lesson.htmlfolder || cCode;
  const foldersToTry = [folder, cCode, FOLDER_MAP[cCode]].filter(Boolean);

  let match: string | null = null;
  for (const f of foldersToTry) {
    const key = `${f.toLowerCase()}_u${uNum}_l${lNum}`;
    if (diskByFolderUnitLesson.has(key)) {
      match = diskByFolderUnitLesson.get(key)!;
      break;
    }
  }

  if (match) {
    newlyMatched++;
    newlyMatchedList.push({
      lesson_id: lesson.lesson_id,
      lesson_name: lesson.lesson_name,
      course_code: lesson.course_code,
      matched_html: match
    });
  } else {
    unmatchable++;
  }
}

console.log('\n======================================================');
console.log('                 HTML AUDIT REPORT                    ');
console.log('======================================================');
console.log(`Total Lessons in LMS Database:        ${lessons.length}`);
console.log(`1. Already has explicit lesson_html:  ${alreadyLinked} (${((alreadyLinked/lessons.length)*100).toFixed(1)}%)`);
console.log(`2. Primary (Grades 1-6) / English:    ${primaryOrEnglish} (No HTML expected by design)`);
console.log(`3. Newly Matched to Disk HTML:        ${newlyMatched}`);
console.log(`4. Remaining Unmatched (Prep/Sec):    ${unmatchable}`);
console.log('======================================================\n');

if (newlyMatchedList.length > 0) {
  console.log('--- Sample First 5 Newly Matched Lessons ---');
  console.log(JSON.stringify(newlyMatchedList.slice(0, 5), null, 2));

  // Save report to disk
  const reportPath = path.resolve(process.cwd(), 'html_match_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(newlyMatchedList, null, 2), 'utf-8');
  console.log(`\nSaved all ${newlyMatchedList.length} candidate matches to: ${reportPath}`);
}
