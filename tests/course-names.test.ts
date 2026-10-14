import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCourseTitleAndSubject, getSubjectMeta, subjectCategories } from '../src/lib/subjectIcons.js';

test('Mathematics differentiation: scientific only for grades 11 and 12, literary for mathl11/mathl12', () => {
  // Scientific section for grade 11 and 12
  const math11p1 = normalizeCourseTitleAndSubject('الرياضيات', 'math11p1');
  assert.equal(math11p1.title, 'الرياضيات (القسم العلمي)');
  assert.equal(math11p1.subject, 'الرياضيات (علمي)');

  const math11p2 = normalizeCourseTitleAndSubject('الرياضيات', 'math11p2');
  assert.equal(math11p2.title, 'الرياضيات (القسم العلمي)');
  assert.equal(math11p2.subject, 'الرياضيات (علمي)');

  const math12p1 = normalizeCourseTitleAndSubject('الرياضيات', 'math12p1');
  assert.equal(math12p1.title, 'الرياضيات (القسم العلمي)');
  assert.equal(math12p1.subject, 'الرياضيات (علمي)');

  // Literary (Art) section for grade 11 and 12
  const mathl11p1 = normalizeCourseTitleAndSubject('الرياضيات', 'mathl11p1');
  assert.equal(mathl11p1.title, 'الرياضيات (القسم الأدبي)');
  assert.equal(mathl11p1.subject, 'الرياضيات (أدبي)');

  const mathl12p1 = normalizeCourseTitleAndSubject('الرياضيات', 'mathl12p1');
  assert.equal(mathl12p1.title, 'الرياضيات (القسم الأدبي)');
  assert.equal(mathl12p1.subject, 'الرياضيات (أدبي)');

  // Grades 1 to 10 are general mathematics without scientific or literary section
  const math10p1 = normalizeCourseTitleAndSubject('الرياضيات', 'math10p1');
  assert.equal(math10p1.title, 'الرياضيات');
  assert.equal(math10p1.subject, 'الرياضيات');

  const math7p1 = normalizeCourseTitleAndSubject('MATH7P1', 'math7p1');
  assert.equal(math7p1.title, 'الرياضيات');
  assert.equal(math7p1.subject, 'الرياضيات');

  const math4p1 = normalizeCourseTitleAndSubject('MATH4P1', 'math4p1');
  assert.equal(math4p1.title, 'الرياضيات');
  assert.equal(math4p1.subject, 'الرياضيات');

  const math1p1 = normalizeCourseTitleAndSubject('الرياضيات', 'math1p1');
  assert.equal(math1p1.title, 'الرياضيات');
  assert.equal(math1p1.subject, 'الرياضيات');
});

test('Quran courses have correct Arabic names', () => {
  const qrn4p1 = normalizeCourseTitleAndSubject('QRN4P1', 'qrn4p1');
  assert.equal(qrn4p1.title, 'القرآن الكريم');
  assert.equal(qrn4p1.subject, 'القرآن الكريم');

  const qrn1p1 = normalizeCourseTitleAndSubject('QRN1P1', 'qrn1p1');
  assert.equal(qrn1p1.title, 'القرآن الكريم');

  const qrn3p1 = normalizeCourseTitleAndSubject('QRN3P1', 'qrn3p1');
  assert.equal(qrn3p1.title, 'القرآن الكريم');

  const qrn10p1 = normalizeCourseTitleAndSubject('', 'qrn10p1');
  assert.equal(qrn10p1.title, 'القرآن الكريم وعلومه');
});

test('English, Science, and Islamic studies placeholders are normalized', () => {
  const eng10 = normalizeCourseTitleAndSubject('ENG10P1', 'eng10p1');
  assert.equal(eng10.title, 'اللغة الإنجليزية');

  const islm4 = normalizeCourseTitleAndSubject('ISLM4P1', 'islm4p1');
  assert.equal(islm4.title, 'التربية الإسلامية');

  const sci6 = normalizeCourseTitleAndSubject('SCI6P1', 'sci6p1');
  assert.equal(sci6.title, 'العلوم');

  const hst11 = normalizeCourseTitleAndSubject('HST11P2', 'hst11p2');
  assert.equal(hst11.title, 'تاريخ');
});

test('Subject metadata and badge differentiation for math scientific and literary', () => {
  const metaScientific = getSubjectMeta('الرياضيات (علمي)', 'الرياضيات (القسم العلمي)');
  assert.equal(metaScientific.id, 'math');
  assert.equal(metaScientific.name, 'الرياضيات (علمي)');

  const metaLiterary = getSubjectMeta('الرياضيات (أدبي)', 'الرياضيات (القسم الأدبي)');
  assert.equal(metaLiterary.id, 'math');
  assert.equal(metaLiterary.name, 'الرياضيات (أدبي)');

  const metaGeneral = getSubjectMeta('الرياضيات', 'الرياضيات');
  assert.equal(metaGeneral.id, 'math');
  assert.equal(metaGeneral.name, 'الرياضيات');

  const metaEnglish = getSubjectMeta('اللغة الإنجليزية', 'اللغة الإنجليزية');
  assert.equal(metaEnglish.id, 'english');

  const hasEnglishCategory = subjectCategories.some(c => c.id === 'english');
  assert.ok(hasEnglishCategory, 'English should be in subjectCategories');
});
