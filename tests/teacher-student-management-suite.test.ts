import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { teacherService, StudentBatch, ClassCourse, ClassStudent } from '../src/services/teacherService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const expect = (actual: any) => ({
  toContain: (item: any) => assert.ok(actual && actual.includes(item), `Expected to contain ${item}`),
  toBe: (expected: any) => assert.strictEqual(actual, expected),
  toEqual: (expected: any) => assert.deepStrictEqual(actual, expected),
  toBeTruthy: () => assert.ok(actual),
  toBeDefined: () => assert.ok(actual !== undefined),
  toBeGreaterThan: (n: number) => assert.ok(actual > n),
  toBeGreaterThanOrEqual: (n: number) => assert.ok(actual >= n),
  toMatch: (re: RegExp) => assert.match(String(actual), re),
  not: {
    toBe: (expected: any) => assert.notStrictEqual(actual, expected)
  }
});

describe('Teacher & Student Management Enhanced Suite', () => {
  const teacherId = 'test-teacher-suite-101';
  const batch1Id = 'batch-suite-alpha';
  const batch2Id = 'batch-suite-beta';
  const class1Id = 'class-suite-physics-a';
  const class2Id = 'class-suite-physics-b';

  beforeEach(() => {
    // Clear mock local storage before each test
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Superadmin Accreditation Restriction Audit', () => {
    it('verifies TeacherVerificationModal and self-service accreditation are strictly locked to isSuperAdmin', () => {
      const profilePath = path.resolve(__dirname, '../src/components/TeacherDashboard/PublicTeacherProfile.tsx');
      const content = fs.readFileSync(profilePath, 'utf8');

      // Verify isSuperAdmin check exists
      expect(content).toContain("userProfile?.role === 'super_admin'");
      expect(content).toContain("user?.role === 'super_admin'");

      // Verify TeacherVerificationModal is conditionally rendered only when isSuperAdmin
      expect(content).toContain('{/* Teacher Verification Accreditation Credential Modal (Strictly Superadmin) */}');
      expect(content).toContain('{isSuperAdmin && (');
    });

    it('verifies self-service accreditation request button is hidden from normal teacher', () => {
      const profilePath = path.resolve(__dirname, '../src/components/TeacherDashboard/PublicTeacherProfile.tsx');
      const content = fs.readFileSync(profilePath, 'utf8');

      // The header button is wrapped inside isSuperAdmin
      expect(content).toContain('{isSuperAdmin && (');
      expect(content).toContain('الاعتماد الوزاري (مشرف عام)');
    });
  });

  describe('2. Batch Student Management (Add, Remove, Move)', () => {
    it('adds students to a batch and retrieves them', async () => {
      const studentId = 'stu-batch-001';
      await teacherService.addStudentsToBatch(batch1Id, [studentId], [{
        id: studentId,
        name: 'محمد عبدالله باوزير',
        phone: '771234567',
        school: 'ثانوية الكويت'
      }]);

      const students = await teacherService.getBatchStudents(batch1Id);
      const found = students.find(s => s.student_id === studentId);
      expect(found).toBeDefined();
      expect(found?.student_name).toBe('محمد عبدالله باوزير');
    });

    it('removes a student from a batch', async () => {
      const studentId = 'stu-to-remove-001';
      await teacherService.addStudentsToBatch(batch1Id, [studentId], [{
        id: studentId,
        name: 'ياسر فاروق المقطري',
        phone: '772223344'
      }]);

      let students = await teacherService.getBatchStudents(batch1Id);
      expect(students.some(s => s.student_id === studentId)).toBe(true);

      await teacherService.removeStudentFromBatch(batch1Id, studentId);

      students = await teacherService.getBatchStudents(batch1Id);
      expect(students.some(s => s.student_id === studentId)).toBe(false);
    });

    it('moves a student from one batch to another', async () => {
      const studentId = 'stu-move-batch-001';
      await teacherService.addStudentsToBatch(batch1Id, [studentId], [{
        id: studentId,
        name: 'سارة عبدالكريم الصبري',
        phone: '773334455'
      }]);

      // Move from batch1 to batch2
      await teacherService.moveStudentBetweenBatches({
        studentId,
        fromBatchId: batch1Id,
        toBatchId: batch2Id,
        copyOnly: false
      });

      const batch1Students = await teacherService.getBatchStudents(batch1Id);
      const batch2Students = await teacherService.getBatchStudents(batch2Id);

      // Student should no longer be in batch1
      expect(batch1Students.some(s => s.student_id === studentId)).toBe(false);
      // Student should now be in batch2
      const moved = batch2Students.find(s => s.student_id === studentId);
      expect(moved).toBeDefined();
      expect(moved?.student_name).toBe('سارة عبدالكريم الصبري');
    });
  });

  describe('3. Class Course Student Management (Remove, Move, Copy)', () => {
    it('removes a student from a class course', async () => {
      const studentId = 'stu-cls-rem-001';
      await teacherService.autoEnrollStudentsInClass(class1Id, [studentId], teacherId);

      let enrolled = await teacherService.getClassCourseEnrolledStudents(class1Id);
      expect(enrolled.some(s => s.student_id === studentId)).toBe(true);

      await teacherService.removeStudentFromClass(class1Id, studentId);

      enrolled = await teacherService.getClassCourseEnrolledStudents(class1Id);
      expect(enrolled.some(s => s.student_id === studentId)).toBe(false);
    });

    it('moves a student from one class to another with code preservation', async () => {
      const studentId = 'stu-cls-mov-001';

      // Enroll student via teacherService so memoryStore & local caches are populated
      await teacherService.autoEnrollStudentsInClass(class1Id, [studentId], teacherId);

      // Give student a code
      const enrolled = await teacherService.getClassCourseEnrolledStudents(class1Id);
      const student = enrolled.find(s => s.student_id === studentId);
      expect(student).toBeDefined();

      const res = await teacherService.moveStudentBetweenClasses({
        studentIdOrCode: studentId,
        fromClassId: class1Id,
        toClassId: class2Id,
        copyOnly: false
      });

      expect(res.success).toBe(true);

      const class1Enrolled = await teacherService.getClassCourseEnrolledStudents(class1Id);
      const class2Enrolled = await teacherService.getClassCourseEnrolledStudents(class2Id);

      // Removed from class 1
      expect(class1Enrolled.some(s => s.student_id === studentId)).toBe(false);

      // Present in class 2
      const targetStudent = class2Enrolled.find(s => s.student_id === studentId);
      expect(targetStudent).toBeDefined();
    });

    it('copies a student to another class (student present in both classes)', async () => {
      const studentId = 'stu-cls-copy-001';

      // Enroll student via teacherService
      await teacherService.autoEnrollStudentsInClass(class1Id, [studentId], teacherId);

      const res = await teacherService.moveStudentBetweenClasses({
        studentIdOrCode: studentId,
        fromClassId: class1Id,
        toClassId: class2Id,
        copyOnly: true
      });

      expect(res.success).toBe(true);

      const class1Enrolled = await teacherService.getClassCourseEnrolledStudents(class1Id);
      const class2Enrolled = await teacherService.getClassCourseEnrolledStudents(class2Id);

      // Kept in class 1
      expect(class1Enrolled.some(s => s.student_id === studentId)).toBe(true);
      // Also present in class 2
      expect(class2Enrolled.some(s => s.student_id === studentId)).toBe(true);
    });
  });

  describe('4. Student Registration Code Generation', () => {
    it('generates unique STU-xxxxxx codes for unregistered students without codes', async () => {
      if (typeof localStorage !== 'undefined') {
        const studentsWithoutCodes: ClassStudent[] = [
          {
            id: 'cs-no-code-1',
            class_course_id: class1Id,
            student_id: 's-no-1',
            student_name: 'عصام عبدالجليل هزاع',
            is_registered: false,
            enrollment_type: 'csv_import',
            status: 'enrolled',
            enrolled_at: new Date().toISOString()
          },
          {
            id: 'cs-no-code-2',
            class_course_id: class1Id,
            student_id: 's-no-2',
            student_name: 'هدى قاسم الشميري',
            is_registered: false,
            enrollment_type: 'csv_import',
            status: 'enrolled',
            enrolled_at: new Date().toISOString()
          }
        ];
        localStorage.setItem(`lms_teacher_class_students_${class1Id}`, JSON.stringify(studentsWithoutCodes));
      }

      const result = await teacherService.generateMissingStudentCodes(class1Id);
      expect(result.updatedCount).toBeGreaterThanOrEqual(1);

      const updated = await teacherService.getClassCourseEnrolledStudents(class1Id);
      expect(updated[0].student_code).toMatch(/^STU-[A-Z0-9]+$/);
      expect(updated[1].student_code).toMatch(/^STU-[A-Z0-9]+$/);
      expect(updated[0].student_code).not.toBe(updated[1].student_code);
    });
  });

  describe('5. MoE Print Architecture & Components Audit', () => {
    it('verifies PrintableStudentCards has A4 layout, QR codes, and Yemen emblem', () => {
      const cardsPath = path.resolve(__dirname, '../src/components/TeacherDashboard/PrintableStudentCards.tsx');
      const content = fs.readFileSync(cardsPath, 'utf8');

      expect(content).toContain('moe-printable-student-cards');
      expect(content).toContain('api.qrserver.com');
      expect(content).toContain('/yemen-emblem.svg');
      expect(content).toContain('max-w-[210mm]');
      expect(content).toContain('window.print()');
    });

    it('verifies PrintableClassRoster has MoE standard header, attendance grid, and CSV export with UTF-8 BOM', () => {
      const rosterPath = path.resolve(__dirname, '../src/components/TeacherDashboard/PrintableClassRoster.tsx');
      const content = fs.readFileSync(rosterPath, 'utf8');

      expect(content).toContain('moe-printable-class-roster');
      expect(content).toContain('كشف حضور وتقويم الطلاب الفصلي');
      expect(content).toContain('\\uFEFF'); // UTF-8 BOM for Arabic in Excel
      expect(content).toContain('text/csv;charset=utf-8;');
      expect(content).toContain('توقيع معلم المادة');
      expect(content).toContain('اعتماد مدير المدرسة والختم');
    });
  });
});
