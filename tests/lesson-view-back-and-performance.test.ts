import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

describe('TDD: Lesson View Back Button & Performance Optimization', () => {

  // =========================================================================
  // 1. CourseViewerV2 Back to Lesson List Navigation
  // =========================================================================
  it('1. CourseViewerV2 renders explicit "قائمة الدروس" back button visible on mobile and desktop', () => {
    const courseViewerV2Source = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'),
      'utf-8'
    );

    // Must have a clear back button with ArrowRight/ChevronRight and text "قائمة الدروس"
    assert.ok(
      courseViewerV2Source.includes('قائمة الدروس'),
      'CourseViewerV2 must contain explicit text "قائمة الدروس" for the back button'
    );

    // The button must call handleBackToOverview
    assert.ok(
      courseViewerV2Source.includes('onClick={handleBackToOverview}'),
      'Back button must trigger handleBackToOverview'
    );

    // Must not hide the text on mobile (e.g. no "hidden sm:inline" hiding the essential label)
    const backBtnMatch = courseViewerV2Source.match(/<button[\s\S]*?onClick=\{handleBackToOverview\}[\s\S]*?<\/button>/);
    assert.ok(backBtnMatch, 'Back button element must exist in CourseViewerV2');
    assert.ok(
      backBtnMatch[0].includes('قائمة الدروس'),
      'Back button markup must directly include "قائمة الدروس"'
    );
    assert.strictEqual(
      backBtnMatch[0].includes('hidden sm:inline'),
      false,
      'Back button text must not be hidden on mobile'
    );
  });

  // =========================================================================
  // 2. Previous and Next Lesson Stepper Controls
  // =========================================================================
  it('2. CourseViewerV2 renders lesson stepper buttons ("الدرس السابق" and "الدرس التالي")', () => {
    const courseViewerV2Source = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'),
      'utf-8'
    );

    assert.ok(
      courseViewerV2Source.includes('الدرس السابق'),
      'CourseViewerV2 must provide a "الدرس السابق" button for quick sequential navigation'
    );
    assert.ok(
      courseViewerV2Source.includes('الدرس التالي'),
      'CourseViewerV2 must provide a "الدرس التالي" button for quick sequential navigation'
    );
  });

  // =========================================================================
  // 3. LessonActivityViewer onBack Prop & Toolbar Return Action
  // =========================================================================
  it('3. LessonActivityViewer accepts onBack prop and renders "قائمة الدروس" in utilities bar', () => {
    const lessonActivitySource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/LessonActivityViewer.tsx'),
      'utf-8'
    );

    // Props interface must include onBack
    assert.ok(
      lessonActivitySource.includes('onBack?: () => void'),
      'LessonActivityViewer must define onBack?: () => void in its props interface'
    );

    // Must render the button when onBack is passed
    assert.ok(
      lessonActivitySource.includes('onClick={onBack}') && lessonActivitySource.includes('قائمة الدروس'),
      'LessonActivityViewer must render a button with onClick={onBack} and label "قائمة الدروس"'
    );

    // CourseViewerV2 must pass onBack to LessonActivityViewer
    const courseViewerV2Source = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'),
      'utf-8'
    );
    assert.ok(
      courseViewerV2Source.includes('onBack={handleBackToOverview}'),
      'CourseViewerV2 must pass onBack={handleBackToOverview} to LessonActivityViewer'
    );
  });

  // =========================================================================
  // 4. Performance: Eliminate Infinite Heavy Rotating GPU Blurs
  // =========================================================================
  it('4. LessonActivityViewer eliminates continuous infinite rotate blur animations', () => {
    const lessonActivitySource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/LessonActivityViewer.tsx'),
      'utf-8'
    );

    // Must NOT contain infinite rotate 360 with blur-[160px]
    const hasInfiniteRotateBlur = lessonActivitySource.includes('blur-[160px]') && 
      (lessonActivitySource.includes('repeat: Infinity') || lessonActivitySource.includes('rotate: 360'));

    assert.strictEqual(
      hasInfiniteRotateBlur,
      false,
      'LessonActivityViewer must eliminate continuous rotate: 360 with blur-[160px] to preserve mobile GPU/battery'
    );
  });

  // =========================================================================
  // 5. Performance: In-Memory Lesson Cache Serves Cached Lessons Instantly
  // =========================================================================
  it('5. courseApi fetchLessonData resolves immediately from in-memory cache without roundtrips', async () => {
    const { fetchLessonData, lessonCache } = await import('../src/services/courseApi');

    const testId = 'test-lesson-instant-cache-123';
    const mockData: any = {
      id: testId,
      lesson_code: 'l1',
      lesson_name: 'درس تجريبي سريع',
      subject_code: 'bio10p1',
      unit_code: 'u1',
    };

    // Pre-populate memory cache
    lessonCache.set(`na:${testId}`, mockData);

    const startTime = performance.now();
    const result = await fetchLessonData(testId, { subject_code: 'bio10p1', unit_code: 'u1' });
    const elapsed = performance.now() - startTime;

    assert.strictEqual(result.id, testId);
    assert.strictEqual(result.lesson_name, 'درس تجريبي سريع');
    assert.ok(elapsed < 20, `Cached lesson resolution should be instantaneous, took ${elapsed}ms`);
  });
});
