// Map LMS English lessons -> engyup lesson UUIDs.
// Writes `metadata.engyup_lesson_id` into the LMS `lessons` table, matched by:
//   grade (7-12) -> engyup course "Grade N"
//   module order_index -> export module index
//   lesson title ("1.1", "1.2", ...) -> export lesson title
//
// Usage:
//   node scripts/map-engyup-lessons.cjs            # dry run (reports only)
//   node scripts/map-engyup-lessons.cjs --apply    # actually write
//   DRY_RUN=0 node scripts/map-engyup-lessons.cjs  # also writes (env var)
//
// Reads engyup's `english-activities-export.json`. Defaults to the WSL UNC path;
// override with ENGYUP_EXPORT_PATH.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APPLY = process.argv.includes('--apply');
const DRY_RUN = !APPLY && process.env.DRY_RUN !== '0';

const EXPORT_CANDIDATES = [
  process.env.ENGYUP_EXPORT_PATH,
  '\\\\wsl.localhost\\Ubuntu-24.04\\home\\harby\\projects\\engyup\\english-activities-export.json',
  '//wsl.localhost/Ubuntu-24.04/home/harby/projects/engyup/english-activities-export.json',
  '/home/harby/projects/engyup/english-activities-export.json',
].filter(Boolean);

const GRADE_TO_COURSE = {
  7: 'Grade 7', 8: 'Grade 8', 9: 'Grade 9',
  10: 'Grade 10', 11: 'Grade 11', 12: 'Grade 12',
};

function findExport() {
  for (const p of EXPORT_CANDIDATES) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (_e) { /* ignore */ }
  }
  throw new Error('engyup export JSON not found. Set ENGYUP_EXPORT_PATH. Tried:\n  ' + EXPORT_CANDIDATES.join('\n  '));
}

async function rest(method, p, body) {
  const res = await fetch(SUPABASE_URL + '/rest/v1' + p, {
    method,
    headers: {
      apikey: KEY,
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${p} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function main() {
  if (!KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY (check .env)');

  const exportPath = findExport();
  console.log('Reading engyup export:', exportPath);
  const data = JSON.parse(fs.readFileSync(exportPath, 'utf8'));

  const engyupByCourse = new Map();
  for (const c of (data.courses || [])) engyupByCourse.set(c.title, c.modules || []);

  const courses = await rest('GET', '/courses?select=id,slug,title,grade,subject&subject=eq.English&order=slug&limit=50');
  console.log('English courses:', (courses || []).map((c) => `${c.slug}(g${c.grade})`).join(', '), '\n');

  let totalLessons = 0, totalMapped = 0, totalSkipped = 0;
  const ops = []; // { lessonId, metadata, label } — collected for concurrent apply

  for (const course of (courses || [])) {
    const grade = Number(course.grade);
    const engyupModules = engyupByCourse.get(GRADE_TO_COURSE[grade]);
    if (!engyupModules) {
      console.log(`[skip] ${course.slug}: no engyup course for grade ${grade}`);
      continue;
    }

    const modules = await rest('GET', `/modules?select=id,title,order_index&course_id=eq.${course.id}&order=order_index`);
    if (!modules || !modules.length) { console.log(`[skip] ${course.slug}: no modules`); continue; }

    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      const engyupMod = engyupModules[i];
      if (!engyupMod) {
        console.log(`  [skip] ${course.slug} "${mod.title}": no engyup module #${i}`);
        continue;
      }

      const lessons = await rest('GET', `/lessons?select=id,title,metadata&module_id=eq.${mod.id}&order=order_index`);
      const engyupLessonIdByTitle = new Map();
      for (const el of (engyupMod.lessons || [])) engyupLessonIdByTitle.set(String(el.title).trim(), el.id);

      for (const lesson of (lessons || [])) {
        totalLessons++;
        const title = String(lesson.title || '').trim();
        let engyupLessonId = engyupLessonIdByTitle.get(title);
        let kind = engyupLessonId ? 'exact' : null;

        // Fallback: link a compound/offset title to its first constituent lesson number
        // (e.g. "6.12 A nurse's training" -> "6.12", "5.8-5.9" -> "5.8", "1.3 - 1.6" -> "1.3")
        if (!engyupLessonId) {
          const lead = title.match(/^(\d+\.\d+)/);
          if (lead) {
            const firstId = engyupLessonIdByTitle.get(lead[1]);
            if (firstId) { engyupLessonId = firstId; kind = 'fallback'; }
          }
        }

        if (!engyupLessonId) {
          totalSkipped++;
          if (DRY_RUN) console.log(`  [skip] ${course.slug}/${mod.title}/${title}`);
          continue;
        }

        const metadata = { ...(lesson.metadata || {}), engyup_lesson_id: engyupLessonId };
        ops.push({ lessonId: lesson.id, metadata, label: `${course.slug}/${mod.title}/${title}` });
        if (DRY_RUN) {
          console.log(`  [${kind}] ${course.slug}/${mod.title}/${title} -> ${engyupLessonId}`);
        }
        totalMapped++;
      }
    }
  }

  if (!DRY_RUN && ops.length) {
    console.log(`\nApplying ${ops.length} mapping updates (concurrency 25)...`);
    let cursor = 0;
    let failed = 0;
    async function worker() {
      while (cursor < ops.length) {
        const i = cursor++;
        try {
          await rest('PATCH', `/lessons?id=eq.${ops[i].lessonId}`, { metadata: ops[i].metadata });
        } catch (e) {
          failed++;
          console.error('  update failed', ops[i].label, e.message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(25, ops.length) }, worker));
    totalMapped = ops.length - failed;
    if (failed) console.log(`  write failures: ${failed}`);
  }

  console.log(`\n${DRY_RUN ? '[DRY RUN] ' : ''}lessons scanned: ${totalLessons}, mapped: ${totalMapped}, skipped (no match): ${totalSkipped}`);
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
