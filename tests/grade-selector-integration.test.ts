import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCountryGradeSystem, sortGrades } from '../src/utils/gradeTaxonomy';

describe('GradeSelector & GradeGrid Integration Suite', () => {
  test('GradeSelector: incorporates React Portal (createPortal) into document.body to prevent modal clipping', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeSelector.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("import { createPortal } from 'react-dom';"),
      'Expected GradeSelector to import createPortal from react-dom'
    );
    assert.ok(
      content.includes('createPortal(') && content.includes('document.body'),
      'Expected GradeSelector to render portal directly into document.body'
    );
    assert.ok(
      content.includes('triggerRef') && content.includes('popoverRef'),
      'Expected GradeSelector to maintain explicit refs for trigger and popover boundary calculation'
    );
    assert.ok(
      content.includes('updatePopoverPosition'),
      'Expected GradeSelector to feature dynamic boundary-aware viewport position calculations'
    );
  });

  test('GradeSelector: implements true centered modal dialog for mode="modal"', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeSelector.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("mode === 'modal'"),
      'Expected GradeSelector to handle mode="modal"'
    );
    assert.ok(
      content.includes('fixed inset-0 z-[9999] flex items-center justify-center'),
      'Expected mode="modal" to render a centered overlay with high z-index'
    );
  });

  test('GradeSelector: declutters unnecessary text and boilerplate footnotes', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeSelector.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    // Ensure footnote boilerplate has been removed
    assert.ok(
      !content.includes('* التعليم الأساسي 1-9، والمرحلة الثانوية 10-12'),
      'Expected GradeSelector to strip out verbose footnote boilerplate'
    );
    // Ensure redundant subtitle has been removed
    assert.ok(
      !content.includes('المنهاج اليمني المعتمد (الأساسي والثانوي)'),
      'Expected GradeSelector to strip out verbose subtitle'
    );
    // Ensure clean country header has been streamlined
    assert.ok(
      !content.includes('{system.countryName} {system.countryFlag}'),
      'Expected GradeSelector to remove redundant country flag in label'
    );
  });

  test('GradeGrid: implements interactive stage tabs for Secondary and Basic stages', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeGrid.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes('role="tablist"') && content.includes('role="tab"'),
      'Expected GradeGrid to render accessible tablist and tabs'
    );
    assert.ok(
      content.includes('shouldRenderTabs') && content.includes('handleTabClick'),
      'Expected GradeGrid to provide tab switching logic'
    );
    assert.ok(
      content.includes('currentTab') && content.includes('setInternalActiveTab'),
      'Expected GradeGrid to manage active stage tab state'
    );
  });

  test('GradeGrid: sorts grades from higher to smaller (descending order)', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeGrid.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("sortOrder === 'desc' ? b.grade - a.grade : a.grade - b.grade"),
      'Expected GradeGrid to support higher-to-smaller descending sorting'
    );

    const system = getCountryGradeSystem('YE');
    const secondaryStage = system.stages.find(s => s.id === 'secondary');
    assert.ok(secondaryStage, 'Expected Yemen system to have secondary stage');

    const sortedSecondaryDesc = sortGrades(secondaryStage.grades, 'desc');
    assert.deepEqual(
      sortedSecondaryDesc.map(g => g.grade),
      [12, 11, 10],
      'Expected Secondary grades to sort 12 -> 11 -> 10'
    );

    const basicStage = system.stages.find(s => s.id === 'basic');
    assert.ok(basicStage, 'Expected Yemen system to have basic stage');

    const sortedBasicDesc = sortGrades(basicStage.grades, 'desc');
    assert.deepEqual(
      sortedBasicDesc.map(g => g.grade),
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      'Expected Basic grades to sort 9 -> 8 -> ... -> 1'
    );
  });

  test('GradeGrid: dynamically detects light and dark mode with theme="auto"', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/common/GradeGrid.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("document.documentElement.classList.contains('dark')"),
      'Expected GradeGrid to dynamically check document element for dark class'
    );
  });

  test('StudentOnboarding: includes mandatory GradeSelector with Yemen curriculum taxonomy', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/StudentOnboarding.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("import { GradeSelector } from './GradeSelector';"),
      'Expected StudentOnboarding to import GradeSelector'
    );
    assert.ok(
      content.includes('<GradeSelector') &&
      content.includes('country="YE"') &&
      content.includes('value={selectedGrade}'),
      'Expected StudentOnboarding to render GradeSelector configured for Yemen'
    );
    assert.ok(
      content.includes('grade: String(selectedGrade || profile.grade || \'10\')'),
      'Expected StudentOnboarding to persist chosen grade into profile'
    );
    assert.ok(
      content.includes('!selectedGrade'),
      'Expected StudentOnboarding to require grade before form submission'
    );
  });

  test('CourseListV2: uses standardized GradeSelector in place of raw numeric buttons', () => {
    const filePath = path.resolve(process.cwd(), 'src/pages/CourseListV2.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("import { GradeSelector } from '../components/GradeSelector';"),
      'Expected CourseListV2 to import GradeSelector'
    );
    assert.ok(
      content.includes('<GradeSelector') &&
      content.includes('counts={Object.fromEntries(availableGradesMap)}'),
      'Expected CourseListV2 to render GradeSelector with live course counts'
    );
    assert.ok(
      !content.includes('setGradeDropdownOpen'),
      'Expected old manual dropdown state to be cleaned up in CourseListV2'
    );
  });

  test('CourseContextSelector (DeepTutor): renders Step 1 with GradeGrid', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/CourseContextSelector.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    assert.ok(
      content.includes("import { GradeGrid } from './common/GradeGrid';"),
      'Expected CourseContextSelector to import GradeGrid'
    );
    assert.ok(
      content.includes("<GradeGrid") &&
      content.includes("availableGrades={availableGrades}"),
      'Expected Step 1 to render GradeGrid with available grades'
    );
  });

  test('FilterBar: removed redundant "الصف والمرحلة" since GradeSelector is active on main bar', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/FilterBar.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    // Confirms 'الصف والمرحلة' has been deleted
    assert.ok(
      !content.includes('الصف والمرحلة'),
      'Expected FilterBar to have deleted the redundant "الصف والمرحلة" section'
    );
    // Confirms GradeGrid is no longer embedded in FilterBar
    assert.ok(
      !content.includes('<GradeGrid'),
      'Expected FilterBar to remove embedded GradeGrid in favor of main topbar GradeSelector'
    );
    // Confirms FilterBar still filters by Term and Subject
    assert.ok(
      content.includes('الفصل الدراسي') && content.includes('المادة الدراسية'),
      'Expected FilterBar to continue managing Term and Subject filters'
    );
  });
});
