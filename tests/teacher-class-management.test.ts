import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

if (typeof localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) || null,
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
    get length() { return store.size; },
    key: (i: number) => Array.from(store.keys())[i] || null
  };
}

import { teacherService, ClassCourse, generateStudentCode } from '../src/services/teacherService';

describe('Teacher Class Management & Enhancement Suite (الدفعة والمقررات والطلاب)', () => {
  const teacherServicePath = path.resolve(process.cwd(), 'src/services/teacherService.ts');
  const classCoursesTabPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCoursesTab.tsx');
  const joinPagePath = path.resolve(process.cwd(), 'src/pages/JoinClassCoursePage.tsx');
  const editModalPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCourses/EditClassModal.tsx');
  const moveModalPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCourses/MoveCopyStudentModal.tsx');
  const csvModalPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCourses/CsvImportModal.tsx');
  const followersModalPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCourses/FollowersEnrollModal.tsx');

  describe('1. Starting Date & End Date Assignment', () => {
    test('ClassCourse interface and database schema include start_date and end_date', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('start_date: string;'), 'Must have start_date property');
      assert.ok(content.includes('end_date: string;'), 'Must have end_date property');
    });

    test('ClassCoursesTab renders explicit starting date picker input in Create Class modal', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('تاريخ بدء الفصل (Starting Date)'), 'Create modal must have explicit starting date label');
      assert.ok(content.includes('value={startDate}'), 'Create modal must bind startDate state');
      assert.ok(content.includes('value={endDate}'), 'Create modal must bind endDate state');
    });

    test('Class details and cards display start_date clearly to the teacher', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('البداية:'), 'Class card must show start date');
      assert.ok(content.includes('cls.start_date'), 'Class card must read cls.start_date');
      assert.ok(content.includes('managingClass.start_date'), 'Management modal header must show start date');
    });
  });

  describe('2. Teacher Edit Class Capability (تعديل بيانات الفصل)', () => {
    test('teacherService implements updateClassCourse method', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('async updateClassCourse('), 'Must provide updateClassCourse method');
      assert.ok(typeof teacherService.updateClassCourse === 'function', 'teacherService.updateClassCourse must be callable');
    });

    test('ClassCoursesTab and EditClassModal provide Edit Class modal and handlers', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      const editModalContent = fs.readFileSync(editModalPath, 'utf-8');
      assert.ok(content.includes('editingClass'), 'Must have editingClass state');
      assert.ok(content.includes('handleStartEditClass'), 'Must have handleStartEditClass');
      assert.ok(content.includes('handleSaveEditClass'), 'Must have handleSaveEditClass');
      assert.ok(content.includes('<EditClassModal'), 'Must mount modular EditClassModal component');
      assert.ok(editModalContent.includes('تعديل بيانات الفصل الدراسي ✏️'), 'Must render edit class modal title');
      assert.ok(editModalContent.includes('startDate') && editModalContent.includes('endDate'), 'Edit modal must have editable start_date and end_date');
    });
  });

  describe('3. Active & Published Properties (نشط / متوقف - منشور / مسودة)', () => {
    test('ClassCourse interface has explicit is_active and is_published booleans', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('is_active: boolean;'), 'ClassCourse must have is_active property');
      assert.ok(content.includes('is_published: boolean;'), 'ClassCourse must have is_published property');
    });

    test('Class cards display active and publish badges with interactive 1-click toggles', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('handleToggleClassActive'), 'Must have quick toggle for active property');
      assert.ok(content.includes('handleToggleClassPublished'), 'Must have quick toggle for publish property');
      assert.ok(content.includes('نشط') && content.includes('متوقف'), 'Must display active/paused status');
      assert.ok(content.includes('منشور') && content.includes('مسودة'), 'Must display published/draft status');
    });

    test('Edit and Create modals support toggling active and publish status', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('حالة الفصل (Active):'), 'Must have Active status control in modal');
      assert.ok(content.includes('النشر (Publish):'), 'Must have Publish status control in modal');
    });
  });

  describe('4. CSV Student Import with Unique Codes for Unregistered Students', () => {
    test('teacherService implements importStudentsFromCsv with unique student_code generator', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('importStudentsFromCsv('), 'Must provide importStudentsFromCsv method');
      assert.ok(content.includes('student_code: studentCode'), 'Must assign unique student_code');
      assert.ok(content.includes('STU-'), 'Student codes must be formatted with STU- prefix');
      assert.ok(content.includes('is_registered: false'), 'Unregistered students must be flagged is_registered: false');
    });

    test('ClassCoursesTab provides CSV file upload and structured text parser with live preview', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('handleCsvFileUpload'), 'Must provide file upload handler for .csv');
      assert.ok(content.includes('parseCsvContent'), 'Must provide structured CSV parser');
      assert.ok(content.includes('معاينة الطلاب المكتشفين'), 'Must show live parsed preview table');
      assert.ok(content.includes('تحميل نموذج CSV تجريبي'), 'Must provide downloadable CSV template for teacher');
    });

    test('Enrolled student roster displays student_code, registration status badge, and 1-tap WhatsApp invite', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('كود الطالب:'), 'Roster must display student code');
      assert.ok(content.includes('بانتظار التسجيل بالكود'), 'Must show waiting for registration badge');
      assert.ok(content.includes('handleWhatsAppStudentInvite'), 'Must have 1-tap WhatsApp student invite');
      assert.ok(content.includes('كودك الخاص لتفعيل المقعد'), 'WhatsApp invite text must include personal student code');
    });
  });

  describe('5. Select Students from Followers & Tutoring Contacts', () => {
    test('teacherService implements getTeacherFollowersAndStudents method', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('getTeacherFollowersAndStudents('), 'Must provide getTeacherFollowersAndStudents method');
      assert.ok(typeof teacherService.getTeacherFollowersAndStudents === 'function', 'Method must be callable');
    });

    test('ClassCoursesTab provides followers selection tab with search and multi-select', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('handleLoadFollowers'), 'Must have load followers handler');
      assert.ok(content.includes('handleEnrollSelectedFollowers'), 'Must have enroll followers handler');
      assert.ok(content.includes('إضافة طلاب من المتابعين وقائمة جهات الاتصال'), 'Must render followers tab title');
      assert.ok(content.includes('selectedFollowerIds'), 'Must track selected follower IDs');
    });
  });

  describe('6. Join Page Support for Class Codes & Personal Student Codes', () => {
    test('JoinClassCoursePage supports both class invite codes and STU- student codes', () => {
      const content = fs.readFileSync(joinPagePath, 'utf-8');
      assert.ok(content.includes('isPersonalStudentCode'), 'Must detect personal student codes');
      assert.ok(content.includes('تفعيل كود طالب مخصص مسبقاً'), 'Must show personalized welcome for student code');
      assert.ok(content.includes('classDetails.start_date'), 'Must show starting date on join preview card');
      assert.ok(content.includes('inputCode'), 'Must provide input field when code is not in URL');
    });

    test('teacherService.enrollStudentByCode links unregistered student records when using personal student_code', () => {
      const content = fs.readFileSync(teacherServicePath, 'utf-8');
      assert.ok(content.includes('cleanCode.startsWith(\'STU-\')'), 'Must inspect student_code prefix');
      assert.ok(content.includes('is_registered: true'), 'Must mark student registered upon claiming code');
    });
  });
  describe('7. Security, Hijacking Protection & Print Isolation Audit', () => {
    test('enrollStudentByCode returns success: false for non-existent code', async () => {
      const res = await teacherService.enrollStudentByCode('BOGUS-CODE-999999', 'student-uid-test');
      assert.strictEqual(res.success, false, 'Invalid code must return success: false');
      assert.ok(res.message.includes('غير صحيح') || res.message.includes('غير موجود'), 'Message must indicate invalid code');
    });

    test('Print CSS includes #moe-printable-class-roster and #moe-printable-student-cards', () => {
      const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
      assert.ok(indexCss.includes('#moe-printable-class-roster'), 'Must register roster in print stylesheet');
      assert.ok(indexCss.includes('#moe-printable-student-cards'), 'Must register student cards in print stylesheet');
      assert.ok(indexCss.includes('body.printing-moe-roster #root'), 'Must isolate root during roster print');
      assert.ok(indexCss.includes('body.printing-moe-cards #root'), 'Must isolate root during cards print');
    });

    test('PrintableStudentCards uses offline QRCode generation without external network reliance', () => {
      const cardsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/PrintableStudentCards.tsx'), 'utf-8');
      assert.ok(cardsCode.includes("import QRCode from 'qrcode'"), 'Must import offline qrcode module');
      assert.ok(cardsCode.includes('QRCode.toDataURL'), 'Must invoke QRCode.toDataURL for local rendering');
    });

    test('PrintableClassRoster renders dual MoE and Yemen emblems', () => {
      const rosterCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TeacherDashboard/PrintableClassRoster.tsx'), 'utf-8');
      assert.ok(rosterCode.includes('/yemen-emblem.svg'), 'Must include Yemen Republic Emblem');
      assert.ok(rosterCode.includes('/moe-yemen-logo.png'), 'Must include MoE logo for dual-emblem standard');
    });
  });

  describe('8. Modular Architecture, moveStudentsBulk, and Collision-Free Base-32 Generator', () => {
    test('Dedicated modular subcomponents exist in src/components/TeacherDashboard/ClassCourses/', () => {
      assert.ok(fs.existsSync(editModalPath), 'EditClassModal.tsx must exist');
      assert.ok(fs.existsSync(moveModalPath), 'MoveCopyStudentModal.tsx must exist');
      assert.ok(fs.existsSync(csvModalPath), 'CsvImportModal.tsx must exist');
      assert.ok(fs.existsSync(followersModalPath), 'FollowersEnrollModal.tsx must exist');
    });

    test('generateStudentCode uses unambiguous base-32 alphabet without 0, O, 1, I, L', () => {
      const codeRegex = /^STU-[2-9A-HJ-NP-Z]{6}$/;
      const ambiguousChars = ['0', 'O', '1', 'I', 'L'];

      for (let i = 0; i < 50; i++) {
        const code = generateStudentCode();
        assert.ok(codeRegex.test(code), `Code ${code} must follow STU-XXXXXX base-32 format`);
        for (const char of ambiguousChars) {
          assert.strictEqual(code.includes(char), false, `Code ${code} must not contain ambiguous char ${char}`);
        }
      }
    });

    test('generateStudentCode respects existingCodes to prevent collisions', () => {
      const existing = new Set<string>();
      for (let i = 0; i < 20; i++) {
        const code = generateStudentCode(existing);
        assert.strictEqual(existing.has(code), false, 'Generated code must not collide with existing');
        existing.add(code);
      }
      assert.strictEqual(existing.size, 20, 'All 20 codes must be unique');
    });

    test('teacherService.moveStudentsBulk handles single roundtrip bulk transfers and capacity checks', async () => {
      const tId = 'bulk-move-teacher-test';
      const c1Id = 'bulk-move-c1';
      const c2Id = 'bulk-move-c2';

      // Seed 2 mock classes in local storage
      const mockClasses: ClassCourse[] = [
        {
          id: c1Id,
          teacher_id: tId,
          title: 'فصل الفيزياء (أ)',
          subject: 'فيزياء',
          grade: '3ث',
          is_active: true,
          is_published: true,
          invite_code: 'PHY-001',
          students_count: 3,
          max_students: 50
        },
        {
          id: c2Id,
          teacher_id: tId,
          title: 'فصل الفيزياء (ب)',
          subject: 'فيزياء',
          grade: '3ث',
          is_active: true,
          is_published: true,
          invite_code: 'PHY-002',
          students_count: 0,
          max_students: 2 // Max capacity of 2 students
        }
      ];

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`class_courses_${tId}`, JSON.stringify(mockClasses));
        localStorage.setItem(`class_course_${c1Id}`, JSON.stringify(mockClasses[0]));
        localStorage.setItem(`class_course_${c2Id}`, JSON.stringify(mockClasses[1]));
        localStorage.setItem(`lms_teacher_class_courses_${tId}`, JSON.stringify(mockClasses));
        localStorage.setItem(`lms_teacher_class_course_${c1Id}`, JSON.stringify(mockClasses[0]));
        localStorage.setItem(`lms_teacher_class_course_${c2Id}`, JSON.stringify(mockClasses[1]));
        localStorage.setItem(`class_students_${c2Id}`, JSON.stringify([]));
        localStorage.setItem(`lms_teacher_class_students_${c2Id}`, JSON.stringify([]));
      }

      // Enroll 3 students in class 1
      await teacherService.autoEnrollStudentsInClass(c1Id, ['stu-b1', 'stu-b2', 'stu-b3'], tId);

      // Attempt moving 3 students to c2 (which has max_students = 2)
      const overCapacityRes = await teacherService.moveStudentsBulk({
        studentIdsOrCodes: ['stu-b1', 'stu-b2', 'stu-b3'],
        fromClassId: c1Id,
        toClassId: c2Id,
        copyOnly: false
      });

      assert.strictEqual(overCapacityRes.success, false, 'Must reject transfer exceeding target capacity');
      assert.ok(overCapacityRes.message.includes('المقاعد المتبقية') || overCapacityRes.message.includes('السعة'), 'Error message must mention capacity');

      // Now move 2 students (within capacity of 2)
      const validMoveRes = await teacherService.moveStudentsBulk({
        studentIdsOrCodes: ['stu-b1', 'stu-b2'],
        fromClassId: c1Id,
        toClassId: c2Id,
        copyOnly: false
      });

      assert.strictEqual(validMoveRes.success, true, 'Valid transfer within capacity must succeed');
      assert.strictEqual(validMoveRes.movedCount, 2, 'Must have moved 2 students');

      const c1Enrolled = await teacherService.getClassCourseEnrolledStudents(c1Id);
      const c2Enrolled = await teacherService.getClassCourseEnrolledStudents(c2Id);

      assert.strictEqual(c2Enrolled.length, 2, 'Class 2 must have 2 students');
      assert.ok(c2Enrolled.some(s => s.student_id === 'stu-b1'), 'Student 1 must be in class 2');
      assert.ok(c2Enrolled.some(s => s.student_id === 'stu-b2'), 'Student 2 must be in class 2');
      assert.ok(c1Enrolled.some(s => s.student_id === 'stu-b3'), 'Student 3 must remain in class 1');
    });

    test('Date range validation enforces end_date > start_date in updateClassCourse', async () => {
      const tId = 'date-val-teacher';
      const cId = 'date-val-class';

      await assert.rejects(
        async () => {
          await teacherService.updateClassCourse(cId, {
            start_date: '2026-10-30',
            end_date: '2026-10-01' // earlier than start_date
          }, tId);
        },
        /تاريخ نهاية الفصل يجب أن يكون بعد تاريخ البدء/,
        'Must reject update when end_date <= start_date'
      );
    });
  });
});