/**
 * sync-lesson-urls.ts
 * ──────────────────────────────────────────────────────────
 * Reconciles the Supabase course hierarchy against the local
 * `public/static-courses/` HTML files.
 *
 * Usage:
 *   npx tsx scripts/sync-lesson-urls.ts --dry-run         (report only, no writes)
 *   npx tsx scripts/sync-lesson-urls.ts                    (execute changes)
 *   npx tsx scripts/sync-lesson-urls.ts --course bioearth10 (single subcourse)
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ── Resolve project root ────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const STATIC_DIR = path.join(PROJECT_ROOT, 'public', 'static-courses');

// ── CLI args ────────────────────────────────────────────────────
const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const COURSE_FILTER = (() => {
  const idx = args.indexOf('--course');
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
})();
const logPrefix = DRY_RUN ? '🔍 [DRY-RUN]' : '✏️  [EXEC]';

// ── Supabase admin client ───────────────────────────────────────
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
  || process.env.VITE_SUPABASE_ANON_KEY
  || process.env.SUPABASE_KEY
  || 'sb_publishable_2DaEOu1x78bzJPOkz-lGKA_DNXRfe6v';

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_KEY);

// ── Types ───────────────────────────────────────────────────────
interface LocalLesson {
  filename: string;       // e.g. "u1l3.html"
  unit: number;
  lesson: number | null;  // null when only unit number is present
  fullPath: string;
  relativeUrl: string;    // e.g. "/static-courses/bioearth10/u1l3.html"
}

interface LocalSubcourse {
  slug: string;           // directory name
  units: Map<number, LocalLesson[]>;
}

interface DbActivity {
  id: string;
  title: string | null;
  data: { url?: string; html?: string; [key: string]: any };
  order_index: number;
}

interface DbLesson {
  id: string;
  title: string;
  slug: string | null;
  order_index: number;
  activities: DbActivity[];
}

interface DbModule {
  id: string;
  title: string;
  slug: string | null;
  order_index: number;
  lessons: DbLesson[];
}

interface DbSubcourse {
  id: string;
  title: string;
  slug: string | null;
  order_index: number;
  modules: DbModule[];
}

interface DbCourse {
  id: string;
  title: string;
  slug: string | null;
  subcourses: DbSubcourse[];
}

// ── Stats tracker ───────────────────────────────────────────────
const stats = {
  subcoursesDeleted: 0,
  subcourseDeletionErrors: 0,
  lessonsUpdated: 0,
  lessonUpdateErrors: 0,
  activitiesCreated: 0,
  activitiesUpdated: 0,
  activityErrors: 0,
  lessonsCreated: 0,
  lessonCreateErrors: 0,
  modulesCreated: 0,
  moduleCreateErrors: 0,
};

// ══════════════════════════════════════════════════════════════════
// 1. SCAN LOCAL FILES
// ══════════════════════════════════════════════════════════════════

/**
 * Regex to extract unit and optional lesson numbers from a filename.
 * Handles patterns:
 *   u1l3.html        → unit=1 lesson=3
 *   bioearth10u2l5   → unit=2 lesson=5
 *   ar7p2_u1.html    → unit=1 lesson=null
 *   ar7p2-u10.html   → unit=10 lesson=null
 *   u3l1.html        → unit=3 lesson=1
 *
 * Strategy: find the LAST occurrence of `u\d+(l\d+)?` before `.html`
 */
const LESSON_FILE_RE = /[_-]?u(\d+)(?:[_-]?l(\d+))?\.html$/i;

function parseLessonFilename(filename: string): { unit: number; lesson: number | null } | null {
  const match = filename.match(LESSON_FILE_RE);
  if (!match) return null;
  const unit = parseInt(match[1], 10);
  const lesson = match[2] ? parseInt(match[2], 10) : null;
  return { unit, lesson };
}

function scanLocalCourses(): Map<string, LocalSubcourse> {
  const result = new Map<string, LocalSubcourse>();

  if (!fs.existsSync(STATIC_DIR)) {
    console.error(`❌ Static courses directory not found: ${STATIC_DIR}`);
    return result;
  }

  const dirs = fs.readdirSync(STATIC_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .filter(d => !d.name.startsWith('.') && d.name !== 'assets');

  for (const dir of dirs) {
    const subSlug = dir.name;
    const fullDirPath = path.join(STATIC_DIR, subSlug);
    const units = new Map<number, LocalLesson[]>();

    // Walk only top-level HTML files (not nested in assets/css/js subdirs)
    const files = fs.readdirSync(fullDirPath, { withFileTypes: true })
      .filter(f => f.isFile() && f.name.endsWith('.html'));

    // ── Group by (unit, lesson) for dedup — keep only ONE file per lesson ──
    const deduped = new Map<string, LocalLesson>(); // key: "unit-lesson"

    for (const file of files) {
      const parsed = parseLessonFilename(file.name);
      if (!parsed) continue; // skip index.html, template files, etc.

      const key = `${parsed.unit}-${parsed.lesson ?? 'u'}`;
      const relativeUrl = `/static-courses/${subSlug}/${file.name}`;
      const candidate: LocalLesson = {
        filename: file.name,
        unit: parsed.unit,
        lesson: parsed.lesson,
        fullPath: path.join(fullDirPath, file.name),
        relativeUrl,
      };

      const existing = deduped.get(key);
      if (!existing) {
        deduped.set(key, candidate);
      } else {
        // Prefer the file whose stem starts with the subcourse slug
        // (e.g. "bioearth10u1l1.html" over "u1l1.html")
        const stem = file.name.replace(/\.html$/i, '');
        const existingStem = existing.filename.replace(/\.html$/i, '');
        const startsWithSlug = stem.toLowerCase().startsWith(subSlug.toLowerCase());
        const existingStartsWithSlug = existingStem.toLowerCase().startsWith(subSlug.toLowerCase());

        if (startsWithSlug && !existingStartsWithSlug) {
          deduped.set(key, candidate); // replace short-form with prefixed
        }
        // If both or neither start with slug, keep the existing (first found)
      }
    }

    for (const lesson of deduped.values()) {
      if (!units.has(lesson.unit)) units.set(lesson.unit, []);
      units.get(lesson.unit)!.push(lesson);
    }

    if (units.size === 0) continue; // skip dirs with no parseable lessons
    result.set(subSlug, { slug: subSlug, units });
  }

  return result;
}

// ══════════════════════════════════════════════════════════════════
// 2. FETCH DB STRUCTURE
// ══════════════════════════════════════════════════════════════════

async function getEmbedTypeId(): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from('activity_types')
    .select('id')
    .eq('name', 'embed')
    .single();

  if (error || !data) {
    console.error('❌ Could not find "embed" activity type:', error);
    return null;
  }
  return data.id;
}

async function fetchDbStructure(embedTypeId: string): Promise<DbCourse[]> {
  // ── Fetch everything in parallel for speed ──
  const [coursesRes, subcoursesRes, modulesRes, lessonsRes, activitiesRes] = await Promise.all([
    supabaseAdmin.from('courses').select('id, title, slug').neq('status', 'inactive').order('created_at'),
    supabaseAdmin.from('sub_courses').select('id, title, slug, order_index, course_id').order('order_index'),
    supabaseAdmin.from('modules').select('id, title, slug, order_index, sub_course_id, course_id').order('order_index'),
    supabaseAdmin.from('lessons').select('id, title, slug, order_index, module_id').order('order_index'),
    supabaseAdmin.from('activities')
      .select('id, title, data, order_index, parent_id')
      .eq('parent_type', 'lesson')
      .eq('type_id', embedTypeId)
      .order('order_index'),
  ]);

  const courses = coursesRes.data || [];
  const subcourses = subcoursesRes.data || [];
  const modules = modulesRes.data || [];
  const lessons = lessonsRes.data || [];
  const activities = activitiesRes.data || [];

  // Index activities by parent lesson
  const actsByLesson = new Map<string, DbActivity[]>();
  for (const act of activities) {
    if (!actsByLesson.has(act.parent_id)) actsByLesson.set(act.parent_id, []);
    actsByLesson.get(act.parent_id)!.push(act as DbActivity);
  }

  // Index lessons by module
  const lesByModule = new Map<string, DbLesson[]>();
  for (const les of lessons) {
    const enriched = { ...les, activities: actsByLesson.get(les.id) || [] } as DbLesson;
    if (!lesByModule.has(les.module_id)) lesByModule.set(les.module_id, []);
    lesByModule.get(les.module_id)!.push(enriched);
  }

  // Index modules by subcourse
  const modsBySub = new Map<string, DbModule[]>();
  for (const mod of modules) {
    const enriched = { ...mod, lessons: lesByModule.get(mod.id) || [] } as DbModule;
    if (!modsBySub.has(mod.sub_course_id)) modsBySub.set(mod.sub_course_id, []);
    modsBySub.get(mod.sub_course_id)!.push(enriched);
  }

  // Index subcourses by course
  const subsByCourse = new Map<string, DbSubcourse[]>();
  for (const sc of subcourses) {
    const enriched = { ...sc, modules: modsBySub.get(sc.id) || [] } as DbSubcourse;
    if (!subsByCourse.has(sc.course_id)) subsByCourse.set(sc.course_id, []);
    subsByCourse.get(sc.course_id)!.push(enriched);
  }

  // Assemble courses
  return courses.map(c => ({
    ...c,
    subcourses: subsByCourse.get(c.id) || [],
  }));
}

// ══════════════════════════════════════════════════════════════════
// 3. DELETE ORPHAN SUBCOURSES
// ══════════════════════════════════════════════════════════════════

async function deleteOrphanSubcourses(
  dbCourses: DbCourse[],
  localMap: Map<string, LocalSubcourse>,
  scopeSubcourse: string | null,
): Promise<void> {
  for (const course of dbCourses) {
    for (const sc of course.subcourses) {
      const scSlug = sc.slug || sc.title.toLowerCase().replace(/[^a-z0-9]/g, '');

      // If scoped, only check the matching subcourse — skip everything else
      if (scopeSubcourse && scSlug !== scopeSubcourse) continue;

      if (localMap.has(scSlug)) continue; // exists locally, keep it

      console.log(`${logPrefix} Deleting orphan subcourse: "${sc.title}" (slug: ${scSlug}) [course: ${course.title}]`);

      if (!DRY_RUN) {
        // Cascade delete: modules → lessons → activities via ON DELETE CASCADE
        // But we need to delete in order since activities are polymorphic (no FK cascade)
        for (const mod of sc.modules) {
          for (const les of mod.lessons) {
            // Delete activities for this lesson
            const { error: actErr } = await supabaseAdmin
              .from('activities')
              .delete()
              .eq('parent_type', 'lesson')
              .eq('parent_id', les.id);
            if (actErr) {
              console.error(`  ⚠️  Failed to delete activities for lesson ${les.id}:`, actErr.message);
              stats.activityErrors++;
            }
          }
          // Delete lessons for this module
          const { error: lesErr } = await supabaseAdmin
            .from('lessons')
            .delete()
            .eq('module_id', mod.id);
          if (lesErr) {
            console.error(`  ⚠️  Failed to delete lessons for module ${mod.id}:`, lesErr.message);
            stats.subcourseDeletionErrors++;
          }
        }
        // Delete modules
        const { error: modErr } = await supabaseAdmin
          .from('modules')
          .delete()
          .eq('sub_course_id', sc.id);
        if (modErr) {
          console.error(`  ⚠️  Failed to delete modules for subcourse ${sc.id}:`, modErr.message);
          stats.subcourseDeletionErrors++;
        }
        // Delete the subcourse itself
        const { error: scErr } = await supabaseAdmin
          .from('sub_courses')
          .delete()
          .eq('id', sc.id);
        if (scErr) {
          console.error(`  ⚠️  Failed to delete subcourse ${sc.id}:`, scErr.message);
          stats.subcourseDeletionErrors++;
        } else {
          stats.subcoursesDeleted++;
        }
      } else {
        stats.subcoursesDeleted++;
      }
    }
  }
}

// ══════════════════════════════════════════════════════════════════
// 4. SYNC LESSONS — UPDATE TITLES + EMBED URLS, CREATE MISSING
// ══════════════════════════════════════════════════════════════════

function findMatchingLocalLesson(
  localSub: LocalSubcourse,
  unitNumber: number,
  lessonNumber: number | null,
): LocalLesson | undefined {
  const unitLessons = localSub.units.get(unitNumber);
  if (!unitLessons) return undefined;

  // Try exact match first
  for (const l of unitLessons) {
    if (l.lesson === lessonNumber) return l;
  }
  // If lessonNumber is null, return the first lesson in the unit
  if (lessonNumber === null && unitLessons.length > 0) return unitLessons[0];
  return undefined;
}

async function syncLessons(
  dbCourses: DbCourse[],
  localMap: Map<string, LocalSubcourse>,
  embedTypeId: string,
  scopeSubcourse: string | null,
): Promise<void> {
  for (const course of dbCourses) {
    for (const sc of course.subcourses) {
      const scSlug = sc.slug || sc.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      // If scoped, skip non-matching subcourses
      if (scopeSubcourse && scSlug !== scopeSubcourse) continue;
      const localSub = localMap.get(scSlug);
      if (!localSub) continue; // orphan, already handled above

      // Tracking sets to avoid duplicate slug creation attempts
      const createdSlugs = new Set<string>();

      // ── PHASE 1: Update existing lessons in existing modules ──
      for (const mod of sc.modules) {
        const unitNum = mod.order_index || 0;
        const unitLessons = localSub.units.get(unitNum);

        for (const dbLes of mod.lessons) {
          const lessonNum = dbLes.order_index || 0;
          const localLes = findMatchingLocalLesson(localSub, unitNum, lessonNum);

          if (!localLes) continue;

          // Only update title if it's empty — preserve existing Arabic titles
          const newTitle = (!dbLes.title || dbLes.title.trim() === '')
            ? buildArabicTitle(localLes.filename, sc.title, unitNum, lessonNum)
            : dbLes.title;

          if (newTitle !== dbLes.title) {
            console.log(`${logPrefix} Set lesson title: (empty) → "${newTitle}"`);
            if (!DRY_RUN) {
              const { error } = await supabaseAdmin
                .from('lessons')
                .update({ title: newTitle })
                .eq('id', dbLes.id);
              if (error) { stats.lessonUpdateErrors++; }
              else { stats.lessonsUpdated++; }
            } else { stats.lessonsUpdated++; }
          }

          // Update or create embed activity
          const embedActivity = dbLes.activities[0];
          if (embedActivity) {
            const currentUrl = embedActivity.data?.url || '';
            if (currentUrl !== localLes.relativeUrl) {
              console.log(`${logPrefix} Update embed URL: "${currentUrl}" → "${localLes.relativeUrl}"`);
              if (!DRY_RUN) {
                const { error } = await supabaseAdmin
                  .from('activities')
                  .update({ data: { ...embedActivity.data, url: localLes.relativeUrl }, title: newTitle })
                  .eq('id', embedActivity.id);
                if (error) { stats.activityErrors++; }
                else { stats.activitiesUpdated++; }
              } else { stats.activitiesUpdated++; }
            }
          } else {
            console.log(`${logPrefix} Create embed activity for lesson "${dbLes.title}" → ${localLes.relativeUrl}`);
            if (!DRY_RUN) {
              const { error } = await supabaseAdmin
                .from('activities')
                .insert({ type_id: embedTypeId, title: newTitle, data: { url: localLes.relativeUrl }, parent_type: 'lesson', parent_id: dbLes.id, order_index: 0, is_published: true, is_required: true, xp_reward: 10 });
              if (error) { stats.activityErrors++; }
              else { stats.activitiesCreated++; }
            } else { stats.activitiesCreated++; }
          }
        }

        // ── Create missing lessons for THIS existing module ──
        if (unitLessons) {
          const existingNums = new Set(mod.lessons.map(l => l.order_index));
          for (const localLes of unitLessons) {
            const lessonNum = localLes.lesson || 0;
            if (existingNums.has(lessonNum)) continue;
            const slug = localLes.filename.replace('.html', '');
            if (createdSlugs.has(slug)) continue;
            createdSlugs.add(slug);

            const lesTitle = buildArabicTitle(localLes.filename, sc.title, unitNum, lessonNum);
            console.log(`${logPrefix} Create missing lesson: "${lesTitle}" → ${localLes.relativeUrl}`);
            stats.lessonsCreated++;
            if (!DRY_RUN) {
              const { data: nl, error: le } = await supabaseAdmin
                .from('lessons')
                .insert({ module_id: mod.id, title: lesTitle, slug, order_index: lessonNum, metadata: {} })
                .select('id').single();
              if (le || !nl) {
                console.error(`  ⚠️  Failed to create lesson:`, le?.message);
                stats.lessonCreateErrors++; continue;
              }
              const { error: ae } = await supabaseAdmin
                .from('activities')
                .insert({ type_id: embedTypeId, title: lesTitle, data: { url: localLes.relativeUrl }, parent_type: 'lesson', parent_id: nl.id, order_index: 0, is_published: true, is_required: true, xp_reward: 10 });
              if (ae) { stats.activityErrors++; }
              else { stats.activitiesCreated++; }
            } else { stats.activitiesCreated++; }
          }
        }
      }

      // ── PHASE 2: Create missing modules + lessons (ONCE per subcourse) ──
      for (const [localUnitNum, localUnitLessons] of localSub.units) {
        if (localUnitLessons.length === 0) continue;
        if (sc.modules.some(m => m.order_index === localUnitNum)) continue; // module exists

        const modSlug = `unit-${localUnitNum}-${scSlug}`;
        if (createdSlugs.has(modSlug)) continue;
        createdSlugs.add(modSlug);

        const modTitle = `الوحدة ${localUnitNum}`;
        console.log(`${logPrefix} Create missing module: "${modTitle}" for subcourse "${sc.title}"`);
        stats.modulesCreated++;

        if (!DRY_RUN) {
          const { data: newMod, error: modErr } = await supabaseAdmin
            .from('modules')
            .insert({ sub_course_id: sc.id, course_id: course.id, title: modTitle, slug: modSlug, order_index: localUnitNum, metadata: {} })
            .select('id').single();

          if (modErr || !newMod) {
            console.error(`  ⚠️  Failed to create module:`, modErr?.message);
            stats.moduleCreateErrors++; continue;
          }

          for (const localLes of localUnitLessons) {
            const lesTitle = buildArabicTitle(localLes.filename, sc.title, localUnitNum, localLes.lesson || 0);
            const lesSlug = localLes.filename.replace('.html', '');
            if (createdSlugs.has(lesSlug)) continue;
            createdSlugs.add(lesSlug);

            const { data: nl, error: le } = await supabaseAdmin
              .from('lessons')
              .insert({ module_id: newMod.id, title: lesTitle, slug: lesSlug, order_index: localLes.lesson || 0, metadata: {} })
              .select('id').single();
            if (le || !nl) { stats.lessonCreateErrors++; continue; }
            stats.lessonsCreated++;

            const { error: ae } = await supabaseAdmin
              .from('activities')
              .insert({ type_id: embedTypeId, title: lesTitle, data: { url: localLes.relativeUrl }, parent_type: 'lesson', parent_id: nl.id, order_index: 0, is_published: true, is_required: true, xp_reward: 10 });
            if (ae) { stats.activityErrors++; }
            else { stats.activitiesCreated++; }
          }
        } else {
          stats.lessonsCreated += localUnitLessons.length;
          stats.activitiesCreated += localUnitLessons.length;
        }
      }
    }
  }
}

// ══════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════

function buildArabicTitle(
  filename: string,
  subcourseTitle: string,
  unitNum: number,
  lessonNum: number,
): string {
  const stem = filename.replace(/\.html$/i, '');
  // Try to extract a meaningful name from filename
  const clean = stem
    .replace(/^[a-z]+\d+[a-z]?/i, '')  // remove subject prefix like bioearth10, chem11
    .replace(/^[-_]+/, '')
    .replace(/^u\d+[-_]?/, '')          // remove unit prefix
    .replace(/^l\d+[-_]?/, '');         // remove lesson prefix

  if (clean && clean.length > 1) {
    return `${subcourseTitle} - ${clean}`;
  }
  return `${subcourseTitle} - الوحدة ${unitNum} الدرس ${lessonNum}`;
}

// ══════════════════════════════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════════════════════════════

async function main() {
  console.log('═'.repeat(60));
  console.log('📚 Lesson Activities URL Checker & Sync');
  console.log('═'.repeat(60));
  console.log(`Mode:        ${DRY_RUN ? 'DRY-RUN (no writes)' : 'EXECUTION (writes enabled)'}`);
  console.log(`Course scope: ${COURSE_FILTER || 'ALL'}`);
  console.log(`Static dir:  ${STATIC_DIR}`);
  console.log(`Supabase:    ${SUPABASE_URL}`);
  console.log('═'.repeat(60));

  // ── Step 1: Scan local files ──
  console.log('\n📁 Scanning local static-courses...');
  const localMap = scanLocalCourses();
  console.log(`   Found ${localMap.size} subcourses with content locally.`);
  if (COURSE_FILTER) {
    const filtered = new Map<string, LocalSubcourse>();
    if (localMap.has(COURSE_FILTER)) {
      filtered.set(COURSE_FILTER, localMap.get(COURSE_FILTER)!);
    }
    for (const [key, val] of filtered) localMap.clear();
    for (const [key, val] of filtered) localMap.set(key, val);
    console.log(`   🔎 Scoped to: ${COURSE_FILTER}`);
  }
  for (const [slug, sub] of localMap) {
    const unitCount = sub.units.size;
    const lessonCount = Array.from(sub.units.values()).reduce((s, l) => s + l.length, 0);
    console.log(`     ${slug}: ${unitCount} units, ${lessonCount} lessons`);
  }

  // ── Step 2: Fetch DB structure ──
  console.log('\n🗄️  Fetching database structure...');
  const embedTypeId = await getEmbedTypeId();
  if (!embedTypeId) {
    console.error('❌ Cannot continue without embed activity type ID.');
    process.exit(1);
  }
  console.log(`   Embed activity type ID: ${embedTypeId}`);

  const dbCourses = await fetchDbStructure(embedTypeId);
  const totalSubcourses = dbCourses.reduce((s, c) => s + c.subcourses.length, 0);
  const totalModules = dbCourses.reduce((s, c) => s + c.subcourses.reduce((sm, sc) => sm + sc.modules.length, 0), 0);
  const totalLessons = dbCourses.reduce((s, c) =>
    s + c.subcourses.reduce((sm, sc) =>
      sm + sc.modules.reduce((sl, m) => sl + m.lessons.length, 0), 0), 0);
  const totalActivities = dbCourses.reduce((s, c) =>
    s + c.subcourses.reduce((sm, sc) =>
      sm + sc.modules.reduce((sl, m) =>
        sl + m.lessons.reduce((sa, l) => sa + l.activities.length, 0), 0), 0), 0);
  console.log(`   ${dbCourses.length} courses, ${totalSubcourses} subcourses, ${totalModules} modules, ${totalLessons} lessons, ${totalActivities} embed activities`);

  // ── Step 3: Delete orphan subcourses ──
  console.log('\n🗑️  Checking for orphan subcourses (in DB but not local)...');
  await deleteOrphanSubcourses(dbCourses, localMap, COURSE_FILTER);

  // ── Step 4: Sync lessons ──
  console.log('\n🔄 Syncing lesson titles and embed URLs...');
  await syncLessons(dbCourses, localMap, embedTypeId, COURSE_FILTER);

  // ── Report ──
  console.log('\n' + '═'.repeat(60));
  console.log('📊 SYNC REPORT');
  console.log('═'.repeat(60));
  console.log(`  Subcourses deleted:    ${stats.subcoursesDeleted}`);
  console.log(`  Subcourse del errors:  ${stats.subcourseDeletionErrors}`);
  console.log(`  Modules created:       ${stats.modulesCreated}`);
  console.log(`  Module create errors:  ${stats.moduleCreateErrors}`);
  console.log(`  Lessons created:       ${stats.lessonsCreated}`);
  console.log(`  Lesson create errors:  ${stats.lessonCreateErrors}`);
  console.log(`  Lessons updated:       ${stats.lessonsUpdated}`);
  console.log(`  Lesson update errors:  ${stats.lessonUpdateErrors}`);
  console.log(`  Activities created:    ${stats.activitiesCreated}`);
  console.log(`  Activities updated:    ${stats.activitiesUpdated}`);
  console.log(`  Activity errors:       ${stats.activityErrors}`);
  console.log('═'.repeat(60));

  if (DRY_RUN) {
    console.log('\n🔍 This was a DRY RUN. No changes were made.');
    console.log('   Run without --dry-run to execute these changes.');
  } else {
    console.log('\n✅ Sync complete!');
  }
}

main().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
