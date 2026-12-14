import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_DOCS_URL, getVisibleSocialLinks } from '../src/lib/supportContact';
import { escapeHtml, resolvePrintableAssetUrl } from '../src/lib/printHelper';

const readUtf8 = (relPath: string) => fs.readFileSync(path.resolve(relPath), 'utf8');

describe('Cross-Task Integration: Teacher Wizards, Print Bridge, Mobile Clean UI & Social/Docs Hub', () => {
  it('1. Print bridge safely escapes HTML, resolves file:/// assets, and routes WebView print via PRINT_HTML', () => {
    assert.strictEqual(escapeHtml('<script>"test"&\'x\'</script>'), '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;&lt;/script&gt;');
    const resolved = resolvePrintableAssetUrl('/yemen-emblem.svg');
    assert.ok(resolved.length > 0, 'resolvePrintableAssetUrl must resolve root-relative assets');

    const expoApp = readUtf8('lms-yemen-expo/App.tsx');
    assert.ok(expoApp.includes("import * as Print from 'expo-print'"));
    assert.ok(expoApp.includes("case 'PRINT_HTML':"));
    assert.ok(expoApp.includes('Print.printAsync'));

    for (const printable of [
      'src/components/TeacherDashboard/QuizExamStudioTab.tsx',
      'src/components/TeacherDashboard/LessonPlannerTab.tsx',
      'src/components/TeacherDashboard/PrintableClassRoster.tsx',
      'src/components/TeacherDashboard/PrintableStudentCards.tsx',
      'src/components/Subscription/PrintableVouchersSheet.tsx',
      'src/components/MoeSupervision/printable/PrintableMoeInspectionReport.tsx',
      'src/components/LessonActivityViewer.tsx',
      'src/components/TeacherDashboard/TeacherLessonStudio.tsx',
    ]) {
      const content = readUtf8(printable);
      assert.ok(content.includes('printMoeDocument'), `${printable} must print via printMoeDocument`);
    }
  });

  it('2. Exam Studio & Lesson Plan Wizards persist school_name/exam_type/teaching_mode in JSONB metadata and respect profile default override', () => {
    const teacherService = readUtf8('src/services/teacherService.ts');
    assert.ok(teacherService.includes('metadata'), 'teacherService must persist optional fields inside JSONB metadata');

    const quizStudio = readUtf8('src/components/TeacherDashboard/QuizExamStudioTab.tsx');
    assert.ok(quizStudio.includes('exam_type') || quizStudio.includes('examType'), 'QuizExamStudioTab must support exam_type');
    assert.ok(quizStudio.includes('school_name') || quizStudio.includes('customSchoolName'), 'QuizExamStudioTab must support school name default/override');
    assert.ok(quizStudio.includes('TeacherItemActionSheet'), 'QuizExamStudioTab must wire TeacherItemActionSheet');

    const lessonPlanner = readUtf8('src/components/TeacherDashboard/LessonPlannerTab.tsx');
    assert.ok(lessonPlanner.includes('lms_yemen') && lessonPlanner.includes('traditional'), 'LessonPlannerTab must support lms_yemen & traditional modes');
    assert.ok(lessonPlanner.includes('generateSmartLessonPlanWithAI'), 'LessonPlannerTab must support AI smart plan generation');
    assert.ok(lessonPlanner.includes('TeacherItemActionSheet'), 'LessonPlannerTab must wire TeacherItemActionSheet');
    assert.ok(lessonPlanner.includes('z-[10001]'), 'Toast must stack above z-[9999] modals');

    const lessonModal = readUtf8('src/components/TeacherDashboard/TeacherLessonPlanModal.tsx');
    assert.ok(lessonModal.includes('createPortal'), 'TeacherLessonPlanModal must render via createPortal');
    assert.ok(lessonModal.includes("['صح', 'خطأ']"), 'True/false choices must match unified Arabic schema');
  });

  it('3. Dynamic Social Links auto-hide disabled/empty platforms and OFFICIAL_DOCS_URL points to https://docs.lms-yemen.com', () => {
    assert.strictEqual(OFFICIAL_DOCS_URL, 'https://docs.lms-yemen.com');

    const filtered = getVisibleSocialLinks({
      x: { enabled: true, url: '' },
      facebook: { enabled: false, url: 'https://facebook.com/lmsyemen' },
      telegram: { enabled: true, url: 'https://t.me/lms_yemen' },
      whatsapp: { enabled: true, url: 'javascript:alert(1)' },
      docs: { enabled: false, url: '' },
      website: { enabled: false, url: '' },
    });
    assert.strictEqual(filtered.length, 1, 'Only enabled links with valid https URLs should be returned');
    assert.strictEqual(filtered[0].key, 'telegram');

    const nativeMoreSheet = readUtf8('lms-yemen-expo/components/NativeMoreSheet.tsx');
    assert.ok(nativeMoreSheet.includes('https://docs.lms-yemen.com'));
    assert.ok(!nativeMoreSheet.includes('doc.lms-yemen.com'));
    assert.ok(nativeMoreSheet.includes('/api/v1/config/social_links'));
    assert.ok(nativeMoreSheet.includes('عن المنصة') && nativeMoreSheet.includes('قيّم التطبيق') && nativeMoreSheet.includes('تواصل معنا'));

    const infoHub = readUtf8('src/components/common/PlatformInfoHub.tsx');
    assert.ok(infoHub.includes('AboutUsDialog') && infoHub.includes('RateUsDialog') && infoHub.includes('ContactUsCard'));
  });

  it('4. Telemetry & No-Blink hardening remain intact across backend and dashboard', () => {
    const serverTs = readUtf8('server.ts');
    assert.ok(serverTs.includes('registerTelemetryRoutes'), 'server.ts must mount registerTelemetryRoutes');
    assert.ok(serverTs.includes('registerSentryTunnelRoutes'), 'server.ts must mount registerSentryTunnelRoutes');

    const authCtx = readUtf8('src/context/AuthContext.tsx');
    assert.ok(authCtx.includes('sameJsonRef'), 'AuthContext must memoize reference-stable slices with sameJsonRef');

    const teacherDash = readUtf8('src/components/TeacherDashboard.tsx');
    assert.ok(teacherDash.includes('TeacherItemActionSheet'), 'TeacherDashboard must integrate TeacherItemActionSheet');
    assert.ok(teacherDash.includes('visitedViews'), 'TeacherDashboard must keep visited views mounted to prevent flash');
  });

  it('5. Mobile save-login parity: SecureStore vault, storage snapshot regex, and AuthPage fallback focus', () => {
    const snapshotSrc = readUtf8('lms-yemen-expo/services/nativeStorageSnapshot.ts');
    assert.ok(snapshotSrc.includes('lms_.*'), 'Snapshot ALLOWED_KEY must match all lms_* keys (not broken lms_\\.*)');
    assert.ok(!snapshotSrc.includes('lms_\\.*'), 'Must not contain broken lms_\\.* escape');

    const expoApp = readUtf8('lms-yemen-expo/App.tsx');
    assert.ok(expoApp.includes('COLLECT_STORAGE_SCRIPT'), 'Expo shell must collect storage snapshots');
    assert.ok(expoApp.includes('found: false'), 'REQUEST_CREDENTIAL must reply cleanly even when no credential is stored');

    const authPage = readUtf8('src/pages/AuthPage.tsx');
    assert.ok(authPage.includes("payload?.found === false"), 'AuthPage must handle found === false gracefully by focusing password');
    assert.ok(authPage.includes('saveCredentialToNative({ identifier: loggedUser.email'), 'AuthPage must save credential under both input identifier and canonical email');
  });

  it('6. Printable DOM IDs match callers, NativeMoreSheet unpacks data.data, and WhatsApp default is unified', () => {
    for (const file of [
      'src/components/TeacherDashboard/QuizExamStudioTab.tsx',
      'src/components/TeacherDashboard/LessonPlannerTab.tsx',
      'src/components/TeacherDashboard.tsx',
    ]) {
      const content = readUtf8(file);
      assert.ok(!content.includes("elementId: 'moe-printable-quiz'"), `${file} must use moe-printable-quiz-paper`);
      assert.ok(!content.includes("elementId: 'moe-printable-plan'"), `${file} must use moe-printable-lesson-plan`);
    }

    const quizStudio = readUtf8('src/components/TeacherDashboard/QuizExamStudioTab.tsx');
    assert.ok(quizStudio.includes('onAfterPrint'), 'QuizExamStudioTab must clean print state in onAfterPrint');
    const lessonPlanner = readUtf8('src/components/TeacherDashboard/LessonPlannerTab.tsx');
    assert.ok(lessonPlanner.includes('onAfterPrint'), 'LessonPlannerTab must clean print state in onAfterPrint');

    const moreSheet = readUtf8('lms-yemen-expo/components/NativeMoreSheet.tsx');
    assert.ok(moreSheet.includes('data?.data || data?.links'), 'NativeMoreSheet must unpack API data.data envelope');

    const supportContact = readUtf8('src/lib/supportContact.ts');
    assert.ok(!supportContact.includes('967777490306'), 'Default support WhatsApp must be unified on 967785662525');
  });
});
