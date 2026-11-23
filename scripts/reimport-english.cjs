// Reimport English courses (grades 7-12) from the OCR-Deployment output into the LMS.
// Fixes: grade from filename (eng -> 7 ... eng -> 12), subject name, and
// normalizes unit/lesson codes to the u1l1 convention. Merges into metadata_subcourse.json.
// Usage: node scripts/reimport-english.cjs
const fs = require('fs');
const path = require('path');

const SRC_DIR = 'E:/Books/schoolpook/OCR-Deployment/input/1th/workflow/output';
const CODES = ['eng', 'eng', 'eng', 'eng', 'eng', 'eng'];
const LMS_METADATA = path.join(__dirname, '..', 'metadata_subcourse.json');

function gradeFromCode(code) {
  const m = /^en(\d+)p/.exec(code);
  return m ? parseInt(m[1], 10) : null;
}

// "7.6" -> 6 ; null/non-numeric -> Infinity (sorts to end)
function numericLessonCode(code) {
  if (code == null) return Infinity;
  const m = /(\d+)\s*$/.exec(String(code));
  return m ? parseInt(m[1], 10) : Infinity;
}

function numericUnitCode(code) {
  if (code == null) return Infinity;
  const n = parseInt(String(code), 10);
  return Number.isNaN(n) ? Infinity : n;
}

const metadata = JSON.parse(fs.readFileSync(LMS_METADATA, 'utf8'));
const summary = [];

for (const code of CODES) {
  const src = path.join(SRC_DIR, `${code}_final.json`);
  if (!fs.existsSync(src)) {
    console.log(`MISSING ${src}`);
    continue;
  }
  const d = JSON.parse(fs.readFileSync(src, 'utf8'));
  const grade = gradeFromCode(code);

  const units = (d.units || []).slice();
  units.sort((a, b) => numericUnitCode(a.unit_code) - numericUnitCode(b.unit_code));

  let lessonTotal = 0;
  const normalizedUnits = units.map((u) => {
    const unitNum = numericUnitCode(u.unit_code); // actual book unit number (1..8)
    const lessons = (u.lessons || []).slice();
    lessons.sort((a, b) => numericLessonCode(a.lesson_code) - numericLessonCode(b.lesson_code));
    lessonTotal += lessons.length;

    const seen = new Set();
    let nextFree = 1;
    const normLessons = lessons.map((l) => {
      const n = numericLessonCode(l.lesson_code);
      let lessonNum;
      if (Number.isFinite(n) && !seen.has(n)) {
        lessonNum = n;
        seen.add(n);
        nextFree = Math.max(nextFree, n + 1);
      } else {
        lessonNum = nextFree++;
      }
      return {
        ...l,
        lesson_code: `u${unitNum}l${lessonNum}`,
        html_path: l.html_path ?? l.lesson_html ?? null,
      };
    });

    return {
      ...u,
      unit_code: `u${unitNum}`,
      uterm: u.uterm ?? d.term ?? 1,
      lessons: normLessons,
    };
  });

  metadata[code] = {
    subject: 'اللغة الإنجليزية',
    subject_code: code,
    grade,
    term: d.term ?? 1,
    part: d.part ?? 1,
    subject_name: 'اللغة الإنجليزية',
    htmlfolder: d.htmlfolder ?? '',
    pages_images_folder: d.pages_images_folder ?? '',
    cover_image_url: d.cover_image_url ?? '',
    units: normalizedUnits,
  };

  summary.push({ code, grade, units: normalizedUnits.length, lessons: lessonTotal });
}

fs.writeFileSync(LMS_METADATA, JSON.stringify(metadata, null, 2), 'utf8');

console.log('Reimported English courses:');
for (const s of summary) {
  console.log(`  ${s.code}: grade=${s.grade}, units=${s.units}, lessons=${s.lessons}`);
}
console.log(`Total subjects in metadata_subcourse.json: ${Object.keys(metadata).length}`);
