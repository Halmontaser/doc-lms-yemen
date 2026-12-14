import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Android Native Print Bridge & MoE Printable Templates (Task 2)', () => {
  it('1. Expo package installs expo-print without adding extra AndroidManifest permissions', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve('lms-yemen-expo/package.json'), 'utf8')
    );
    assert.ok(
      pkg.dependencies && typeof pkg.dependencies['expo-print'] === 'string',
      'lms-yemen-expo/package.json must include expo-print'
    );

    const manifest = fs.readFileSync(
      path.resolve('lms-yemen-expo/android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    assert.ok(!manifest.includes('WRITE_EXTERNAL_STORAGE'));
    assert.ok(!manifest.includes('READ_EXTERNAL_STORAGE'));
    assert.ok(!manifest.includes('MANAGE_EXTERNAL_STORAGE'));
  });

  it('2. lms-yemen-expo/App.tsx imports expo-print, handles PRINT_HTML securely, and wraps window.print in WebView', () => {
    const expoApp = fs.readFileSync(path.resolve('lms-yemen-expo/App.tsx'), 'utf8');

    assert.ok(
      expoApp.includes("import * as Print from 'expo-print'"),
      'Expo App.tsx must import * as Print from expo-print'
    );
    assert.ok(
      expoApp.includes("case 'PRINT_HTML':"),
      'handleWebMessage must handle PRINT_HTML'
    );
    assert.ok(
      expoApp.includes('isTrustedWebMessageOrigin') &&
        expoApp.indexOf('isTrustedWebMessageOrigin', expoApp.indexOf("case 'PRINT_HTML':")) !== -1,
      'PRINT_HTML handler must validate trusted origin'
    );
    assert.ok(
      expoApp.includes('Print.printAsync'),
      'PRINT_HTML handler must call Print.printAsync'
    );

    // Interceptor checks
    assert.ok(
      expoApp.includes('window.print = function'),
      'INJECTED_COURSEVIEWER_INTERCEPTOR must safely wrap window.print'
    );
    assert.ok(
      expoApp.includes('#moe-printable-quiz') &&
        expoApp.includes('#moe-printable-plan') &&
        expoApp.includes('#moe-printable-roster') &&
        expoApp.includes('#moe-printable-cards') &&
        expoApp.includes('#moe-printable-vouchers') &&
        expoApp.includes('#moe-printable-inspection') &&
        expoApp.includes('#printable-flyer') &&
        expoApp.includes('[id^="moe-printable"]'),
      'Interceptor must check all MoE printable element selectors'
    );
    assert.ok(
      expoApp.includes('__LMS_ASSET_BASE__') && expoApp.includes('https://lms-yemen.com'),
      'Interceptor must resolve root-relative logos against __LMS_ASSET_BASE__ or https://lms-yemen.com'
    );
    assert.ok(
      expoApp.includes("type: 'PRINT_HTML'"),
      'Interceptor must post PRINT_HTML to ReactNativeWebView'
    );
  });

  it('3. mobileBridge.requestNativePrint validates HTML and posts PRINT_HTML to ReactNativeWebView', async () => {
    const posted: any[] = [];
    (globalThis as any).window = {
      ReactNativeWebView: {
        postMessage: (raw: string) => posted.push(JSON.parse(raw)),
      },
      navigator: { userAgent: 'LMSYemenApp/1.0' },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const bridge = await import('../src/lib/mobileBridge');
    assert.strictEqual(typeof bridge.requestNativePrint, 'function');

    assert.strictEqual(bridge.requestNativePrint('', 'Empty'), false);
    assert.strictEqual(bridge.requestNativePrint('   ', 'Blank'), false);

    const ok = bridge.requestNativePrint('<html><body><h1>اختبار</h1></body></html>', 'ورقة اختبار');
    assert.strictEqual(ok, true);
    assert.strictEqual(posted.length, 1);
    assert.strictEqual(posted[0].type, 'PRINT_HTML');
    assert.strictEqual(posted[0].payload.title, 'ورقة اختبار');
    assert.ok(posted[0].payload.html.includes('اختبار'));
  });

  it('4. printHelper.printMoeDocument supports Web printing with 30s afterprint cleanup and Android native PRINT_HTML with XSS escaping and asset rewriting', async () => {
    const { printMoeDocument } = await import('../src/lib/printHelper');
    assert.strictEqual(typeof printMoeDocument, 'function');

    // Mock DOM helper factory
    const createMockDoc = (isMobile: boolean) => {
      const addedClasses = new Set<string>();
      const windowListeners = new Map<string, Set<Function>>();
      let windowPrintCalled = 0;
      const posted: any[] = [];
      let removedNoPrint = false;

      const mockNoPrintNode = {
        remove: () => {
          removedNoPrint = true;
        },
      };

      const imgAttrs: Record<string, string>[] = [
        { src: '/yemen-emblem.svg' },
        { src: '/moe-yemen-logo.png' },
        { src: '/logo.png' },
      ];
      const mockImgs = imgAttrs.map((attrs) => ({
        complete: true,
        getAttribute: (k: string) => attrs[k] ?? null,
        setAttribute: (k: string, v: string) => {
          attrs[k] = v;
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      }));

      const linkAttrs: Record<string, string>[] = [{ rel: 'icon', href: '/logo.png' }];
      const mockLinks = linkAttrs.map((attrs) => ({
        getAttribute: (k: string) => attrs[k] ?? null,
        setAttribute: (k: string, v: string) => {
          attrs[k] = v;
        },
      }));

      const makeElement = (): any => ({
        id: 'moe-printable-quiz-paper',
        className: 'hidden print:block',
        style: { display: '' },
        classList: {
          remove: () => {},
          add: () => {},
        },
        outerHTML: '<div id="moe-printable-quiz-paper">ورقة اختبار <img src="https://lms-yemen.com/yemen-emblem.svg" /></div>',
        querySelectorAll: (sel: string) => {
          if (sel.includes('no-print')) return [mockNoPrintNode];
          if (sel === 'img') return mockImgs;
          if (sel === 'link') return mockLinks;
          return [];
        },
        cloneNode: () => {
          const cloned = makeElement();
          Object.defineProperty(cloned, 'outerHTML', {
            get: () =>
              `<div id="moe-printable-quiz-paper">${imgAttrs.map((a) => `<img src="${a.src}" />`).join('')}${linkAttrs.map((a) => `<link href="${a.href}" />`).join('')}</div>`,
          });
          return cloned;
        },
      });

      const el = makeElement();

      (globalThis as any).document = {
        getElementById: (id: string) => (id === 'moe-printable-quiz-paper' ? el : null),
        querySelectorAll: (sel: string) => {
          if (sel === 'style') return [{ textContent: '.custom-moe { color: #000; }' }];
          return [];
        },
        styleSheets: [],
        fonts: { ready: Promise.resolve() },
        body: {
          classList: {
            add: (c: string) => addedClasses.add(c),
            remove: (c: string) => addedClasses.delete(c),
            contains: (c: string) => addedClasses.has(c),
          },
        },
      };

      (globalThis as any).window = {
        location: {
          origin: isMobile ? 'null' : 'https://lms-yemen.com',
          protocol: isMobile ? 'file:' : 'https:',
        },
        navigator: { userAgent: isMobile ? 'LMSYemenApp/1.0' : 'Mozilla/5.0' },
        ReactNativeWebView: isMobile
          ? { postMessage: (raw: string) => posted.push(JSON.parse(raw)) }
          : undefined,
        print: () => {
          windowPrintCalled++;
        },
        addEventListener: (ev: string, fn: Function) => {
          if (!windowListeners.has(ev)) windowListeners.set(ev, new Set());
          windowListeners.get(ev)!.add(fn);
        },
        removeEventListener: (ev: string, fn: Function) => {
          windowListeners.get(ev)?.delete(fn);
        },
        dispatchEvent: (ev: { type: string }) => {
          windowListeners.get(ev.type)?.forEach((fn) => fn(ev));
        },
      };

      return {
        addedClasses,
        get windowPrintCalled() {
          return windowPrintCalled;
        },
        posted,
        get removedNoPrint() {
          return removedNoPrint;
        },
        imgAttrs,
        linkAttrs,
      };
    };

    // A) Web flow
    const webEnv = createMockDoc(false);
    let beforeCalled = false;
    const webResult = await printMoeDocument({
      elementId: 'moe-printable-quiz-paper',
      title: 'اختبار الفصل',
      bodyClass: 'printing-moe-quiz',
      onBeforePrint: () => {
        beforeCalled = true;
      },
    });
    assert.strictEqual(webResult, true);
    assert.strictEqual(beforeCalled, true);
    assert.strictEqual(webEnv.windowPrintCalled, 1);
    assert.strictEqual(webEnv.addedClasses.has('printing-moe-quiz'), true, 'Body class must remain until afterprint (no 1s premature removal)');
    (globalThis as any).window.dispatchEvent({ type: 'afterprint' });
    assert.strictEqual(webEnv.addedClasses.has('printing-moe-quiz'), false, 'afterprint must clean up bodyClass');

    // B) Native Android WebView flow
    const nativeEnv = createMockDoc(true);
    const nativeResult = await printMoeDocument({
      elementId: 'moe-printable-quiz-paper',
      title: 'اختبار <script>alert("xss")</script>',
      bodyClass: 'printing-moe-quiz',
    });
    assert.strictEqual(nativeResult, true);
    assert.strictEqual(nativeEnv.windowPrintCalled, 0);
    assert.strictEqual(nativeEnv.removedNoPrint, true, '.no-print elements must be stripped in native HTML');
    assert.strictEqual(nativeEnv.posted.length, 1);
    assert.strictEqual(nativeEnv.posted[0].type, 'PRINT_HTML');

    const html: string = nativeEnv.posted[0].payload.html;
    assert.ok(html.includes('@page') && html.includes('A4 portrait') && html.includes('6mm 8mm'));
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(!html.includes('<script>alert("xss")</script>'), 'Title must be HTML-escaped against XSS');
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(html.includes('https://lms-yemen.com/yemen-emblem.svg'), 'Root-relative assets must resolve to https://lms-yemen.com');
    assert.ok(html.includes('https://lms-yemen.com/moe-yemen-logo.png'));
    assert.ok(html.includes('https://lms-yemen.com/logo.png'));
    assert.ok(!html.includes('file:///'), 'Must never emit broken file:/// asset URLs');

    // C) Missing element returns false cleanly
    const missingResult = await printMoeDocument({
      elementId: 'non-existent-moe-element',
      title: 'Missing',
    });
    assert.strictEqual(missingResult, false);
  });

  it('5. teacherService interfaces and MoE printable templates implement school_name, exam_type, teaching_mode, toSafeAssetUrl, and printMoeDocument', () => {
    const teacherSvc = fs.readFileSync(path.resolve('src/services/teacherService.ts'), 'utf8');
    assert.ok(teacherSvc.includes('exam_type?: string;'), 'TeacherQuiz must have optional exam_type');
    assert.ok(
      teacherSvc.includes("teaching_mode?: 'lms_yemen' | 'traditional';"),
      'LessonPlan must have optional teaching_mode'
    );

    const printableFiles = [
      'src/components/TeacherDashboard/PrintableQuizPaper.tsx',
      'src/components/TeacherDashboard/PrintableLessonPlan.tsx',
      'src/components/TeacherDashboard/PrintableClassRoster.tsx',
      'src/components/TeacherDashboard/PrintableStudentCards.tsx',
      'src/components/Subscription/PrintableVouchersSheet.tsx',
      'src/components/MoeSupervision/printable/PrintableMoeInspectionReport.tsx',
    ];

    for (const relPath of printableFiles) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert.ok(
        content.includes('toSafeAssetUrl'),
        `${relPath} must use toSafeAssetUrl for logo/emblem assets`
      );
      assert.ok(
        !content.includes('src="/logo.png"') &&
          !content.includes('src="/yemen-emblem.svg"') &&
          !content.includes('src="/moe-yemen-logo.png"'),
        `${relPath} must not have raw unwrapped /logo.png, /yemen-emblem.svg, or /moe-yemen-logo.png src attributes`
      );
    }

    const quizPaper = fs.readFileSync(
      path.resolve('src/components/TeacherDashboard/PrintableQuizPaper.tsx'),
      'utf8'
    );
    assert.ok(quizPaper.includes('quiz.school_name'), 'PrintableQuizPaper must display quiz.school_name');
    assert.ok(quizPaper.includes('المدرسة الرقمية الذكية'), 'PrintableQuizPaper must fall back to المدرسة الرقمية الذكية');
    assert.ok(quizPaper.includes('exam_type'), 'PrintableQuizPaper must render quiz.exam_type');
    assert.ok(quizPaper.includes('passing_score'), 'PrintableQuizPaper must display passing_score');

    const lessonPlan = fs.readFileSync(
      path.resolve('src/components/TeacherDashboard/PrintableLessonPlan.tsx'),
      'utf8'
    );
    assert.ok(lessonPlan.includes('plan.school_name'), 'PrintableLessonPlan must display plan.school_name');
    assert.ok(
      lessonPlan.includes("plan.teaching_mode === 'traditional'") ||
        lessonPlan.includes("teaching_mode === 'traditional'"),
      'PrintableLessonPlan must handle traditional teaching_mode'
    );

    const triggerFiles = [
      'src/components/Subscription/PrintableVouchersSheet.tsx',
      'src/components/MoeSupervision/printable/PrintableMoeInspectionReport.tsx',
      'src/components/LessonActivityViewer.tsx',
      'src/components/TeacherDashboard/TeacherLessonStudio.tsx',
      'src/components/TeacherDashboard/PrintableClassRoster.tsx',
      'src/components/TeacherDashboard/PrintableStudentCards.tsx',
    ];
    for (const relPath of triggerFiles) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert.ok(
        content.includes('printMoeDocument'),
        `${relPath} must trigger printing via printMoeDocument`
      );
    }
  });
});
