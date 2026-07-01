/**
 * Map classroom JSONs to lessons using course-hierarchy.json (offline-safe)
 * Convention: class_{subSlug}_u{unit}l{lesson}.json
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const HIERARCHY = path.join(PROJECT_ROOT, 'course-hierarchy.json');
const CLASSROOMS_DIR = path.join(PROJECT_ROOT, 'public', 'classrooms');

const hierarchy = JSON.parse(fs.readFileSync(HIERARCHY, 'utf-8'));

// Build lookup: subSlug → { subcourse, modulesByOrder }
const subMap = new Map<string, any>();
for (const course of hierarchy) {
  for (const sc of course.sub_courses || []) {
    const modsByOrder = new Map<number, any>();
    for (const mod of sc.modules || []) {
      // order_index in saved data might be off — use position in array
      const idx = sc.modules.indexOf(mod);
      modsByOrder.set(idx, mod);
    }
    subMap.set(sc.slug, { subcourse: sc, modulesByOrder: modsByOrder, courseTitle: course.title });
  }
}

function parseClassroomFile(filename: string): { subSlug: string; unitNum: number; lessonNum: number } | null {
  const stem = filename.replace(/\.json$/i, '');
  const m = stem.match(/^class_(\w+)_u(\d+)l(\d+)$/i);
  if (!m) return null;
  return {
    subSlug: m[1].toLowerCase(),
    unitNum: parseInt(m[2]) - 1,
    lessonNum: parseInt(m[3]) - 1,
  };
}

async function main() {
  if (!fs.existsSync(CLASSROOMS_DIR)) { console.log('No classrooms dir'); return; }

  const files = fs.readdirSync(CLASSROOMS_DIR, { withFileTypes: true }).filter(f => f.isFile() && f.name.endsWith('.json'));
  const updates: any[] = [];

  for (const f of files) {
    const parsed = parseClassroomFile(f.name);
    if (!parsed) continue;

    const { subSlug, unitNum, lessonNum } = parsed;
    const classroomUrl = `/classrooms/${f.name}`;

    const entry = subMap.get(subSlug);
    if (!entry) { console.log(`  ⚠️  Subcourse not in hierarchy: ${subSlug}`); continue; }

    const mod = entry.modulesByOrder.get(unitNum);
    if (!mod) { console.log(`  ⚠️  Unit ${unitNum + 1} not found in ${subSlug}`); continue; }

    const lessons = mod.lessons || [];
    // Sort by order_index
    const sorted = [...lessons].sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0));
    const les = sorted[lessonNum];
    if (!les) { console.log(`  ⚠️  Lesson ${lessonNum + 1} not found in ${subSlug}/u${unitNum + 1} (has ${sorted.length} lessons)`); continue; }

    updates.push({
      lessonId: les.id,
      lessonTitle: les.title,
      subSlug,
      unitNum: unitNum + 1,
      lessonNum: lessonNum + 1,
      moduleSlug: mod.slug,
      classroomUrl,
    });

    console.log(`  ✅ ${subSlug}/u${unitNum + 1}l${lessonNum + 1}: "${les.title}" → ${classroomUrl}`);
  }

  // Write SQL update file
  if (updates.length > 0) {
    const sqlLines = ['-- Map classroom JSONs to lesson metadata', 'BEGIN;'];
    for (const u of updates) {
      sqlLines.push(
        `UPDATE lessons SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"classroom_url": "${u.classroomUrl}"}'::jsonb WHERE id = '${u.lessonId}';`
      );
    }
    sqlLines.push('COMMIT;');
    const sqlPath = path.join(PROJECT_ROOT, 'map-classrooms.sql');
    fs.writeFileSync(sqlPath, sqlLines.join('\n'), 'utf-8');
    console.log(`\n💾 SQL written: ${sqlPath} (${updates.length} updates)`);

    // Also write TSV for reference
    const tsv = ['lesson_id\tsubcourse\tunit\tlesson\ttitle\tclassroom_url',
      ...updates.map(u => `${u.lessonId}\t${u.subSlug}\t${u.unitNum}\t${u.lessonNum}\t${u.lessonTitle}\t${u.classroomUrl}`)
    ].join('\n');
    fs.writeFileSync(path.join(PROJECT_ROOT, 'classroom-map.tsv'), tsv, 'utf-8');
    console.log(`💾 TSV written: classroom-map.tsv`);
  }
}

main();
