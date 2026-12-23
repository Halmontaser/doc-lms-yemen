import { test } from 'node:test';
import assert from 'node:assert';
import { runK12Verification } from '../scripts/verify-k12-courses';
import { resolveK12Course } from '../src/lib/k12CourseResolver';
import { loadCsvCache } from '../src/data/courses-cache';

test('verify-k12-courses passes with zero hard anomalies across all 141 K-12 courses', async () => {
  const summary = await runK12Verification({ fixCsv: false, writeReport: false });
  assert.strictEqual(summary.totalCourses, 141);
  assert.strictEqual(summary.hardAnomalyCount, 0, JSON.stringify(summary.hardAnomalies));

  const grades = new Set(summary.resolvedRows.map((r) => r.grade));
  for (let g = 1; g <= 12; g++) {
    assert.ok(grades.has(g), `Grade ${g} must exist in K-12 course catalog`);
  }
});

test('resolveK12Course maps tracks, sub-themes, and ministerial grades accurately', () => {
  const mathLit = resolveK12Course({ courseSlug: 'mathl12p1', title: 'الرياضيات' });
  assert.strictEqual(mathLit.grade, 12);
  assert.strictEqual(mathLit.track, 'literary');
  assert.strictEqual(mathLit.subjectDomain, 'stem_quantitative');
  assert.strictEqual(mathLit.isMinisterialExamGrade, true);

  const logic = resolveK12Course({ courseSlug: 'log12p1', title: 'الرياضيات' });
  assert.strictEqual(logic.grade, 12);
  assert.strictEqual(logic.subTheme, 'mathematical_logic');
  assert.ok(logic.canonicalArabicSubject.includes('المنطق'));

  const qrn = resolveK12Course({ courseSlug: 'qrn1p1', title: 'QRN1P1' });
  assert.strictEqual(qrn.grade, 1);
  assert.strictEqual(qrn.stageBand, 'early_primary');
  assert.strictEqual(qrn.subjectDomain, 'islamic_quran');

  const eng = resolveK12Course({ courseSlug: 'eng9p1', title: 'ENG9P1' });
  assert.strictEqual(eng.grade, 9);
  assert.strictEqual(eng.stageBand, 'preparatory');
  assert.strictEqual(eng.subjectDomain, 'english_esl');
  assert.strictEqual(eng.isMinisterialExamGrade, true);
  assert.ok(eng.canonicalArabicTitle.includes('الإنجليزية'));

  const nahw = resolveK12Course({ courseSlug: 'ar10p2', filename: 'nhw10p2_final.json' });
  assert.strictEqual(nahw.grade, 10);
  assert.strictEqual(nahw.stageBand, 'secondary');
  assert.strictEqual(nahw.subTheme, 'nahw_sarf');
});

test('loadCsvCache exposes clean normalized grades and non-placeholder titles for all 141 rows', async () => {
  const rows = await loadCsvCache();
  assert.strictEqual(rows.length, 141);
  const badGrade = rows.find((r) => typeof r.grade !== 'number' || r.grade < 1 || r.grade > 12);
  assert.strictEqual(badGrade, undefined, `Unexpected invalid grade: ${JSON.stringify(badGrade)}`);
  const unknownTitle = rows.find((r) => r.title === 'غير معروف');
  assert.strictEqual(unknownTitle, undefined, 'Placeholder title غير معروف must not remain in CSV cache');
});
