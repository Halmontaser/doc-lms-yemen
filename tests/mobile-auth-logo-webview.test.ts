import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

describe('Mobile Auth Persistence, LMS Logo, Native Google Auth & WebView Health Suite', () => {
  const originalWindow = (globalThis as any).window;
  const originalLocalStorage = (globalThis as any).localStorage;

  function createMemoryStorage() {
    const store = new Map<string, string>();
    return {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      get length() {
        return store.size;
      },
      key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    };
  }

  beforeEach(() => {
    const memStorage = createMemoryStorage();
    (globalThis as any).localStorage = memStorage;
    (globalThis as any).window = {
      location: {
        protocol: 'file:',
        origin: 'file://',
        href: 'file:///android_asset/web/index.html#/auth',
      },
      navigator: { userAgent: 'Mozilla/5.0 Android LMSYemenApp/1.0' },
      addEventListener: () => {},
      removeEventListener: () => {},
      __LMS_NATIVE_PLATFORM__: 'android',
    };
  });

  afterEach(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).localStorage = originalLocalStorage;
  });

  it('1. Offline-Safe Logo Resolution: toSafeAssetUrl resolves bundled logos locally under file:// and keeps data URLs remote', async () => {
    const { toSafeAssetUrl } = await import('../src/lib/apiConfig');

    assert.strictEqual(toSafeAssetUrl('/logo.png'), './logo.png');
    assert.strictEqual(toSafeAssetUrl('/logo.svg'), './logo.svg');
    assert.strictEqual(toSafeAssetUrl('/moe-yemen-logo.png'), './moe-yemen-logo.png');
    assert.strictEqual(toSafeAssetUrl('/courses_data.csv'), 'https://lms-yemen.com/courses_data.csv');

    (globalThis as any).window.location = {
      protocol: 'https:',
      origin: 'https://lms-yemen.com',
    };
    assert.strictEqual(toSafeAssetUrl('/logo.png'), '/logo.png');
    assert.strictEqual(toSafeAssetUrl('/courses_data.csv'), '/courses_data.csv');
  });

  it('2. LMS Logo Visibility: Auth (AnimatedLogo), Authenticated Dashboard, NativeHeader & Loading Overlay all render LMS logo', () => {
    const animatedLogoSrc = fs.readFileSync('src/components/AnimatedLogo.tsx', 'utf8');
    assert.ok(animatedLogoSrc.includes('toSafeAssetUrl'), 'AnimatedLogo must use toSafeAssetUrl');
    assert.strictEqual(animatedLogoSrc.includes('src="/logo.png"'), false, 'AnimatedLogo must not hardcode root /logo.png');

    const dashboardSrc = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');
    assert.ok(dashboardSrc.includes("toSafeAssetUrl('/logo.svg')"), 'Dashboard sidebar must use toSafeAssetUrl for logo.svg');
    assert.ok(dashboardSrc.includes("toSafeAssetUrl('/logo.png')"), 'Dashboard authenticated header must display LMS logo.png');

    const nativeHeaderSrc = fs.readFileSync('lms-yemen-expo/components/NativeHeader.tsx', 'utf8');
    assert.ok(nativeHeaderSrc.includes("require('../assets/icon.png')"), 'NativeHeader must render LMS brand logo');

    const expoAppSrc = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');
    assert.ok(expoAppSrc.includes("require('./assets/splash-anim.gif')"), 'Cold loading overlay must render transparent animated splash GIF');

    const splashGifPath = path.resolve('lms-yemen-expo/assets/splash-anim.gif');
    const publicSplashGifPath = path.resolve('public/splash-anim.gif');
    assert.ok(fs.existsSync(splashGifPath), 'lms-yemen-expo/assets/splash-anim.gif must exist');
    assert.ok(fs.existsSync(publicSplashGifPath), 'public/splash-anim.gif must exist');
    assert.ok(fs.statSync(splashGifPath).size < 500 * 1024, 'splash-anim.gif must stay lean (< 500 KB)');

    const indexHtmlSrc = fs.readFileSync('index.html', 'utf8');
    assert.ok(indexHtmlSrc.includes('splash-anim.gif'), 'index.html preloader must render splash-anim.gif');
    assert.ok(indexHtmlSrc.includes('__LMS_DISMISS_SPLASH__'), 'index.html must expose idempotent __LMS_DISMISS_SPLASH__ helper');
    assert.ok(indexHtmlSrc.includes('ReactNativeWebView'), 'index.html must suppress duplicate HTML splash inside Expo WebView');
  });

  it('3. Remembered Accounts & Zero Re-Typing: persists max 3 accounts without plaintext passwords', async () => {
    const {
      saveRememberedAccount,
      getRememberedAccounts,
      removeRememberedAccount,
      saveSignupDraft,
      loadSignupDraft,
      clearSignupDraft,
    } = await import('../src/lib/rememberedAccounts');

    saveRememberedAccount({ identifier: '771234567', fullName: 'ولي أمر', role: 'parent', lastProvider: 'password' }, false);
    saveRememberedAccount({ identifier: 'student@gmail.com', fullName: 'طالب مجتهد', role: 'student', lastProvider: 'google' }, false);
    saveRememberedAccount({ identifier: 'teacher@lms.com', fullName: 'أستاذ حسام', role: 'teacher', lastProvider: 'password' }, false);
    saveRememberedAccount({ identifier: 'extra@lms.com', fullName: 'حساب رابع', role: 'student', lastProvider: 'password' }, false);

    const accounts = getRememberedAccounts();
    assert.strictEqual(accounts.length, 3, 'Must cap remembered accounts at 3');
    const serialized = JSON.stringify(accounts);
    assert.strictEqual(serialized.toLowerCase().includes('password":'), false, 'Must never store password fields');

    const afterRemove = removeRememberedAccount('extra@lms.com');
    assert.strictEqual(afterRemove.length, 2);

    saveSignupDraft({ fullName: 'أحمد صالح', role: 'student', studentGrade: '11' });
    const draft = loadSignupDraft();
    assert.strictEqual(draft?.fullName, 'أحمد صالح');
    assert.strictEqual(draft?.studentGrade, '11');
    clearSignupDraft();
    assert.strictEqual(loadSignupDraft(), null);
  });

  it('4. Native Auth Persistence & Google Sign-In Bridge: wires SecureStore, signInWithIdToken, Custom Tabs fallback & iOS 4.8 gate', () => {
    const authPageSrc = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');
    assert.ok(authPageSrc.includes("getMobilePlatform() === 'android'"), 'Google login must enable on Android and stay hidden on iOS (Apple 4.8)');
    assert.ok(authPageSrc.includes('requestNativeGoogleSignIn'), 'AuthPage must invoke native Google Sign-In on Android');
    assert.ok(authPageSrc.includes('signInWithIdToken'), 'AuthPage must exchange native Google idToken with Supabase');
    assert.ok(authPageSrc.includes('exchangeCodeForSession'), 'AuthPage must support Custom Tabs PKCE fallback code exchange');
    assert.ok(authPageSrc.includes('autoComplete="username"'), 'AuthPage must enable Android Autofill username');
    assert.ok(authPageSrc.includes('autoComplete="current-password"'), 'AuthPage must enable Android Autofill password');

    const authContextSrc = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');
    assert.ok(authContextSrc.includes('NATIVE_AUTH_RESTORE'), 'AuthContext must restore session tokens from native SecureStore');
    assert.ok(authContextSrc.includes('syncAuthSessionToNative'), 'AuthContext must mirror active session to native SecureStore');
    assert.ok(authContextSrc.includes('clearNativeAuthSession'), 'AuthContext must clear native SecureStore on explicit signOut');

    const nativeAuthSrc = fs.readFileSync('lms-yemen-expo/services/nativeAuthStorage.ts', 'utf8');
    assert.ok(nativeAuthSrc.includes('expo-secure-store'), 'Native auth tokens must use Android Keystore-backed SecureStore');
    assert.strictEqual(nativeAuthSrc.toLowerCase().includes('password:'), false, 'Native storage must not store plaintext passwords');
  });

  it('5. Android System WebView Version Check & Google Play Policy Compliance', async () => {
    const kotlinModPath = path.resolve('lms-yemen-expo/android/app/src/main/java/com/lmsyemen/expo/WebViewCheckerModule.kt');
    const kotlinPkgPath = path.resolve('lms-yemen-expo/android/app/src/main/java/com/lmsyemen/expo/WebViewCheckerPackage.kt');
    assert.ok(fs.existsSync(kotlinModPath), 'WebViewCheckerModule.kt must exist');
    assert.ok(fs.existsSync(kotlinPkgPath), 'WebViewCheckerPackage.kt must exist');

    const kotlinSrc = fs.readFileSync(kotlinModPath, 'utf8');
    assert.ok(kotlinSrc.includes('WebViewCompat.getCurrentWebViewPackage'), 'Must inspect current Android System WebView via WebViewCompat');
    assert.ok(kotlinSrc.includes('MIN_REQUIRED_WEBVIEW_MAJOR = 105'));

    const mainAppKt = fs.readFileSync('lms-yemen-expo/android/app/src/main/java/com/lmsyemen/expo/MainApplication.kt', 'utf8');
    assert.ok(mainAppKt.includes('WebViewCheckerPackage()'), 'MainApplication.kt must register WebViewCheckerPackage');

    const manifest = fs.readFileSync('lms-yemen-expo/android/app/src/main/AndroidManifest.xml', 'utf8');
    assert.ok(manifest.includes('com.google.android.webview'), 'Manifest <queries> must allow querying Android System WebView');
    assert.ok(!manifest.includes('REQUEST_INSTALL_PACKAGES'), 'Must NOT request REQUEST_INSTALL_PACKAGES (Google Play violation)');

    const webViewHealthSrc = fs.readFileSync('lms-yemen-expo/services/webViewHealth.ts', 'utf8');
    assert.ok(webViewHealthSrc.includes('market://details?id=com.google.android.webview'), 'Must link to Google Play for WebView update');

    const expoAppSrc = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');
    assert.ok(expoAppSrc.includes('showWebViewUpdateModal'), 'Expo App.tsx must show WebView update modal when outdated');
    assert.ok(expoAppSrc.includes('المتابعة على أي حال'), 'WebView update modal must be dismissible for Play review & non-GMS safety');
    assert.ok(expoAppSrc.includes("isTrustedWebMessageOrigin(event?.nativeEvent?.url)"), 'Auth/Google bridge must validate WebView message origin');
    const guard = await import('../lms-yemen-expo/externalUrlGuard');
    assert.strictEqual(
      guard.shouldRouteOutOfWebView('https://play.google.com/store/apps/details?id=com.google.android.webview', true),
      'external',
      'Play Store URLs must open native Play Store externally via externalUrlGuard'
    );

    const bottomTabsSrc = fs.readFileSync('lms-yemen-expo/components/NativeBottomTabs.tsx', 'utf8');
    assert.ok(bottomTabsSrc.includes('useSafeAreaInsets'), 'NativeBottomTabs must respect Android 15/16 Edge-to-Edge bottom inset');

    const downloadPageSrc = fs.readFileSync('src/pages/DownloadAppPage.tsx', 'utf8');
    const authPageSrcForDownload = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');
    assert.ok(downloadPageSrc.includes('https://play.google.com/store/apps/details?id=com.google.android.webview'), 'Download page must check/guide Android System WebView update before install');
    assert.ok(downloadPageSrc.includes('PLAY_STORE_URL'), 'Download page must reference official production PLAY_STORE_URL');
    assert.ok(!downloadPageSrc.includes('Google Play & APK') && !downloadPageSrc.includes('حزمة التثبيت المباشرة'), 'Download page must remove standalone APK sideloading copy');
    assert.ok(!authPageSrcForDownload.includes('تحميل التطبيق (APK)'), 'AuthPage footer must advertise Google Play instead of APK');
  });
});
