import assert from 'node:assert/strict';
import test from 'node:test';

import {
  generateHtmlUrl,
  generateCloudflareHtmlViewerUrl,
  cleanUnitCode,
  cleanLessonCode,
  COURSE_FOLDERS
} from '../src/lib/utils';

const testBase = 'https://courses.example.com';

test('generates correct HTML URL for standard course with separate unit and lesson codes', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    htmlfolder: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l1'
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, `${testBase}/nahw10p1/nahw10p1_u1l1.html`);
});

test('correctly maps raw subject code nhw10p1 to nahw10p1 and maintains unit code', () => {
  const lesson = {
    subject_code: 'nhw10p1',
    unit_code: 'u2',
    lesson_code: 'l4'
  };
  const url = generateHtmlUrl(lesson, testBase);
  assert.strictEqual(url, `${testBase}/nahw10p1/nahw10p1_u2l4.html`);
});

test('correctly formats Math course URLs into nested units directory', () => {
  const mathLesson = {
    subject_code: 'math10p1',
    htmlfolder: 'math10p1',
    unit_code: 'u2',
    lesson_code: 'l3'
  };
  const url = generateHtmlUrl(mathLesson, testBase);
  assert.strictEqual(url, `${testBase}/math10p1/units/unit2/lesson3.html`);
});

test('correctly maps mth10p1 subject to math10p1 folder with units/unitX/lessonY.html', () => {
  const mathLesson = {
    course_slug: 'mth10p1',
    unit_code: '1',
    lesson_code: '2'
  };
  const url = generateHtmlUrl(mathLesson, testBase);
  assert.strictEqual(url, `${testBase}/math10p1/units/unit1/lesson2.html`);
});

test('handles explicit DB relative path and removes leading courses/ prefix', () => {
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

test('generates correct Cloudflare HTML viewer URL for standard course', () => {
  const lesson = {
    subject_code: 'nahw10p1',
    unit_code: 'u1',
    lesson_code: 'l2'
  };
  const url = generateCloudflareHtmlViewerUrl(lesson, 'https://courseviewer.lms-yemen.com');
  assert.ok(url.startsWith('https://courseviewer.lms-yemen.com/html?'));
  assert.ok(url.includes('subject=nahw10p1'));
  assert.ok(url.includes('unit=u1'));
  assert.ok(url.includes('lesson=l2'));
  assert.ok(url.includes('folder=nahw10p1'));
  assert.ok(url.includes('file=nahw10p1%2Fnahw10p1_u1l2.html'));
});

test('generates correct Cloudflare HTML viewer URL for Math course with units folder in file parameter', () => {
  const lesson = {
    subject_code: 'math10p1',
    unit_code: 'u3',
    lesson_code: 'l5'
  };
  const url = generateCloudflareHtmlViewerUrl(lesson, 'https://courseviewer.lms-yemen.com');
  assert.ok(url.includes('folder=math10p1'));
  assert.ok(url.includes('file=math10p1%2Funits%2Funit3%2Flesson5.html'));
});
