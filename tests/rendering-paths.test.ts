import assert from 'node:assert/strict';
import test from 'node:test';

import {
  generateHtmlUrl,
  getHtmlUrlCandidates,
  getLessonRelativePageNumber,
  getPageImageCandidates,
  generatePrintedPagesUrl,
} from '../src/lib/utils.ts';

const courseBase = 'https://courses.example.test';
const imageBase = 'https://images.example.test';

test('resolves HTML inside the metadata htmlfolder using subjectCode and the complete lesson code', () => {
  const lesson = { subject_code: 'adb10p1', htmlfolder: 'adab10p1', unit_code: 'u2', lesson_code: 'u2l3' };
  const expected = `${courseBase}/adab10p1/adb10p1u2l3.html`;

  assert.equal(generateHtmlUrl(lesson, courseBase), expected);
  assert.equal(getHtmlUrlCandidates(lesson, courseBase)[0], expected);
});

test('keeps an explicit file name inside its metadata htmlfolder instead of trusting a legacy path', () => {
  const candidates = getHtmlUrlCandidates({
    subject_code: 'adb10p1',
    htmlfolder: 'adab10p1',
    unit_code: 'u1',
    lesson_code: 'u1l2',
    lesson_html: '/dataof/subcourses/old-folder/custom-lesson.html',
  }, courseBase);

  assert.equal(candidates[0], `${courseBase}/adab10p1/custom-lesson.html`);
  assert.ok(candidates.includes(`${courseBase}/adab10p1/adb10p1u1l2.html`));
  assert.ok(candidates.every((url) => url.startsWith(`${courseBase}/adab10p1/`)));
});

test('uses lesson-relative page offsets before absolute legacy page numbers', () => {
  const lesson = { subject_code: 'adb10p1', unit_code: 'u2', lesson_code: 'l3', start_page: 17 };
  assert.equal(getLessonRelativePageNumber(lesson, 17), 1);
  assert.equal(getLessonRelativePageNumber(lesson, 19), 3);

  const candidates = getPageImageCandidates(lesson, 19, 900, imageBase);
  assert.equal(candidates[0], `${imageBase}/adb10p1/u2/l3/page-3-w900.webp`);
  assert.ok(candidates.includes(`${imageBase}/adb10p1/u2/l3/page-19-w900.webp`));
});

test('passes a relative-offset contract to the printed-page viewer', () => {
  const url = generatePrintedPagesUrl({
    subject_code: 'adb10p1',
    unit_code: 'u2',
    lesson_code: 'l3',
    start_page: 17,
    end_page: 19,
    page_offset: 2,
  }, 'https://viewer.example.test');

  assert.ok(url.includes('start=17'));
  assert.ok(url.includes('end=19'));
  assert.ok(url.includes('offset=relative'));
  assert.ok(url.includes('pageOffset=2'));
});
