import assert from 'node:assert/strict';
import test from 'node:test';

import {
  generateHtmlUrl,
  generateCloudflareHtmlViewerUrl,
  generateCloudflarePrintedPagesUrl,
  cleanUnitCode,
  cleanLessonCode,
  COURSE_FOLDERS,
  isHtmlDisabled,
  isHtmlEnabled
} from '../src/lib/utils';

const testBase = 'https://courses.example.com';

test('generates correct HTML URL for standard course with separate unit and lesson codes when enabled', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    htmlfolder: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1',
    html_file_enabled: true
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, `${testBase}/nahw10p1/nahw10p1_u1l1.html`);
});

test('correctly maps raw subject code nhw10p1 to nahw10p1 and maintains unit code when enabled', () => {
  const lesson = {
    subject_code: 'nhw10p1',
    unit_code: 'u2',
    lesson_code: 'l4',
    html_file_enabled: true
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, `${testBase}/nahw10p1/nahw10p1_u2l4.html`);
});

test('correctly formats Math course URLs into nested units directory when enabled', () => {
  const mathLesson = {
    subject_code: 'math10p1',
    htmlfolder: 'math10p1',
    unit_code: 'u2',
    lesson_code: 'l3',
    html_file_enabled: true
  };
  const url = generateHtmlUrl(mathLesson, testBase);
  assert.strictEqual(url, `${testBase}/math10p1/units/unit2/lesson3.html`);
});

test('correctly maps mth10p1 subject to math10p1 folder with units/unitX/lessonY.html when enabled', () => {
  const mathLesson = {
    course_slug: 'mth10p1',
    unit_code: '1',
    lesson_code: '2',
    html_file_enabled: true
  };
  const url = generateHtmlUrl(mathLesson, testBase);
  assert.strictEqual(url, `${testBase}/math10p1/units/unit1/lesson2.html`);
});

test('handles explicit DB relative path and removes leading courses/ prefix without needing html_file_enabled', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1',
    lesson_html: 'courses/nahw10p1/nahw10p1_u1l1.html'
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, `${testBase}/nahw10p1/nahw10p1_u1l1.html`);
});

test('preserves absolute http/https URLs in lesson_html', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    lesson_html: 'https://cdn.example.com/custom/lesson1.html'
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, 'https://cdn.example.com/custom/lesson1.html');
});

test('returns empty string when lesson has neither lesson_html nor html_file_enabled', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1'
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, '');
});

test('returns empty string when html_file_enabled is explicitly false, hiding the activity', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1',
    html_file_enabled: false
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, '');
});

test('generates correct Cloudflare HTML viewer URL for standard course when enabled', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l2',
    html_file_enabled: true
  };
  const url = generateCloudflareHtmlViewerUrl(lesson, 'https://courseviewer.lms-yemen.com');
  assert.ok(url.startsWith('https://courseviewer.lms-yemen.com/html?'));
  assert.ok(url.includes('subject=nahw10p1'));
  assert.ok(url.includes('unit=u1'));
  assert.ok(url.includes('lesson=l2'));
  assert.ok(url.includes('folder=nahw10p1'));
  assert.ok(url.includes('file=nahw10p1%2Fnahw10p1_u1l2.html'));
});

test('generates correct Cloudflare HTML viewer URL for Math course with units folder in file parameter when enabled', () => {
  const lesson = {
    subject_code: 'math10p1',
    unit_code: 'u3',
    lesson_code: 'l5',
    html_file_enabled: true
  };
  const url = generateCloudflareHtmlViewerUrl(lesson, 'https://courseviewer.lms-yemen.com');
  assert.ok(url.includes('folder=math10p1'));
  assert.ok(url.includes('file=math10p1%2Funits%2Funit3%2Flesson5.html'));
});

test('returns empty string from generateCloudflareHtmlViewerUrl when HTML is disabled or unverified', () => {
  const disabledLesson = {
    subject_code: 'math10p1',
    unit_code: 'u3',
    lesson_code: 'l5',
    html_file_enabled: false
  };
  assert.strictEqual(generateCloudflareHtmlViewerUrl(disabledLesson, 'https://courseviewer.lms-yemen.com'), '');

  const unverifiedLesson = {
    subject_code: 'math10p1',
    unit_code: 'u3',
    lesson_code: 'l5'
  };
  assert.strictEqual(generateCloudflareHtmlViewerUrl(unverifiedLesson, 'https://courseviewer.lms-yemen.com'), '');
});

test('isHtmlDisabled and isHtmlEnabled handle boolean, string, and number variations accurately', () => {
  // Disabled checks
  assert.strictEqual(isHtmlDisabled(false), true);
  assert.strictEqual(isHtmlDisabled('false'), true);
  assert.strictEqual(isHtmlDisabled(0), true);
  assert.strictEqual(isHtmlDisabled('0'), true);
  assert.strictEqual(isHtmlDisabled(true), false);
  assert.strictEqual(isHtmlDisabled('true'), false);
  assert.strictEqual(isHtmlDisabled(undefined), false);

  // Enabled checks
  assert.strictEqual(isHtmlEnabled(true), true);
  assert.strictEqual(isHtmlEnabled('true'), true);
  assert.strictEqual(isHtmlEnabled(1), true);
  assert.strictEqual(isHtmlEnabled('1'), true);
  assert.strictEqual(isHtmlEnabled(false), false);
  assert.strictEqual(isHtmlEnabled('false'), false);
  assert.strictEqual(isHtmlEnabled(undefined), false);
});

test('generateHtmlUrl correctly respects string and numeric false flags', () => {
  const baseLesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1',
    lesson_html: 'nahw10p1/nahw10p1_u1l1.html'
  };

  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: 'false' }, testBase), '');
  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: 0 }, testBase), '');
  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: '0' }, testBase), '');
});

test('generateHtmlUrl correctly respects string and numeric true flags', () => {
  const baseLesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1'
  };

  const expectedUrl = `${testBase}/nahw10p1/nahw10p1_u1l1.html`;
  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: 'true' }, testBase), expectedUrl);
  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: 1 }, testBase), expectedUrl);
  assert.strictEqual(generateHtmlUrl({ ...baseLesson, html_file_enabled: '1' }, testBase), expectedUrl);
});

test('generateCloudflarePrintedPagesUrl handles mid-book lessons, inverted bounds, and canonical u/l prefixes', () => {
  const pagesUrl = generateCloudflarePrintedPagesUrl(
    {
      subject_code: 'phy10p1',
      unit_code: 'c2',
      lesson_code: 'u2l3',
      start_page: 24,
      end_page: 31
    },
    'https://courseviewer.lms-yemen.com'
  );
  assert.ok(pagesUrl.startsWith('https://courseviewer.lms-yemen.com/printed-pages?'));
  assert.ok(pagesUrl.includes('subject=phy10p1'));
  assert.ok(pagesUrl.includes('unit=u2'));
  assert.ok(pagesUrl.includes('lesson=l3'));
  assert.ok(pagesUrl.includes('start=24&end=31&total=8'));

  // Guard against inverted end < start (e.g., manual start=24 while stale end=10, total=10)
  const clampedUrl = generateCloudflarePrintedPagesUrl(
    {
      subject_code: 'en10p1',
      unit_code: 'unit3',
      lesson_code: 'lesson2',
      start_page: 24,
      end_page: 10,
      total_pages: 10
    },
    'https://courseviewer.lms-yemen.com'
  );
  const parsed = new URL(clampedUrl);
  assert.strictEqual(parsed.searchParams.get('subject'), 'eng10p1');
  assert.strictEqual(parsed.searchParams.get('unit'), 'u3');
  assert.strictEqual(parsed.searchParams.get('lesson'), 'l2');
  const start = Number(parsed.searchParams.get('start'));
  const end = Number(parsed.searchParams.get('end'));
  const total = Number(parsed.searchParams.get('total'));
  assert.strictEqual(start, 24);
  assert.ok(end >= start, `expected end (${end}) >= start (${start})`);
  assert.strictEqual(total, end - start + 1);
});


