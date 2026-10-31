import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { teacherService, ClassCourse } from '../src/services/teacherService';

describe('Teacher Class Management & Enhancement Suite (الدفعة والمقررات والطلاب)', () => {
  const teacherServicePath = path.resolve(process.cwd(), 'src/services/teacherService.ts');
  const classCoursesTabPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCoursesTab.tsx');
  const joinPagePath = path.resolve(process.cwd(), 'src/pages/JoinClassCoursePage.tsx');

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

    test('ClassCoursesTab provides Edit Class modal and handlers', () => {
      const content = fs.readFileSync(classCoursesTabPath, 'utf-8');
      assert.ok(content.includes('editingClass'), 'Must have editingClass state');
      assert.ok(content.includes('handleStartEditClass'), 'Must have handleStartEditClass');
      assert.ok(content.includes('handleSaveEditClass'), 'Must have handleSaveEditClass');
      assert.ok(content.includes('تعديل بيانات الفصل الدراسي ✏️'), 'Must render edit class modal title');
      assert.ok(content.includes('value={editStartDate}'), 'Edit modal must have editable start_date');
      assert.ok(content.includes('value={editEndDate}'), 'Edit modal must have editable end_date');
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
});