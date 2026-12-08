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
  // 2. Clean Mobile Header: Omit Next/Previous Lesson Stepper Clutter
  // =========================================================================
  it('2. CourseViewerV2 omits Next/Previous lesson stepper buttons for clean mobile header', () => {
    const courseViewerV2Source = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'),
      'utf-8'
    );

    assert.strictEqual(
      courseViewerV2Source.includes('الدرس السابق'),
      false,
      'CourseViewerV2 must not render repetitive "الدرس السابق" stepper button'
    );
    assert.strictEqual(
      courseViewerV2Source.includes('الدرس التالي'),
      false,
      'CourseViewerV2 must not render repetitive "الدرس التالي" stepper button'
    );
  });

  // =========================================================================
  // 3. Single Clean Back Navigation, Single CourseOverview Title & Premium CourseCard
  // =========================================================================
  it('3. LessonActivityViewer declutters mobile utilities, CourseOverview shows title once, and CourseCard preserves glass theme', () => {
    const lessonActivitySource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/LessonActivityViewer.tsx'),
      'utf-8'
    );
    const courseViewerV2Source = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'),
      'utf-8'
    );
    const courseOverviewSource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseOverview.tsx'),
      'utf-8'
    );
    const courseCardSource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/CourseCard.tsx'),
      'utf-8'
    );

    assert.ok(
      lessonActivitySource.includes('hidden sm:flex flex-wrap items-center justify-between'),
      'LessonActivityViewer utilities strip must stay hidden on mobile (< sm) to avoid duplicate actions'
    );
    assert.strictEqual(
      courseViewerV2Source.includes('onBack={handleBackToOverview}'),
      false,
      'CourseViewerV2 must not trigger a duplicate second back bar inside LessonActivityViewer'
    );
    const headingMatches = courseOverviewSource.match(/<h[1-3][^>]*>[\s\S]*?\{courseData\.title\}[\s\S]*?<\/h[1-3]>/g) || [];
    assert.strictEqual(
      headingMatches.length,
      1,
      `CourseOverview must render courseData.title heading only once, found ${headingMatches.length}`
    );
    assert.ok(
      courseCardSource.includes('glass-surface'),
      'CourseCard must keep premium glass-surface visual theme'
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

  // =========================================================================
  // 6. CourseViewer2 Lazy Splitting, Feature Manager & Offline Event Parity
  // =========================================================================
  it('6. CourseViewerV2, LessonActivityViewer, CourseSidebar, and DeepTutorDock optimize bundles, blur, and offline sync', () => {
    const viewerSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/CourseViewerV2.tsx'), 'utf-8');
    const activitySrc = fs.readFileSync(path.resolve(rootDir, 'src/components/LessonActivityViewer.tsx'), 'utf-8');
    const sidebarSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/CourseSidebar.tsx'), 'utf-8');
    const tutorDockSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/DeepTutorDock.tsx'), 'utf-8');

    // CourseViewerV2 lazy-loads sidebar, activity viewer, and DeepTutorDock, and gates DeepTutor on useFeature
    assert.ok(/const\s+CourseSidebar\s*=\s*React\.lazy/.test(viewerSrc), 'CourseViewerV2 must lazy-load CourseSidebar');
    assert.ok(/const\s+LessonActivityViewer\s*=\s*React\.lazy/.test(viewerSrc), 'CourseViewerV2 must lazy-load LessonActivityViewer');
    assert.ok(/const\s+DeepTutorDock\s*=\s*React\.lazy/.test(viewerSrc), 'CourseViewerV2 must lazy-load DeepTutorDock');
    assert.ok(viewerSrc.includes("useFeatureAccess('deeptutor')"), 'CourseViewerV2 must check Feature Manager for deeptutor before mounting DeepTutorDock');
    assert.equal(viewerSrc.includes("from 'motion/react'"), false, 'CourseViewerV2 should not import motion/react');
    assert.ok(viewerSrc.includes('studentTrackingAgent.recordXApiActivity'), 'CourseViewerV2 must record xAPI navigation interactions');

    // LessonActivityViewer lazy-loads renderers instead of eager barrel import & listens to lms:offline-lesson-deleted
    assert.equal(activitySrc.includes('./ActivityRenderers'), false, 'LessonActivityViewer must lazy-load individual renderers instead of eager ./ActivityRenderers barrel');
    assert.ok(activitySrc.includes("React.lazy(() =>"), 'LessonActivityViewer must lazy-load heavy modal renderers');
    assert.ok(activitySrc.includes("'lms:offline-lesson-deleted'"), 'LessonActivityViewer must react to single-lesson offline deletions');
    assert.equal(activitySrc.includes("from 'motion/react'"), false, 'LessonActivityViewer must not bundle motion/react animations');

    // CourseSidebar drops motion/react, memoizes row component, and listens to lms:offline-lesson-deleted
    assert.equal(sidebarSrc.includes("from 'motion/react'"), false, 'CourseSidebar should not use motion/react spring drawer');
    assert.ok(sidebarSrc.includes('SidebarLessonRow = React.memo'), 'CourseSidebar must memoize SidebarLessonRow');
    assert.ok(sidebarSrc.includes("'lms:offline-lesson-deleted'"), 'CourseSidebar must react to single-lesson offline deletions');

    // DeepTutorDock removes animate-pulse & motion/react
    assert.equal(tutorDockSrc.includes("from 'motion/react'"), false, 'DeepTutorDock should avoid motion/react overhead');
    assert.equal(tutorDockSrc.includes('animate-pulse'), false, 'DeepTutorDock should not continuously pulse floating icons on mobile');
  });
});
