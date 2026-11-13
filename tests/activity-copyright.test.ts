/**
 * Tests for Activity Copyright & Intellectual Property Attribution
 * Enforces ownership classification:
 * - 'moe': Textbook PDF printed pages & ministerial curriculum
 * - 'lms': Interactive HTML, 3D Classrooms, Simulations, Quizzes, Teacher Plans
 * - 'external_directory': YouTube & external authors directory
 */

import { getActivityCopyright, ACTIVITY_COPYRIGHT_REGISTRY, COPYRIGHT_POLICIES } from '../src/lib/copyrightManager';

function runTests() {
  console.log('🧪 Starting Activity Copyright Attribution Tests...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} - ${detail || 'Condition not met'}`);
      failed++;
    }
  }

  // 1. MoE Attribution for Printed Pages
  const printedBadge = getActivityCopyright('printed');
  assert(
    printedBadge.owner === 'moe',
    'Printed pages activity must belong to Ministry of Education (moe)',
    `Expected 'moe', got '${printedBadge.owner}'`
  );
  assert(
    printedBadge.badgeLabel === 'كتاب وزاري رسمي',
    'Printed pages badge label must be official textbook indicator'
  );
  assert(
    printedBadge.legalNotice.includes('وزارة التربية والتعليم'),
    'Printed pages legal notice must explicitly cite MoE Yemen'
  );

  // 2. LMS Yemen & OpenMAIC Attribution for Interactive Components
  const htmlBadge = getActivityCopyright('html_file');
  assert(
    htmlBadge.owner === 'lms',
    'Interactive HTML courseware must belong to LMS Yemen / OpenMAIC (lms)'
  );

  const classroomBadge = getActivityCopyright('classrooms');
  assert(
    classroomBadge.owner === 'lms',
    'Virtual 3D Classrooms must belong to LMS Yemen / OpenMAIC (lms)'
  );

  const simBadge = getActivityCopyright('simulations');
  assert(
    simBadge.owner === 'lms',
    'STEM simulations must belong to LMS Yemen / OpenMAIC (lms)'
  );

  const quizBadge = getActivityCopyright('questions');
  assert(
    quizBadge.owner === 'lms',
    'Automated quizzes must belong to LMS Yemen (lms)'
  );

  const practiceBadge = getActivityCopyright('practices');
  assert(
    practiceBadge.owner === 'lms' && practiceBadge.badgeLabel === 'تدريبات وتمارين',
    'Practices activity must belong to LMS Yemen'
  );

  const challengeBadge = getActivityCopyright('challenges');
  assert(
    challengeBadge.owner === 'lms' && challengeBadge.badgeLabel === 'تحديات ومسابقات',
    'Challenges activity must belong to LMS Yemen'
  );

  const genVideoBadge = getActivityCopyright('generated_video');
  assert(
    genVideoBadge.owner === 'lms' && genVideoBadge.badgeLabel === 'فيديو شارح مولد',
    'Generated AI explainer videos must belong to LMS platform'
  );

  // 3. External Directory Attribution for Educational Videos (YouTube)
  const videoBadge = getActivityCopyright('videos');
  assert(
    videoBadge.owner === 'external_directory',
    'Educational videos must be attributed to external authors directory (external_directory)'
  );
  assert(
    videoBadge.isExternalDirectory === true,
    'Video badge must flag isExternalDirectory = true'
  );
  assert(
    videoBadge.legalNotice.includes('دليل ومفهرس تعليمي'),
    'Video legal notice must clearly state LMS acts as directory/indexer'
  );

  const ytBadge = getActivityCopyright('youtube_resources');
  assert(
    ytBadge.owner === 'external_directory',
    'YouTube resources must be attributed to external directory'
  );

  // 4. Default Fallback
  const unknownBadge = getActivityCopyright('custom_unregistered_activity');
  assert(
    unknownBadge.owner === 'lms',
    'Unregistered activity types should fallback to platform-generated (lms)'
  );

  // 5. Policies Registry Completeness
  assert(
    COPYRIGHT_POLICIES.moe.label.includes('وزارة التربية والتعليم'),
    'MoE policy label must mention MoE Yemen'
  );
  assert(
    COPYRIGHT_POLICIES.lms.label.includes('LMS Yemen'),
    'LMS policy label must mention LMS Yemen'
  );
  assert(
    COPYRIGHT_POLICIES.external_directory.label.includes('دليل تعليمي'),
    'External directory policy label must mention educational directory'
  );

  console.log(`\n========================================`);
  console.log(`Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
