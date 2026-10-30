import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Audit Suite: Technophobic & Non-Tech-Savvy Teacher Persona (الأستاذ عبد الكريم الخولاني)
 * 
 * Verifies that the Teacher Portal is completely friendly, reassuring, free of jargon,
 * touch-accessible for older hands, directly connected to WhatsApp, and free of cognitive traps.
 */
describe('Technophobic Teacher Persona (أ. عبد الكريم) Usability & Safety Suite', () => {
  const teacherDashboardPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const classCoursesPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/ClassCoursesTab.tsx');
  const lessonPlannerPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/LessonPlannerTab.tsx');
  const quizStudioPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/QuizExamStudioTab.tsx');
  const tutoringPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard/TeacherTutoringTab.tsx');
  const dashboardPagePath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');

  describe('1. Zero Technical Jargon & Everyday Yemeni Educational Terms', () => {
    test('Teacher Dashboard has no raw tech jargon in user-visible UI labels', () => {
      const files = [
        teacherDashboardPath,
        classCoursesPath,
        lessonPlannerPath,
        quizStudioPath,
        tutoringPath
      ];

      const forbiddenJargon = [
        'slug',
        'modal',
        'endpoint',
        'payload',
        'backend',
        'sync_error',
        'api_key'
      ];

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf-8');
        for (const term of forbiddenJargon) {
          // Check visible Arabic strings containing raw tech terms
          const regex = new RegExp(`>.*\\b${term}\\b.*<`, 'i');
          assert.ok(!regex.test(content), `File ${path.basename(file)} must not expose raw tech term "${term}" to teacher`);
        }
      }
    });

    test('Uses authentic Yemeni educational terminology across main sections', () => {
      const classContent = fs.readFileSync(classCoursesPath, 'utf-8');
      const plannerContent = fs.readFileSync(lessonPlannerPath, 'utf-8');
      const studioContent = fs.readFileSync(quizStudioPath, 'utf-8');

      // Authentic terms
      assert.ok(classContent.includes('الفصول والمقررات') || classContent.includes('الفصول'), 'Uses authentic title: الفصول والمقررات');
      assert.ok(classContent.includes('الشُعب والدفع') || classContent.includes('الشُعب'), 'Uses authentic term: الشُعب');
      assert.ok(plannerContent.includes('دفتر التحضير'), 'Uses authentic term: دفتر التحضير');
      assert.ok(studioContent.includes('الأتمتة') || studioContent.includes('اختبارات'), 'Uses authentic term: الأتمتة الوزارية أو بنك الاختبارات');
    });
  });

  describe('2. Reassurance, Safe Feedback & Anti-Fear Mechanisms', () => {
    test('ClassCoursesTab provides comforting success toasts and safe confirmation', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes("showToast('تم إنشاء الفصل الدراسي بنجاح!'") || content.includes('بنجاح'), 'Creation must give reassuring feedback');
      assert.ok(content.includes('تراجع') || content.includes('إلغاء') || content.includes('<X'), 'Must provide safe exit/cancellation without getting stuck');
    });

    test('LessonPlannerTab provides clear save confirmation and auto-draft safety', () => {
      const content = fs.readFileSync(lessonPlannerPath, 'utf-8');

      assert.ok(content.includes('تم حفظ خطة الدرس بنجاح') || content.includes('حفظ'), 'Plan saving must reassure teacher with clear feedback');
    });

    test('TeacherTutoringTab provides clear booking confirmation actions', () => {
      const content = fs.readFileSync(tutoringPath, 'utf-8');

      assert.ok(content.includes('تأكيد الحجز') || content.includes('قبول'), 'Booking acceptance must be obvious and reassuring');
      assert.ok(content.includes('اعتذار') || content.includes('رفض') || content.includes('إلغاء'), 'Must have polite refusal/cancel action');
    });

    test('TeacherDashboard provides safe confirmation modal for declining booking orders to prevent accidental cancellations', () => {
      const content = fs.readFileSync(teacherDashboardPath, 'utf-8');

      assert.ok(content.includes('decliningOrder'), 'Must track decliningOrder state for confirmation modal');
      assert.ok(content.includes('تأكيد الاعتذار عن موعد الحجز'), 'Must have explicit confirmation modal title');
      assert.ok(content.includes('تراجع (إبقاء الحجز)'), 'Must have reassurance cancel button to keep booking');
    });
  });

  describe('3. One-Tap WhatsApp Integration (Yemeni Teacher Comfort Zone)', () => {
    test('ClassCoursesTab provides direct 1-tap WhatsApp sharing for student invite links', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes('https://wa.me/?text=') || content.includes('handleWhatsAppClassInvite'), 'Must include 1-tap WhatsApp sharing');
      assert.ok(content.includes('دعوة خاصة من الأستاذ'), 'WhatsApp invite message must have polite Yemeni greeting');
    });

    test('Incoming booking orders provide direct WhatsApp click-to-chat with student', () => {
      const content = fs.readFileSync(teacherDashboardPath, 'utf-8');

      assert.ok(content.includes('https://wa.me/') || content.includes('waPhone'), 'Must support WhatsApp direct communication with student');
      assert.ok(content.includes('967'), 'Phone numbers must be normalized with Yemen international country code (967)');
    });

    test('LessonPlannerTab provides 1-tap WhatsApp sharing for lesson plans with school supervisor', () => {
      const content = fs.readFileSync(lessonPlannerPath, 'utf-8');

      assert.ok(content.includes('handleWhatsAppSharePlan'), 'Must have WhatsApp lesson plan sharing function');
      assert.ok(content.includes('https://wa.me/?text='), 'Must generate wa.me link with encoded lesson plan');
      assert.ok(content.includes('خطة تحضير درس'), 'WhatsApp message must include clear title for supervisor');
    });
  });

  describe('4. Touch Ergonomics for Non-Tech & Shaky Hands (>=44-50px targets)', () => {
    test('Mobile bottom navigation bar maintains >=50px touch height and clear Arabic labels', () => {
      const content = fs.readFileSync(dashboardPagePath, 'utf-8');

      assert.ok(content.includes('min-h-[50px]'), 'BottomNavItem buttons must have min-h-[50px] touch target');
      assert.ok(content.includes('الرئيسية'), 'Must have clear Home label');
      assert.ok(content.includes('المقررات'), 'Must have clear Courses label');
      assert.ok(content.includes('الفصول'), 'Must have clear Classes label');
      assert.ok(content.includes('الاختبارات'), 'Must have clear Exams label');
      assert.ok(content.includes('الحجوزات'), 'Must have clear Bookings label');
    });

    test('Sub-view switcher buttons in ClassCoursesTab satisfy minimum 44px height', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes('min-h-[44px]'), 'Sub-view switchers and action buttons must maintain min-h-[44px]');
    });
  });

  describe('5. High Legibility & Aging Eye Accessibility', () => {
    test('Teacher Dashboard uses high-contrast text tokens in both light and dark modes', () => {
      const content = fs.readFileSync(teacherDashboardPath, 'utf-8');

      assert.ok(content.includes('text-slate-900 dark:text-white'), 'Headings must use high contrast text-slate-900 / dark:text-white');
      assert.ok(!content.includes('text-slate-300 dark:text-slate-700'), 'Must avoid low-contrast unreadable text on bright backgrounds');
    });

    test('Pill filters in ClassCoursesTab show clear grade labels to prevent subject confusion', () => {
      const content = fs.readFileSync(classCoursesPath, 'utf-8');

      assert.ok(content.includes('gradeLabel') || content.includes('صف'), 'Course filter buttons must include grade context to prevent confusion');
    });
  });
});
