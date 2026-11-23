// Sync English lessons: rewrite slugs to u1l1 + patch metadata.activity_data,
// reorder modules. Matches course by grade, module by title ("Unit N"),
// lesson by title. Dry-run with DRY_RUN=1.
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const DRY_RUN = process.env.DRY_RUN === '1';

const metadata = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'metadata_subcourse.json'), 'utf8'));
const EN_KEYS = ['eng', 'eng', 'eng', 'eng', 'eng', 'eng'];

async function rest(method, p, body) {
  const res = await fetch(SUPABASE_URL + '/rest/v1' + p, {
    method,
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${p} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

function buildActivityData(code, unit, lesson) {
  return {
    lesson_name: lesson.lesson_name,
    subject_name: 'English',
    unit_name: unit.unit_name,
    subject_code: code,
    unit_code: unit.unit_code,
    lesson_code: lesson.lesson_code,
    start_page: lesson.start_page ?? unit.start_page ?? null,
    end_page: lesson.end_page ?? unit.end_page ?? null,
    lesson_html: lesson.html_path ?? lesson.lesson_html ?? null,
    html_file_enabled: !!(lesson.html_path || lesson.lesson_html),
    html_view_enabled: !!(lesson.html_path || lesson.lesson_html),
    classroomsid: lesson.classroomsid || null,
    classrooms: lesson.classrooms || [],
    content_pages: lesson.content_pages || [],
    youtube_resources: lesson.youtube_resources || [],
    flashcards: lesson.flashcards || [],
    edu_games: lesson.edu_games || [],
    simulation: lesson.simulation || null,
    practices: lesson.practices || [],
    questions: lesson.questions || [],
    challenges: lesson.challenges || [],
    test: lesson.test || null,
    generated_video: lesson.generated_video || null,
    slides: lesson.slides || [],
  };
}

async function runWithConcurrency(tasks, limit = 20) {
  const results = [];
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const i = cursor++;
      try { results[i] = await tasks[i](); } catch (e) { results[i] = e; }
    }
  }
  const pool = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(pool);
  return results;
}

async function main() {
  const courses = await rest('GET', '/courses?select=id,slug,title,grade&slug=like.eng*&limit=50');
  const byGrade = new Map(courses.map((c) => [Number(c.grade), c]));
  console.log('English courses by grade:', [...byGrade.keys()].join(','), '\n');

  const ops = []; // { method, path, body, label }

  for (const code of EN_KEYS) {
    const m = metadata[code];
    const course = byGrade.get(Number(m.grade));
    if (!course) {
      console.log(`  [${code}] no course with grade ${m.grade} — SKIP`);
      continue;
    }

    const modules = await rest('GET', `/modules?select=id,slug,title&course_id=eq.${course.id}`);
    const modByTitle = new Map(modules.map((x) => [x.title, x]));

    let unitMatched = 0, lessonMatched = 0, lessonTotal = 0;

    for (let i = 0; i < m.units.length; i++) {
      const unit = m.units[i];
      const module = modByTitle.get(unit.unit_name);
      if (!module) {
        console.log(`  [${code}] module "${unit.unit_name}" not found — SKIP unit`);
        continue;
      }
      unitMatched++;

      const newModSlug = `${course.slug}_${unit.unit_code}`;
      if (module.slug !== newModSlug || module.order_index !== i) {
        ops.push({ method: 'PATCH', path: `/modules?id=eq.${module.id}`, body: { order_index: i, slug: newModSlug } });
      }

      const lessons = await rest('GET', `/lessons?select=id,slug,title&module_id=eq.${module.id}`);
      const lessonByTitle = new Map(lessons.map((x) => [x.title, x]));

      for (let li = 0; li < unit.lessons.length; li++) {
        const lesson = unit.lessons[li];
        lessonTotal++;
        const dbLesson = lessonByTitle.get(lesson.lesson_name);
        if (!dbLesson) continue;
        lessonMatched++;

        const newSlug = `${course.slug}_${unit.unit_code}_${lesson.lesson_code}`;
        ops.push({
          method: 'PATCH',
          path: `/lessons?id=eq.${dbLesson.id}`,
          body: {
            slug: newSlug,
            order_index: li,
            metadata: {
              activity_data: buildActivityData(code, unit, lesson),
              lesson_code: lesson.lesson_code,
              unit_code: unit.unit_code,
              subject_code: code,
            },
          },
        });
      }
    }

    console.log(`  ${code} (${course.slug}): units ${unitMatched}/${m.units.length}, lessons ${lessonMatched}/${lessonTotal}`);
  }

  console.log(`\nTotal write ops: ${ops.length}`);
  if (DRY_RUN) {
    console.log('[DRY RUN — no changes written]');
    return;
  }

  const results = await runWithConcurrency(
    ops.map((op) => () => rest(op.method, op.path, op.body)),
    25
  );
  const errors = results.filter((r) => r instanceof Error);
  console.log(`\nDone. ${results.length} ops, ${errors.length} errors.`);
  if (errors.length) console.log('First error:', errors[0].message);
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
