import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCourseTitle } from '../src/components/CourseCard';

test('cleanCourseTitle removes redundant (منهج كامل شامل) and subject prefixes', () => {
  const t1 = cleanCourseTitle(
    'اللغة العربية (منهج كامل شامل): الأدب والنصوص والبلاغة + النحو والصرف',
    'اللغة العربية',
    'ar10p1'
  );
  assert.strictEqual(t1, 'الأدب والنصوص والبلاغة • النحو والصرف');

  const t2 = cleanCourseTitle(
    'الدراسات الإسلامية (منهج كامل شامل): الفقه + الحديث والتهذيب + الإيمان + السيرة النبوية',
    'الدراسات الإسلامية',
    'islm10p1'
  );
  assert.strictEqual(t2, 'الفقه • الحديث والتهذيب • الإيمان • السيرة النبوية');

  const t3 = cleanCourseTitle(
    'الدراسات الاجتماعية (منهج كامل شامل): مبادئ الجغرافيا الطبيعية + تاريخ الحضارات العربية القديمة + NE7P1',
    'الدراسات الاجتماعية',
    'soc7p1'
  );
  assert.strictEqual(t3, 'مبادئ الجغرافيا الطبيعية • تاريخ الحضارات العربية القديمة');
});

test('cleanCourseTitle normalizes raw database codes into proper names', () => {
  assert.strictEqual(cleanCourseTitle('ENG10P1', 'اللغة الإنجليزية', 'eng10p1'), 'اللغة الإنجليزية (English Language)');
  assert.strictEqual(cleanCourseTitle('SCI7P1', 'العلوم العامة', 'sci7p1'), 'العلوم والحياة');
  assert.strictEqual(cleanCourseTitle('MATH7P1', 'الرياضيات', 'math7p1'), 'الرياضيات');
  assert.strictEqual(cleanCourseTitle('QRN9P1', 'القرآن الكريم', 'qrn9p1'), 'القرآن الكريم وعلومه');
});

test('cleanCourseTitle preserves single-topic concise titles', () => {
  assert.strictEqual(cleanCourseTitle('الكيمياء', 'الكيمياء', 'chm10p1'), 'الكيمياء');
  assert.strictEqual(cleanCourseTitle('الفيزياء', 'الفيزياء', 'phy10p1'), 'الفيزياء');
  assert.strictEqual(cleanCourseTitle('علم الأحياء وعلم الأرض', 'الأحياء والجيولوجيا', 'bio10p1'), 'علم الأحياء وعلم الأرض');
});
