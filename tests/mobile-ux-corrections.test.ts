import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const readUtf8 = (relPath: string) => fs.readFileSync(path.resolve(relPath), 'utf8');

describe('Mobile Real-Device UX & Functional Corrections Suite', () => {
  it('1. Lesson row touch feedback and CourseViewerV2 / CourseCard tap highlight are non-freezing', () => {
    const courseOverview = readUtf8('src/components/CourseOverview.tsx');
    assert.ok(
      courseOverview.includes('active:bg-emerald-500/20'),
      'LessonListRow must show visible touch highlight on mobile tap'
    );
    assert.ok(
      !courseOverview.includes('role="button"\n    tabIndex={0}\n    onClick={() => onOpen'),
      'LessonListRow main tap target must use native <button type="button"> instead of nested div[role=button]'
    );

    const courseCard = readUtf8('src/components/CourseCard.tsx');
    assert.ok(
      courseCard.includes('active:bg-slate-100') || courseCard.includes('active:bg-sky-50'),
      'CourseCard mobile chip must show clear active background feedback on tap'
    );
  });

  it('2. Details action sheet renders spacious icon-only toolbar with hover labels', () => {
    const sheet = readUtf8('src/components/TeacherDashboard/TeacherItemActionSheet.tsx');
    assert.ok(
      sheet.includes('group-hover:opacity-100') && sheet.includes('aria-label={action.label}'),
      'TeacherItemActionSheet must render icon toolbar buttons with hover tooltip labels and aria-label'
    );
    assert.ok(
      sheet.includes('gap-3') || sheet.includes('gap-4'),
      'TeacherItemActionSheet toolbar icons must have generous spacing'
    );
  });

  it('3. Mobile A4 print helper avoids 600KB stylesheet dump and handles lazy suspense wait cleanly', () => {
    const printHelper = readUtf8('src/lib/printHelper.ts');
    assert.ok(
      printHelper.includes('buildCompactPrintStyles'),
      'printHelper must build compact self-contained A4 print CSS instead of dumping 600KB full app stylesheet over Android IPC'
    );
    assert.ok(
      printHelper.includes('ELEMENT_MOUNT_MAX_MS = 1000') || printHelper.includes('ELEMENT_MOUNT_MAX_MS = 1200'),
      'waitForElement must wait long enough for React.Suspense printable templates to mount'
    );

    const teacherDash = readUtf8('src/components/TeacherDashboard.tsx');
    assert.ok(
      teacherDash.includes('await printMoeDocument('),
      'TeacherDashboard print modal buttons must await printMoeDocument and surface failures'
    );
  });

  it('4. Global Back-Key Modal Stack closes open dialogs/sheets in LIFO order across Web + Expo', async () => {
    const backStackPath = path.resolve('src/lib/modalBackStack.ts');
    assert.ok(fs.existsSync(backStackPath), 'src/lib/modalBackStack.ts must exist');

    const backStackMod = await import('../src/lib/modalBackStack');
    const order: string[] = [];
    const pop1 = backStackMod.pushModalBackHandler('m1', () => order.push('m1'));
    const pop2 = backStackMod.pushModalBackHandler('m2', () => order.push('m2'));
    assert.strictEqual(backStackMod.getOpenModalCount(), 2);
    assert.strictEqual(backStackMod.triggerTopModalBackHandler(), true);
    assert.deepStrictEqual(order, ['m2']);
    pop2();
    assert.strictEqual(backStackMod.triggerTopModalBackHandler(), true);
    assert.deepStrictEqual(order, ['m2', 'm1']);
    pop1();
    assert.strictEqual(backStackMod.getOpenModalCount(), 0);

    const expoApp = readUtf8('lms-yemen-expo/App.tsx');
    assert.ok(
      expoApp.includes('isMoreSheetOpen') && expoApp.includes("postMessageToWeb('NATIVE_BACK_PRESSED'"),
      'Expo BackHandler must close native sheets and forward NATIVE_BACK_PRESSED when web modals are open'
    );
  });

  it('5. Exam Studio Wizard normalizes question bank matching and provides square-card auto-refresh filters', () => {
    const quizStudio = readUtf8('src/components/TeacherDashboard/QuizExamStudioTab.tsx');
    assert.ok(
      quizStudio.includes('cleanLessonCode('),
      'QuizExamStudioTab loadSmartBankQuestions must normalize lesson codes with cleanLessonCode'
    );
    assert.ok(
      quizStudio.includes("selectedLessonCodes.join(',')"),
      'QuizExamStudioTab must reload smart bank when exact selectedLessonCodes change, not only .length'
    );
    assert.ok(
      quizStudio.includes('aspect-square') && quizStudio.includes('activeFilterModal'),
      'QuizExamStudioTab must provide friendly square-card modal/sheet filters for non-tech teachers'
    );
  });

  it('6. Scroll flickering is eliminated by removing header collapse inside scroll containers and NativeHeader unmount', () => {
    const expoApp = readUtf8('lms-yemen-expo/App.tsx');
    assert.ok(
      expoApp.includes('{!isImmersiveMode && !isClassPlayerLandscape && (') && expoApp.includes('<NativeHeader'),
      'NativeHeader must remain height-stable on normal screens instead of toggling mid-scroll'
    );

    const dash = readUtf8('src/pages/Dashboard.tsx');
    assert.ok(
      !dash.includes('max-h-0 py-0 px-3'),
      'Dashboard header must NOT collapse height via max-h-0 inside overflow-y-auto scroll container'
    );

    const overview = readUtf8('src/components/CourseOverview.tsx');
    assert.ok(
      !overview.includes('-translate-y-full pointer-events-none'),
      'CourseOverview header must not toggle -translate-y-full sticky flicker on scroll'
    );
  });

  it('7. PlatformInfoStrip footer is hidden on non-Settings mobile views and rendered on Settings pages', () => {
    const dash = readUtf8('src/pages/Dashboard.tsx');
    assert.ok(
      dash.includes('{!isInsideNativeApp && <PlatformInfoStrip />}'),
      'Dashboard sidebar/drawer must gate <PlatformInfoStrip /> with !isInsideNativeApp'
    );

    const teacherDash = readUtf8('src/components/TeacherDashboard.tsx');
    assert.ok(
      !teacherDash.includes('<div className="order-7">') &&
        !teacherDash.includes('<div className="order-7">\r\n                  <PlatformInfoStrip />'),
      'TeacherDashboard Overview must NOT place <PlatformInfoStrip /> inside order-7'
    );
    const accountMarker = teacherDash.indexOf('/* ================= إعدادات الحساب والبيانات الشخصية');
    const tutoringMarker = teacherDash.indexOf('/* ================= 8. قسم: التدريس الخصوصي');
    assert.ok(accountMarker !== -1 && tutoringMarker > accountMarker);
    const accountBlock = teacherDash.slice(accountMarker, tutoringMarker);
    assert.ok(
      accountBlock.includes('<PlatformInfoStrip />'),
      'TeacherDashboard Account Settings must render <PlatformInfoStrip />'
    );

    const settings = readUtf8('src/components/Settings.tsx');
    assert.ok(
      settings.includes('<PlatformInfoStrip'),
      'Settings.tsx must render <PlatformInfoStrip cleanly at the bottom of /settings'
    );

    const authPage = readUtf8('src/pages/AuthPage.tsx');
    assert.ok(
      authPage.includes('{!isMobileApp() && (') && authPage.includes('<PlatformInfoStrip'),
      'AuthPage.tsx must gate <PlatformInfoStrip /> behind !isMobileApp()'
    );

    const deletionPage = readUtf8('src/pages/PublicAccountDeletionPage.tsx');
    assert.ok(
      deletionPage.includes('{!isMobileApp() && <PlatformInfoStrip />}'),
      'PublicAccountDeletionPage.tsx must gate <PlatformInfoStrip /> behind !isMobileApp()'
    );

    const schoolSettings = readUtf8('src/components/SchoolAdmin/SchoolSettingsTab.tsx');
    assert.ok(
      schoolSettings.includes('<PlatformInfoStrip'),
      'SchoolSettingsTab.tsx must render <PlatformInfoStrip />'
    );
  });
});
