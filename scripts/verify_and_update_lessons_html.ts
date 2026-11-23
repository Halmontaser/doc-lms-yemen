import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { cleanUnitCode, cleanLessonCode, COURSE_FOLDERS } from '../src/lib/utils';

// Load environment variables
dotenv.config();
const envPath = fs.existsSync('.env') ? '.env' : path.join(__dirname, '..', '.env');
dotenv.config({ path: envPath });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Supabase credentials missing in .env!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Recursively find all .html files in a directory
 */
function findHtmlFiles(dir: string, baseDir: string = dir): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findHtmlFiles(fullPath, baseDir));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      results.push(relPath);
    }
  }
  return results;
}

async function main() {
  console.log('🚀 Starting HTML Lesson Verification & Synchronization...');

  // 1. Scan public/courses directory for actual HTML courseware
  const publicCoursesDir = path.join(process.cwd(), 'public', 'courses');
  const staticCoursesDir = path.join(process.cwd(), 'public', 'static-courses');

  const publicHtmlFiles = findHtmlFiles(publicCoursesDir);
  const staticHtmlFiles = findHtmlFiles(staticCoursesDir);
  const allAvailableFiles = new Set<string>([
    ...publicHtmlFiles.map(f => f.toLowerCase()),
    ...staticHtmlFiles.map(f => `static-courses/${f}`.toLowerCase()),
  ]);

  console.log(`📁 Found ${publicHtmlFiles.length} HTML files in public/courses`);
  if (staticHtmlFiles.length > 0) {
    console.log(`📁 Found ${staticHtmlFiles.length} HTML files in public/static-courses`);
  }

  // Build a lookup map of relative file paths in original casing
  const fileCaseMap = new Map<string, string>();
  for (const f of publicHtmlFiles) {
    fileCaseMap.set(f.toLowerCase(), f);
  }
  for (const f of staticHtmlFiles) {
    const key = `static-courses/${f}`.toLowerCase();
    fileCaseMap.set(key, `static-courses/${f}`);
  }

  // Helper to fetch all records with range pagination beyond the 1,000 row PostgREST limit
  async function fetchAllPaged(tableName: string, selectFields: string): Promise<any[]> {
    const allRows: any[] = [];
    const pageSize = 1000;
    let page = 0;
    let hasMore = true;

    while (hasMore) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const { data, error } = await supabase
        .from(tableName)
        .select(selectFields)
        .range(from, to);

      if (error) {
        throw error;
      }

      if (data && data.length > 0) {
        allRows.push(...data);
        if (data.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }

    return allRows;
  }

  // 2. Fetch all courses, modules, and lessons from Supabase (with full pagination)
  console.log('📡 Fetching all courses, modules, and lessons from Supabase (full pagination)...');
  const courses = await fetchAllPaged('courses', 'id, slug, subject, metadata');
  console.log(`📦 Loaded ${courses.length} courses.`);

  const modules = await fetchAllPaged('modules', 'id, course_id, slug, title, order_index');
  console.log(`📦 Loaded ${modules.length} modules.`);

  const lessons = await fetchAllPaged('lessons', 'id, module_id, slug, title, metadata');
  console.log(`📦 Loaded ${lessons.length} lessons in total.`);

  const courseMap = new Map<string, any>();
  courses.forEach(c => courseMap.set(c.id, c));

  const moduleMap = new Map<string, any>();
  modules.forEach(m => moduleMap.set(m.id, m));

  console.log(`📊 Processing ${lessons.length} lessons across ${courses.length} courses...`);

  let verifiedCount = 0;
  let hiddenCount = 0;
  let updatedCount = 0;
  const courseHtmlStats = new Map<string, { total: number; withHtml: number }>();

  // Process lessons in batches of 50
  const BATCH_SIZE = 50;
  for (let i = 0; i < lessons.length; i += BATCH_SIZE) {
    const batch = lessons.slice(i, i + BATCH_SIZE);
    
    await Promise.all(batch.map(async (lesson) => {
      const mod = moduleMap.get(lesson.module_id);
      const course = mod ? courseMap.get(mod.course_id) : null;
      
      const courseSlug = (course?.slug || '').toLowerCase().trim();
      const rawSubject = (course?.metadata?.subject_code || courseSlug || '').toLowerCase().trim();
      const rawUnit = mod?.slug || '';
      const rawLesson = lesson.slug || lesson.metadata?.lesson_code || '';

      const u = cleanUnitCode(rawUnit);
      const l = cleanLessonCode(rawLesson);
      const uNum = u.replace(/\D+/g, '') || '1';
      const lNum = l.replace(/\D+/g, '') || '1';

      const folder = (COURSE_FOLDERS[rawSubject] || COURSE_FOLDERS[courseSlug] || rawSubject).replace(/^\/+|\/+$/g, '');

      // Track course stats
      if (courseSlug) {
        if (!courseHtmlStats.has(courseSlug)) {
          courseHtmlStats.set(courseSlug, { total: 0, withHtml: 0 });
        }
        courseHtmlStats.get(courseSlug)!.total++;
      }

      // Check candidate relative paths
      const candidates: string[] = [];

      // 1. Existing explicit lesson_html or html_url
      const explicit = lesson.html_url || lesson.metadata?.lesson_html || lesson.metadata?.activity_data?.lesson_html;
      if (explicit && typeof explicit === 'string' && !explicit.startsWith('http')) {
        const clean = explicit.replace(/\\/g, '/').replace(/^\/?(courses\/|course\/)/i, '').replace(/^\/+/, '');
        candidates.push(clean);
      }

      // 2. Standard pattern variations
      if (folder) {
        candidates.push(`${folder}/${folder}_${u}${l}.html`);
        candidates.push(`${folder}/${folder}${u}${l}.html`);
        candidates.push(`${folder}/${u}${l}.html`);
        candidates.push(`${folder}/units/unit${uNum}/lesson${lNum}.html`);
        candidates.push(`${folder}/units/unit${uNum}/lesson_${lNum}.html`);
        candidates.push(`${folder}/unit${uNum}/lesson${lNum}.html`);
        candidates.push(`${folder}/html/${u}${l}.html`);
        candidates.push(`${folder}/lesson-output/unit${uNum}/lesson${lNum}.html`);
        if (rawLesson) {
          candidates.push(`${folder}/${rawLesson}.html`);
          candidates.push(`${folder}/${folder}_${rawLesson}.html`);
        }
      }

      // Test candidates against allAvailableFiles
      let matchedPath: string | null = null;
      for (const cand of candidates) {
        const lowerCand = cand.toLowerCase();
        if (allAvailableFiles.has(lowerCand)) {
          matchedPath = fileCaseMap.get(lowerCand) || cand;
          break;
        }
      }

      const meta = lesson.metadata || {};
      const currentEnabled = meta.html_file_enabled;
      const currentUrl = meta.lesson_html || meta.activity_data?.lesson_html;

      if (matchedPath) {
        verifiedCount++;
        if (courseSlug) courseHtmlStats.get(courseSlug)!.withHtml++;

        // Only update if changed
        if (currentEnabled !== true || currentUrl !== matchedPath) {
          const updatedMeta = {
            ...meta,
            html_file_enabled: true,
            html_view_enabled: true,
            lesson_html: matchedPath,
            activity_data: {
              ...(meta.activity_data || {}),
              html_file_enabled: true,
              html_view_enabled: true,
              lesson_html: matchedPath,
            }
          };

          const { error: upErr } = await supabase
            .from('lessons')
            .update({
              metadata: updatedMeta
            })
            .eq('id', lesson.id);

          if (!upErr) updatedCount++;
        }
      } else {
        hiddenCount++;

        // Only update if changed
        if (currentEnabled !== false || currentUrl) {
          const updatedMeta = {
            ...meta,
            html_file_enabled: false,
            html_view_enabled: false,
            lesson_html: null,
            activity_data: {
              ...(meta.activity_data || {}),
              html_file_enabled: false,
              html_view_enabled: false,
              lesson_html: null,
            }
          };

          const { error: upErr } = await supabase
            .from('lessons')
            .update({
              metadata: updatedMeta
            })
            .eq('id', lesson.id);

          if (!upErr) updatedCount++;
        }
      }
    }));
  }

  // 3. Update public/courses_data.csv if present
  const csvPath = path.join(process.cwd(), 'public', 'courses_data.csv');
  if (fs.existsSync(csvPath)) {
    try {
      const csvContent = fs.readFileSync(csvPath, 'utf-8');
      const records = parse(csvContent, {
        relax_quotes: true,
        skip_empty_lines: true,
        record_delimiter: ['\r\n', '\n', '\r']
      }) as string[][];

      if (records.length > 1) {
        const header = records[0];
        const hasHtmlIdx = header.findIndex(h => h.trim().toLowerCase() === 'has html');
        const filenameIdx = header.findIndex(h => h.trim().toLowerCase() === 'filename');

        const colToUpdate = hasHtmlIdx !== -1 ? hasHtmlIdx : 11;
        const colFilename = filenameIdx !== -1 ? filenameIdx : 0;

        for (let j = 1; j < records.length; j++) {
          const row = records[j];
          const filename = row[colFilename] || '';
          const scMatch = filename.replace(/_final\.json$/i, '');
          const stats = courseHtmlStats.get(scMatch.toLowerCase());
          
          if (stats && colToUpdate < row.length) {
            row[colToUpdate] = stats.withHtml > 0 ? 'Yes' : 'No';
          }
        }

        const toCsvRow = (cols: (string | number | undefined | null)[]): string => {
          return cols.map(val => {
            const s = String(val ?? '');
            if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
              return `"${s.replace(/"/g, '""')}"`;
            }
            return s;
          }).join(',');
        };

        const serialized = records.map(row => toCsvRow(row)).join('\n');
        fs.writeFileSync(csvPath, serialized, 'utf-8');
        console.log(`📄 Updated public/courses_data.csv with verified 'Has HTML' column!`);
      }
    } catch (csvErr) {
      console.warn('⚠️ Could not update courses_data.csv:', csvErr);
    }
  }

  console.log('\n════════════════════════════════════════════════════════');
  console.log('🎉 HTML Lesson Verification Completed!');
  console.log(`✅ Total Lessons Processed : ${lessons.length}`);
  console.log(`🌟 Verified Lessons (HTML Enabled) : ${verifiedCount}`);
  console.log(`🙈 Unverified Lessons (HTML Hidden)  : ${hiddenCount}`);
  console.log(`💾 Database Rows Updated    : ${updatedCount}`);
  console.log('════════════════════════════════════════════════════════\n');
}

main().catch(err => {
  console.error('Fatal error during verification:', err);
  process.exit(1);
});
