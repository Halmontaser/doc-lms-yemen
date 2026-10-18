import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCountryGradeSystem,
  getAllGrades,
  getGradeItem,
  formatGradeLabel,
  getStageForGrade,
  getSecondaryTracks
} from '../src/utils/gradeTaxonomy';

describe('Grade Taxonomy - Yemen Curriculum Specification', () => {
  test('defaults to Yemen (YE) curriculum with Basic (1-9) and Secondary (10-12)', () => {
    const system = getCountryGradeSystem('YE');
    assert.equal(system.code, 'YE');
    assert.equal(system.stages.length, 2);

    const [basicStage, secondaryStage] = system.stages;
    assert.equal(basicStage.id, 'basic');
    assert.equal(basicStage.name, 'التعليم الأساسي');
    assert.equal(basicStage.grades.length, 9);
    assert.deepEqual(
      basicStage.grades.map(g => g.grade),
      [1, 2, 3, 4, 5, 6, 7, 8, 9]
    );

    assert.equal(secondaryStage.id, 'secondary');
    assert.equal(secondaryStage.name, 'المرحلة الثانوية');
    assert.equal(secondaryStage.grades.length, 3);
    assert.deepEqual(
      secondaryStage.grades.map(g => g.grade),
      [10, 11, 12]
    );
  });

  test('correctly names Yemeni basic education grades 1 to 9', () => {
    assert.equal(formatGradeLabel(1, 'YE'), 'الصف الأول الأساسي');
    assert.equal(formatGradeLabel(2, 'YE'), 'الصف الثاني الأساسي');
    assert.equal(formatGradeLabel(3, 'YE'), 'الصف الثالث الأساسي');
    assert.equal(formatGradeLabel(4, 'YE'), 'الصف الرابع الأساسي');
    assert.equal(formatGradeLabel(5, 'YE'), 'الصف الخامس الأساسي');
    assert.equal(formatGradeLabel(6, 'YE'), 'الصف السادس الأساسي');
    assert.equal(formatGradeLabel(7, 'YE'), 'الصف السابع الأساسي');
    assert.equal(formatGradeLabel(8, 'YE'), 'الصف الثامن الأساسي');
    assert.equal(formatGradeLabel(9, 'YE'), 'الصف التاسع الأساسي');

    // Short format
    assert.equal(formatGradeLabel(1, 'YE', 'short'), 'الأول أساسي');
    assert.equal(formatGradeLabel(9, 'YE', 'short'), 'التاسع أساسي');

    // Grade 9 has the ministerial basic certificate badge
    const g9 = getGradeItem(9, 'YE');
    assert.equal(g9?.badge, 'شهادة أساسية');
  });

  test('correctly names Yemeni secondary education grades 10 to 12', () => {
    assert.equal(formatGradeLabel(10, 'YE'), 'الصف الأول الثانوي');
    assert.equal(formatGradeLabel(11, 'YE'), 'الصف الثاني الثانوي');
    assert.equal(formatGradeLabel(12, 'YE'), 'الصف الثالث الثانوي');

    // Short format
    assert.equal(formatGradeLabel(10, 'YE', 'short'), 'الأول ثانوي');
    assert.equal(formatGradeLabel(11, 'YE', 'short'), 'الثاني ثانوي');
    assert.equal(formatGradeLabel(12, 'YE', 'short'), 'الثالث ثانوي');

    // Grade 12 has the high school national diploma badge
    const g12 = getGradeItem(12, 'YE');
    assert.equal(g12?.badge, 'ثانوية عامة');
  });

  test('all numeric grade values are strictly numbers between 1 and 12', () => {
    const grades = getAllGrades('YE');
    assert.equal(grades.length, 12);
    for (const g of grades) {
      assert.equal(typeof g.grade, 'number');
      assert.ok(g.grade >= 1 && g.grade <= 12);
    }
  });

  test('detects stage correctly by grade number', () => {
    assert.equal(getStageForGrade(1, 'YE')?.id, 'basic');
    assert.equal(getStageForGrade(9, 'YE')?.id, 'basic');
    assert.equal(getStageForGrade(10, 'YE')?.id, 'secondary');
    assert.equal(getStageForGrade(12, 'YE')?.id, 'secondary');
  });

  test('supports Saudi Arabia (SA) stage differences', () => {
    const sa = getCountryGradeSystem('SA');
    assert.equal(sa.stages.length, 3);
    assert.equal(sa.stages[0].id, 'primary'); // ابتدائي
    assert.equal(sa.stages[1].id, 'middle');  // متوسط
    assert.equal(sa.stages[2].id, 'secondary'); // ثانوي

    assert.equal(formatGradeLabel(1, 'SA'), 'الصف الأول الابتدائي');
    assert.equal(formatGradeLabel(7, 'SA'), 'الصف الأول المتوسط');
    assert.equal(formatGradeLabel(10, 'SA'), 'الصف الأول الثانوي');
  });

  test('supports Egypt (EG) stage differences', () => {
    const eg = getCountryGradeSystem('EG');
    assert.equal(eg.stages.length, 3);
    assert.equal(eg.stages[1].id, 'middle');
    assert.equal(eg.stages[1].name, 'المرحلة الإعدادية');
    assert.equal(formatGradeLabel(7, 'EG'), 'الصف الأول الإعدادي');
  });

  test('dynamically provides Secondary Tracks (علمي / أدبي) for Grades 11 and 12 in Yemen', () => {
    // Grade 10 has NO tracks (General Secondary)
    const tracksG10 = getSecondaryTracks(10, 'YE');
    assert.equal(tracksG10.length, 0);

    // Grade 11 has Scientific and Literary tracks
    const tracksG11 = getSecondaryTracks(11, 'YE');
    assert.equal(tracksG11.length, 2);
    assert.equal(tracksG11[0].id, 'scientific');
    assert.equal(tracksG11[0].shortName, 'علمي');
    assert.equal(tracksG11[1].id, 'literary');
    assert.equal(tracksG11[1].shortName, 'أدبي');

    // Grade 12 has Scientific and Literary tracks
    const tracksG12 = getSecondaryTracks(12, 'YE');
    assert.equal(tracksG12.length, 2);
    assert.equal(tracksG12[0].id, 'scientific');
    assert.equal(tracksG12[1].id, 'literary');

    // Basic grade (e.g. 9) has NO tracks
    const tracksG9 = getSecondaryTracks(9, 'YE');
    assert.equal(tracksG9.length, 0);
  });
});
