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

// 1. Gather all existing HTML files from public/courses
const htmlFiles: string[] = [];

function collectHtmlFiles(dir: string, prefix = '') {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collectHtmlFiles(path.join(dir, entry.name), rel);
    } else if (entry.isFile() && entry.name.endsWith('.html') && entry.name.toLowerCase() !== 'index.html') {
      htmlFiles.push(rel.replace(/\\/g, '/'));
    }
  }
}

collectHtmlFiles(COURSES_DIR);
console.log(`[HTML Catalog] Found ${htmlFiles.length} interactive HTML files on disk.`);

// Build index of normalized HTML files for quick lookup
// Keys: normalized course + unit + lesson (e.g. "nahw10p1_u1_l1" -> "nahw10p1/nahw10p1_u1l1.html")
const fileIndex = new Map<string, string>();
const folderFiles = new Map<string, string[]>();

for (const file of htmlFiles) {
  const [folder, filename] = file.split('/');
  if (!folder || !filename) continue;

  if (!folderFiles.has(folder.toLowerCase())) {
    folderFiles.set(folder.toLowerCase(), []);
  }
  folderFiles.get(folder.toLowerCase())!.push(file);

  // Extract digits for unit and lesson
  const uMatch = filename.match(/[_\-]?u(\d+)/i) || filename.match(/unit(\d+)/i);
  const lMatch = filename.match(/l(\d+)/i) || filename.match(/lesson(\d+)/i);
  
  const cleanName = filename.toLowerCase().replace('.html', '');
  fileIndex.set(`${folder.toLowerCase()}/${cleanName}`, file);

  if (uMatch && lMatch) {
    const uNum = parseInt(uMatch[1], 10);
    const lNum = parseInt(lMatch[1], 10);
    fileIndex.set(`${folder.toLowerCase()}_u${uNum}_l${lNum}`, file);
  }
}

// Subject folder aliases mapping database course prefixes to public/courses folders
const FOLDER_ALIASES: Record<string, string[]> = {
  nhw10p1: ['nahw10p1', 'nhw10p1'],
  nhw10p2: ['nahw10p2', 'nhw10p2'],
  nhw11p1: ['nahw11p1', 'nhw11p1'],
  nhw11p2: ['nahw11p2', 'nhw11p2'],
  nhw12p2: ['nahw12p2', 'nhw12p2'],
  adb10p1: ['adab10', 'adb10', 'adab', 'adeb'],
  adb11p1: ['adab11', 'adb11', 'adab'],
  adb12p1: ['adab12p1', 'adab12', 'adab'],
  chm10: ['chem10', 'chm10'],
  chm11: ['chem11', 'chm11'],
  chm12: ['chem12', 'chm12'],
  bio10: ['bioearth10', 'bio10'],
  bio11: ['bioearth11', 'bio11'],
  bio12: ['bioearth12', 'bio12'],
  phy10: ['phy10', 'phys10'],
  phy11: ['phy11', 'phys11'],
  phy12: ['phy12', 'phys12'],
  geo7p1: ['geo7', 'geo7p1'],
  geo8p1: ['geo8', 'geo8p1'],
  geo9p1: ['geo9p1', 'geo9'],
  geo10p1: ['geo10', 'geo10p1'],
  hst7p1: ['hist7p1', 'hist7', 'hst7p1'],
  hst7p2: ['hist7p2', 'hist7', 'hst7p2'],
  hst8p1: ['hist8p1', 'hist8', 'hst8p1'],
  hst8p2: ['hist8p2', 'hist8', 'hst8p2'],
  hst9p1: ['hist9p1', 'hist9', 'hst9p1'],
  hst9p2: ['hist9p2', 'hist9', 'hst9p2'],
  hst10p1: ['hist10', 'hst10p1'],
  fkh10p1: ['fiqh10', 'fkh10p1'],
  fkh12p1: ['fiqh12p1', 'fiqh12', 'fkh12p1'],
  hdth10p1: ['hadith10', 'hdth10p1'],
  hdth11p1: ['hadith11', 'hdth11p1'],
  hdth12p1: ['hadith12p1', 'hadith12', 'hdth12p1'],
  imn10p1: ['iman10p1', 'iman10', 'imn10p1'],
  imn11p1: ['iman11', 'imn11p1'],
  imn12p1: ['iman12p1', 'iman12', 'imn12p1'],
  qrn7p1: ['quran7p1', 'quran7'],
  qrn8p1: ['quran8p1', 'quran8'],
  qrn9p1: ['quran9p1', 'quran9'],
  qrn10p1: ['quran10p1', 'quran10'],
  qrn11p1: ['quran11p1', 'quran11'],
  qrn12p1: ['quran12p1', 'quran12'],
  quran10p1: ['quran10p1', 'quran10'],
  quran11p1: ['quran11p1', 'quran11'],
  quran12p1: ['quran12p1', 'quran12'],
  rd10p1: ['read10p1', 'read10'],
  rd10p2: ['read10p2', 'read10'],
  rd11p1: ['read11p1', 'read11'],
  rd11p2: ['read11p2', 'read11'],
  read10p1: ['read10p1', 'read10'],
  read10p2: ['read10p2', 'read10'],
  read11p1: ['read11p1', 'read11'],
  read11p2: ['read11p2', 'read11'],
  sra10p1: ['sira10', 'sra10p1'],
  sra11p1: ['sira11', 'sra11p1'],
  sra11p2: ['sira11p2', 'sra11'],
  sra12p1: ['sira12p1', 'sira12'],
  sci7p1: ['sci7p1', 'sci7'],
  sci7p2: ['sci7p2', 'sci7'],
  sci8p1: ['sci8p1', 'sci8'],
  sci8p2: ['sci8p2', 'sci8'],
  sci9p1: ['sci9p1', 'sci9'],
  sci9p2: ['sci9p2', 'sci9'],
  // Mathematics
  mth10p1: ['math10p1', 'mth10p1'],
  mth10p2: ['math10p2', 'mth10p2'],
  mth11p1: ['math11p1', 'mth11p1'],
  mth11p2: ['math11p2', 'mth11p2'],
  mth12: ['math12', 'mth12'],
  mth7p1: ['math7p1', 'mth7p1'],
  mth8p1: ['math8p1', 'mth8p1'],
  mth8p2: ['math8p2', 'mth8p2'],
  mth9p1: ['math9p1', 'mth9p1'],
  mth9p2: ['math9p2', 'mth9p2'],
  math10p1: ['math10p1', 'mth10p1'],
  math10p2: ['math10p2', 'mth10p2'],
  math11p1: ['math11p1', 'mth11p1'],
  math11p2: ['math11p2', 'mth11p2'],
  math12: ['math12', 'mth12'],
  math7p1: ['math7p1', 'mth7p1'],
  math8p1: ['math8p1', 'mth8p1'],
  math8p2: ['math8p2', 'mth8p2'],
  math9p1: ['math9p1', 'mth9p1'],
  math9p2: ['math9p2', 'mth9p2'],
  soc10p1: ['soc10p1', 'soc10'],
  ne7p0: ['ne7p0'],
  ne8p1: ['ne8p1'],
  ne9p1: ['ne9p1'],
};

function matchHtmlFileForLesson(slug: string, meta: any): string | null {
  const cleanSlug = (slug || '').toLowerCase().trim();
  const rawSubject = (meta?.subject_code || meta?.course_slug || cleanSlug.split('_')[0] || '').toLowerCase();
  
  // Extract unit and lesson numbers
  const uMatch = cleanSlug.match(/[cu](\d+)/i) || String(meta?.unit_code || '').match(/\d+/);
  const lMatch = cleanSlug.match(/l(\d+)/i) || String(meta?.lesson_code || '').match(/\d+/);

  const uNum = uMatch ? parseInt(uMatch[1] || uMatch[0], 10) : null;
  const lNum = lMatch ? parseInt(lMatch[1] || lMatch[0], 10) : null;

  // Folder candidates
  const candidateFolders = new Set<string>();
  if (meta?.htmlfolder) candidateFolders.add(meta.htmlfolder.toLowerCase());
  if (rawSubject) {
    candidateFolders.add(rawSubject);
    if (rawSubject.startsWith('mth')) candidateFolders.add(rawSubject.replace(/^mth/, 'math'));
    if (rawSubject.startsWith('math')) candidateFolders.add(rawSubject.replace(/^math/, 'mth'));
  }
  if (FOLDER_ALIASES[rawSubject]) {
    for (const a of FOLDER_ALIASES[rawSubject]) candidateFolders.add(a.toLowerCase());
  }
  // Try removing 'p1', 'p2' from subject
  const strippedSubject = rawSubject.replace(/p\d+$/, '');
  if (FOLDER_ALIASES[strippedSubject]) {
    for (const a of FOLDER_ALIASES[strippedSubject]) candidateFolders.add(a.toLowerCase());
  }

  // 1. Direct index lookup by folder + u + l
  if (uNum !== null && lNum !== null) {
    for (const folder of candidateFolders) {
      const direct = fileIndex.get(`${folder}_u${uNum}_l${lNum}`);
      if (direct) return direct;
    }
  }

  // 2. Scan files in candidate folders
  for (const folder of candidateFolders) {
    const filesInFolder = folderFiles.get(folder);
    if (!filesInFolder) continue;

    // Look for exact slug in folder
    for (const f of filesInFolder) {
      const base = path.basename(f, '.html').toLowerCase();
      if (base === cleanSlug || cleanSlug.endsWith(base)) {
        return f;
      }
      if (uNum !== null && lNum !== null) {
        const lowerF = f.toLowerCase();
        // Check units/unit{N}/lesson{M}.html (e.g. math10p1)
        if (
          lowerF.includes(`unit${uNum}/lesson${lNum}.html`) ||
          lowerF.includes(`unit${uNum}/lesson_${lNum}.html`) ||
          lowerF.includes(`unit_${uNum}/lesson_${lNum}.html`) ||
          lowerF.includes(`html/u${uNum}l${lNum}.html`)
        ) {
          return f;
        }

        // Standard patterns
        const matchPatterns = [
          `_u${uNum}l${lNum}.html`,
          `u${uNum}l${lNum}.html`,
          `_u${uNum}l${lNum}-lesson.html`,
          `_u${uNum}_l${lNum}.html`,
        ];
        if (matchPatterns.some(p => lowerF.endsWith(p))) {
          return f;
        }
      }
    }
  }

  // 3. Fallback: match by filename substring in any html file
  if (uNum !== null && lNum !== null) {
    for (const f of htmlFiles) {
      const lower = f.toLowerCase();
      for (const folder of candidateFolders) {
        if (lower.startsWith(folder + '/')) {
          if (
            lower.includes(`unit${uNum}/lesson${lNum}.html`) ||
            lower.includes(`u${uNum}l${lNum}`) ||
            lower.includes(`u${uNum}_l${lNum}`)
          ) {
            return f;
          }
        }
      }
    }
  }

  return null;
}

async function run() {
  console.log('[Supabase Sync] Fetching lessons from database...');
  let offset = 0;
  const limit = 500;
  let hasMore = true;

  let totalLessons = 0;
  let matchedCount = 0;
  let updatedCount = 0;
  const sqlStatements: string[] = [];

  while (hasMore) {
    const { data: lessons, error } = await supabase
      .from('lessons')
      .select('id, slug, metadata')
      .order('id')
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[Error] Fetching lessons failed:', error);
      break;
    }

    if (!lessons || lessons.length === 0) {
      hasMore = false;
      break;
    }

    totalLessons += lessons.length;
    console.log(`[Processing] Range ${offset} to ${offset + lessons.length - 1} (${totalLessons} fetched)...`);

    for (const lesson of lessons) {
      const meta = lesson.metadata || {};
      const matchedFile = matchHtmlFileForLesson(lesson.slug, meta);

      if (matchedFile) {
        matchedCount++;
        const folder = matchedFile.split('/')[0];
        
        const needsUpdate = (
          meta.lesson_html !== matchedFile ||
          meta.htmlfolder !== folder ||
          meta.html_file_enabled !== true
        );

        if (needsUpdate) {
          const updatedMeta = {
            ...meta,
            lesson_html: matchedFile,
            htmlfolder: folder,
            html_file_enabled: true,
            html_view_enabled: true,
          };

          const { error: updateError } = await supabase
            .from('lessons')
            .update({ metadata: updatedMeta })
            .eq('id', lesson.id);

          if (!updateError) {
            updatedCount++;
          } else {
            console.error(`Failed to update lesson ${lesson.slug}:`, updateError);
          }

          // Generate SQL statement for migration/audit
          const escapedMeta = JSON.stringify(updatedMeta).replace(/'/g, "''");
          sqlStatements.push(
            `UPDATE public.lessons SET metadata = '${escapedMeta}'::jsonb WHERE id = '${lesson.id}';`
          );
        }
      }
    }

    offset += limit;
  }

  // Write SQL migration script file
  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20260916_update_lesson_html_paths.sql');
  fs.writeFileSync(
    sqlPath,
    `-- Auto-generated migration to sync HTML file paths to lesson metadata\n-- Generated on: ${new Date().toISOString()}\n\n` +
      sqlStatements.join('\n') +
      '\n'
  );

  console.log('\n======================================================');
  console.log(`[Summary] Total lessons inspected: ${totalLessons}`);
  console.log(`[Summary] Total lessons matched to real HTML files: ${matchedCount}`);
  console.log(`[Summary] Total lessons newly updated in DB: ${updatedCount}`);
  console.log(`[Summary] Saved idempotent SQL migration to: ${sqlPath}`);
  console.log('======================================================\n');
}

run().catch(console.error);
