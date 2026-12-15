import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { isMobileApp, notifyImmersiveMode } from '../src/lib/mobileBridge';

const rootDir = process.cwd();

describe('Mobile Interface Enhancement, Duplicate Bottom Bar Removal & Inline Player', () => {

  // =========================================================================
  // 1. isMobileApp Detection Invariants
  // =========================================================================
  it('1. isMobileApp detects React Native WebView and LMSYemenApp user agent', () => {
    const originalWindow = globalThis.window;

    try {
      // Case A: Standard Browser (not mobile container)
      (globalThis as any).window = {
        navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
      };
      assert.strictEqual(isMobileApp(), false, 'Standard browser should not be detected as native mobile app');

      // Case B: Injected window.ReactNativeWebView object present
      (globalThis as any).window = {
        ReactNativeWebView: { postMessage: () => {} },
        navigator: { userAgent: 'Mozilla/5.0' },
      };
      assert.strictEqual(isMobileApp(), true, 'ReactNativeWebView should be detected as native mobile app');

      // Case C: LMSYemenApp UserAgent token present
      (globalThis as any).window = {
        navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) LMSYemenApp/1.0' },
      };
      assert.strictEqual(isMobileApp(), true, 'LMSYemenApp user agent should be detected as native mobile app');
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  // =========================================================================
  // 2. Web Bottom Bar Suppression Logic
  // =========================================================================
  it('2. Dashboard suppresses duplicate bottom nav and adopts lean padding in native app', () => {
    const dashboardSource = fs.readFileSync(
      path.resolve(rootDir, 'src/pages/Dashboard.tsx'),
      'utf-8'
    );

    // Verifies isMobileApp is imported and checked
    assert.ok(
      dashboardSource.includes('isInsideNativeApp = isMobileApp()'),
      'Dashboard.tsx must check isInsideNativeApp via isMobileApp()'
    );

    // Verifies shouldHideBottomNav includes isInsideNativeApp
    assert.ok(
      dashboardSource.includes('shouldHideBottomNav = isLearningMode || isStudioOrExamMode || isInsideNativeApp'),
      'shouldHideBottomNav must suppress web bottom nav when inside native app'
    );

    // Verifies {!shouldHideBottomNav && is applied to mobile bottom nav container
    assert.ok(
      dashboardSource.includes('{!shouldHideBottomNav && ('),
      'Mobile Bottom Navigation container must be gated by !shouldHideBottomNav'
    );

    // Verifies dynamic padding (pb-8 when native, pb-28 when regular mobile browser)
    assert.ok(
      dashboardSource.includes('isInsideNativeApp ? "pb-8" : "pb-28"'),
      'Dashboard content padding must use lean pb-8 in native app to eliminate blank dead-space'
    );
  });

  // =========================================================================
  // 3. Native Embedded CourseViewer & Compliant YouTube Interceptor
  // =========================================================================
  it('3. Expo App intercepts CourseViewer and YouTube embed iframes cleanly into NativeEmbeddedViewerModal', () => {
    const expoAppSource = fs.readFileSync(
      path.resolve(rootDir, 'lms-yemen-expo/App.tsx'),
      'utf-8'
    );

    // Must expose native container flag and intercept CourseViewer/YouTube iframes safely
    assert.ok(
      expoAppSource.includes('window.__LMS_NATIVE_CONTAINER__ = true'),
      'Expo App must expose native container flag'
    );
    assert.ok(
      expoAppSource.includes('function isYouTubeEmbedUrl(url)'),
      'Expo App must detect compliant YouTube embed iframes'
    );
    assert.ok(
      expoAppSource.includes('interceptIframe'),
      'Expo App must intercept embedded viewer iframes into NativeEmbeddedViewerModal'
    );
    assert.ok(
      expoAppSource.includes('OPEN_EMBEDDED_VIEWER'),
      'Expo App must open NativeEmbeddedViewerModal via OPEN_EMBEDDED_VIEWER message'
    );
  });

  // =========================================================================
  // 4. Immersive Full-Screen Learning Mode in Expo Shell
  // =========================================================================
  it('4. Expo App manages isImmersiveMode and hides NativeBottomTabs during activities', () => {
    const expoAppSource = fs.readFileSync(
      path.resolve(rootDir, 'lms-yemen-expo/App.tsx'),
      'utf-8'
    );

    // State declaration
    assert.ok(
      expoAppSource.includes('const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false)'),
      'Expo App must track isImmersiveMode'
    );

    // Message handler for explicit SET_IMMERSIVE_MODE
    assert.ok(
      expoAppSource.includes("case 'SET_IMMERSIVE_MODE':"),
      'Expo App must handle SET_IMMERSIVE_MODE from Web App'
    );

    // Conditional rendering of NativeBottomTabs
    assert.ok(
      expoAppSource.includes('{!isImmersiveMode && !isClassPlayerLandscape && !isAuthRoute && ('),
      'NativeBottomTabs must be hidden when isImmersiveMode is true'
    );

    // Auto-detection of immersive URLs
    assert.ok(
      expoAppSource.includes("p.includes('/classroom') ||"),
      'Must detect classroom routes as immersive'
    );
  });

  // =========================================================================
  // 5. NativeBottomTabs Route Alignment
  // =========================================================================
  it('5. NativeBottomTabs routes match LMS Yemen application endpoints', () => {
    const tabsSource = fs.readFileSync(
      path.resolve(rootDir, 'lms-yemen-expo/components/NativeBottomTabs.tsx'),
      'utf-8'
    );

    // Student tabs
    assert.ok(tabsSource.includes("{ key: 'home', label: 'الرئيسية', icon: '🏠', route: '/' }"));
    assert.ok(tabsSource.includes("{ key: 'courses', label: 'المناهج', icon: '📚', route: '/courses-v2' }"));
    assert.ok(tabsSource.includes("{ key: 'progress', label: 'إنجازاتي', icon: '🏆', route: '/progress' }"));
    assert.ok(tabsSource.includes("{ key: 'profile', label: 'حسابي', icon: '👤', route: '/settings' }"));

    // Teacher tabs
    assert.ok(tabsSource.includes("{ key: 'courses', label: 'المقررات', icon: '📚', route: '/teacher-dashboard?tab=courses' }"));
    assert.ok(tabsSource.includes("{ key: 'classes', label: 'الفصول', icon: '🏫', route: '/teacher-dashboard?tab=classes' }"));
    assert.ok(tabsSource.includes("{ key: 'quizzes', label: 'الاختبارات', icon: '📝', route: '/teacher-dashboard?tab=quiz-studio' }"));

    // Parent tabs
    assert.ok(tabsSource.includes("{ key: 'overview', label: 'لوحة الأبناء', icon: '👨‍👩‍👧‍👦', route: '/dashboard' }"));
    assert.ok(tabsSource.includes("{ key: 'vouchers', label: 'الكوبونات', icon: '🎟️', route: '/vouchers' }"));
    assert.ok(tabsSource.includes("{ key: 'settings', label: 'الإعدادات', icon: '⚙️', route: '/settings' }"));
  });

  // =========================================================================
  // 6. Mobile Bridge PostMessage Dispatcher
  // =========================================================================
  it('6. notifyImmersiveMode dispatches SET_IMMERSIVE_MODE message to native shell', () => {
    let sentMessage: any = null;
    const originalWindow = globalThis.window;

    try {
      (globalThis as any).window = {
        ReactNativeWebView: {
          postMessage: (msg: string) => {
            sentMessage = JSON.parse(msg);
          },
        },
      };

      const result = notifyImmersiveMode(true);
      assert.strictEqual(result, true);
      assert.deepStrictEqual(sentMessage, {
        type: 'SET_IMMERSIVE_MODE',
        payload: { isImmersive: true },
      });
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });
});
