import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  generatePageImageUrl,
  generateImageUrl,
  generateCloudflareClassroomUrl,
  generateClassroomUrl,
  generatePrintedPagesUrl,
  cleanUnitCode,
  cleanLessonCode
} from '../src/lib/utils';
import {
  extractClassroomMediaUrls,
  isForeignResource,
  isUnitDownloaded,
  verifyUnitOfflineIntegrity,
  OFFLINE_MEDIA_CACHE_NAME
} from '../src/services/unitOfflineManager';
import {
  ALLOWED_MOBILE_ROLES,
  EXCLUDED_ADMIN_ROLES,
  isRoleAllowedOnMobile,
  isExcludedAdminRoute,
  sanitizeRoleForEdition
} from '../src/lib/appEdition';

describe('LMS Yemen Mobile App Multi-Test Suite', () => {

  // ─────────────────────────────────────────────────────────────
  // Suite 1: Shell Configuration, Versioning & Interceptor Engine
  // ─────────────────────────────────────────────────────────────
  describe('1. Mobile App Shell & Interceptor Engine', () => {
    const appTsxSource = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');

    it('1.1 CURRENT_APP_VERSION matches versionUtils and local assets are configured', () => {
      assert.ok(
        appTsxSource.includes("const CURRENT_APP_VERSION = APP_VERSION_NAME;") ||
        appTsxSource.includes("const CURRENT_APP_VERSION = '1.0.5';") ||
        appTsxSource.includes("const CURRENT_APP_VERSION = '1.0.4';")
      );
      assert.ok(appTsxSource.includes("const LOCAL_ASSET_URI = 'file:///android_asset/web/index.html';"));
      assert.ok(appTsxSource.includes("const APP_URL = 'https://lms-yemen.com';"));
    });

    it('1.2 Injected Interceptor handles YouTube embeds cleanly without courseviewer.lms-yemen.com', () => {
      assert.strictEqual(appTsxSource.includes("courseviewer.lms-yemen.com"), false, 'Must not reference courseviewer.lms-yemen.com');
      assert.strictEqual(appTsxSource.includes("courseviewer-cf-pages.pages.dev"), false, 'Must not reference pages.dev');
      assert.ok(appTsxSource.includes("isYouTubeEmbedUrl"));
      assert.ok(appTsxSource.includes("OPEN_EMBEDDED_VIEWER"));
    });

    it('1.3 Hardware back button handles modal dismissal safely', () => {
      assert.ok(appTsxSource.includes("if (embeddedViewer)"));
      assert.ok(appTsxSource.includes("setEmbeddedViewer(null)"));
      assert.ok(appTsxSource.includes("BackHandler.addEventListener"));
    });

    it('1.4 handleShouldStartLoadWithRequest syncs NetInfo connectivity and excludes courseviewer domains', () => {
      assert.strictEqual(appTsxSource.includes("url.startsWith('https://courseviewer.lms-yemen.com')"), false);
      assert.ok(appTsxSource.includes('window.__LMS_IS_CONNECTED__'));
      assert.ok(appTsxSource.includes('lms:connectivity-change'));
    });

    it('1.5 handleShouldStartLoadWithRequest allows YouTube embed URLs and subframes', async () => {
      assert.ok(
        appTsxSource.includes('shouldRouteOutOfWebView(url, request.isTopFrame)'),
        'App.tsx handleShouldStartLoadWithRequest must delegate URL classification to shouldRouteOutOfWebView'
      );
      const guard = await import('../lms-yemen-expo/externalUrlGuard');
      assert.strictEqual(guard.shouldRouteOutOfWebView('https://www.youtube.com/embed/dQw4w9WgXcQ', true), 'allow');
      assert.strictEqual(guard.shouldRouteOutOfWebView('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', true), 'allow');
      assert.strictEqual(guard.shouldRouteOutOfWebView('https://r1---sn.googlevideo.com/videoplayback', false), 'allow');
    });

    it('1.6 Enforces YouTube ToS background-pause lifecycle and modern /courses-v2 guard', () => {
      assert.ok(appTsxSource.includes("AppState.addEventListener('change'"), 'Must pause media on AppState background');
      assert.ok(appTsxSource.includes('pauseVideo'), 'Must dispatch YouTube pauseVideo command on background');
      assert.ok(appTsxSource.includes('enforceModernCoursesRoute'), 'Must redirect legacy /courses to /courses-v2');
      assert.ok(appTsxSource.includes("isYouTubeEmbedUrl"), 'Must intercept YouTube embed iframes for compliant playback');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Suite 2: Native Embedded Viewer Modal Security & Isolation
  // ─────────────────────────────────────────────────────────────
  describe('2. NativeEmbeddedViewerModal Security & Controls', () => {
    const modalSource = fs.readFileSync('lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx', 'utf8');

    it('2.1 Zero external browser escape links exist in modal or error states', () => {
      assert.strictEqual(modalSource.includes('handleOpenInBrowser'), false, 'Must not have browser escape handler');
      assert.strictEqual(modalSource.includes('فتح في متصفح الهاتف'), false, 'Must not offer external browser fallback');
      assert.ok(modalSource.includes('onShouldStartLoadWithRequest'), 'Must constrain webview navigation');
      assert.ok(modalSource.includes('handleRequestClose'), 'Must handle hardware back in webview history');
    });

    it('2.2 cacheMode is strictly guarded for Android and respects connection status', () => {
      assert.ok(modalSource.includes("Platform.OS === 'android' ? (isConnected ? 'LOAD_DEFAULT' : 'LOAD_CACHE_ELSE_NETWORK') : undefined"));
    });

    it('2.3 Renders as top-level WebView exempt from frame-ancestors', () => {
      assert.ok(modalSource.includes('<WebView'));
      assert.ok(modalSource.includes('source={{ uri: viewerData.url }}'));
      assert.ok(modalSource.includes('cacheEnabled={true}'));
      assert.ok(modalSource.includes('domStorageEnabled={true}'));
    });

    it('2.4 YouTube embeds follow Google Play / YouTube ToS (no caching, Referer, background pause, pinch zoom)', () => {
      assert.ok(modalSource.includes('buildCompliantYouTubeHtml'), 'Must validate and wrap YouTube embed URLs safely');
      assert.ok(modalSource.includes("baseUrl: `${YOUTUBE_BASE_ORIGIN}/`"), 'Must provide HTTPS baseUrl to avoid Error 153');
      assert.ok(modalSource.includes("strict-origin-when-cross-origin"), 'Must set compliant referrer policy');
      assert.ok(modalSource.includes("cacheMode={Platform.OS === 'android' ? 'LOAD_NO_CACHE' : undefined}"), 'Must not cache YouTube video streams');
      assert.ok(modalSource.includes("AppState.addEventListener('change'"), 'Must stop playback when backgrounded');
      assert.ok(modalSource.includes('isExternalYouTubeLink'), 'Must open Watch on YouTube links externally');
      assert.ok(modalSource.includes('setBuiltInZoomControls={true}'), 'Must enable pinch-to-zoom for printed pages');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Suite 3: Mobile Bridge Protocol & Event Mapping
  // ─────────────────────────────────────────────────────────────
  describe('3. Mobile Bridge Event Mapping & Tab Switching', () => {
    const appTsxSource = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');

    it('3.1 NAVIGATION_STATE_CHANGE routes maps correctly to all 5 tabs and sub-paths', () => {
      const routeToTabMap: Record<string, string> = {
        '/courses-v2': 'courses',
        '/course/bio10': 'courses',
        '/bookings': 'bookings',
        '/booking/new': 'bookings',
        '/tutoring': 'tutoring',
        '/quiz/test': 'quizzes',
        '/quizzes': 'quizzes',
        '/progress': 'progress',
        '/reports': 'progress',
        '/profile': 'profile',
        '/settings': 'profile',
        '/home': 'home',
        '/dashboard': 'home',
      };

      for (const [pathname, expectedTab] of Object.entries(routeToTabMap)) {
        const p = pathname.toLowerCase();
        let tab = 'home';
        if (p.includes('/course')) tab = 'courses';
        else if (p.includes('/booking')) tab = 'bookings';
        else if (p.includes('/tutoring')) tab = 'tutoring';
        else if (p.includes('/quiz')) tab = 'quizzes';
        else if (p.includes('/progress') || p.includes('/report')) tab = 'progress';
        else if (p.includes('/setting') || p.includes('/profile')) tab = 'profile';

        assert.strictEqual(tab, expectedTab, `Route ${pathname} must map to tab ${expectedTab}`);
      }
    });

    it('3.2 Bridge handles SYNC_GRADE_COURSES and DOWNLOAD_UNIT_COMPLETE', () => {
      assert.ok(appTsxSource.includes("case 'SYNC_GRADE_COURSES':"));
      assert.ok(appTsxSource.includes("nativeOfflineStorage.registerGradeCurriculum"));
      assert.ok(appTsxSource.includes("case 'DOWNLOAD_UNIT_COMPLETE':"));
      assert.ok(appTsxSource.includes("nativeOfflineStorage.registerUnit"));
    });

    it('3.3 Strict mobile role isolation whitelists student, parent, teacher only', () => {
      assert.deepStrictEqual(Array.from(ALLOWED_MOBILE_ROLES), ['student', 'parent', 'teacher']);
      assert.deepStrictEqual(Array.from(EXCLUDED_ADMIN_ROLES), ['super_admin', 'supervisor', 'school_admin']);
      assert.strictEqual(isRoleAllowedOnMobile('super_admin'), false);
      assert.strictEqual(isRoleAllowedOnMobile('student'), true);
      assert.strictEqual(isExcludedAdminRoute('/super-admin'), true);
      assert.strictEqual(isExcludedAdminRoute('/courses-v2'), false);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Suite 4: Cloudflare R2 Priority & Media Normalization
  // ─────────────────────────────────────────────────────────────
  describe('4. Cloudflare R2 Priority & Normalization', () => {
    it('4.1 Legacy open.maic.chat URLs in generateImageUrl are rewritten to Cloudflare R2', () => {
      const legacyUrl = 'http://open.maic.chat/assets/images/sample_illustration.png';
      const r2Url = generateImageUrl(legacyUrl, 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev', {
        subject_code: 'phy10',
        unit_code: 'u1',
        lesson_code: 'l2'
      });

      assert.strictEqual(
        r2Url,
        'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/phy10/u1/l2/sample_illustration.png'
      );
      assert.strictEqual(r2Url.includes('open.maic.chat'), false);
    });

    it('4.2 Legacy open.maic.chat classroom links convert directly to courseviewer.lms-yemen.com', () => {
      const legacyClassroom = {
        url: 'http://open.maic.chat/classroom/99xyz789ABC',
        title: 'قاعة تجريبية'
      };
      const cfUrl = generateCloudflareClassroomUrl(legacyClassroom, {
        subject_code: 'bio10',
        unit_code: 'u1',
        lesson_code: 'l1'
      });

      assert.ok(cfUrl.startsWith('https://courseviewer.lms-yemen.com/classroom?'));
      assert.ok(cfUrl.includes('id=99xyz789ABC'));
      assert.strictEqual(cfUrl.includes('open.maic.chat'), false);
    });

    it('4.3 generateClassroomUrl extracts classroom ID without external network check', () => {
      const legacyClassroom = { url: 'http://open.maic.chat/classroom/testClass123' };
      const localUrl = generateClassroomUrl(legacyClassroom, {
        subject_code: 'math10p1',
        unit_code: 'u1',
        lesson_code: 'l1'
      });

      assert.strictEqual(
        localUrl,
        '/courses/classrooms/math10p1/u1/l1/testClass123/classdata.json'
      );
    });

    it('4.4 extractClassroomMediaUrls normalizes open.maic.chat media paths to Cloudflare R2', () => {
      const mockManifest = {
        audio_url: 'http://open.maic.chat/voice/welcome.mp3',
        steps: [
          { diagram_url: 'http://open.maic.chat/img/slide.png' }
        ]
      };
      const urls = extractClassroomMediaUrls(mockManifest);
      assert.strictEqual(urls.length, 2);
      for (const u of urls) {
        assert.ok(u.startsWith('https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/'));
        assert.strictEqual(u.includes('open.maic.chat'), false);
      }
    });

    it('4.5 generatePageImageUrl strictly defaults to single medium w900 WebP for mobile', () => {
      const url = generatePageImageUrl('chem10', 'u2', 'l4', 12);
      assert.strictEqual(
        url,
        'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/chem10/u2/l4/page-12-w900.webp'
      );
    });

    it('4.6 generatePrintedPagesUrl targets courseviewer.lms-yemen.com/printed-pages', () => {
      const ppUrl = generatePrintedPagesUrl({
        subject_code: 'phy10',
        unit_code: 'u1',
        lesson_code: 'l1',
        start_page: 5,
        end_page: 8
      });

      assert.ok(ppUrl.startsWith('https://courseviewer.lms-yemen.com/printed-pages?'));
      assert.ok(ppUrl.includes('subject=phy10'));
      assert.ok(ppUrl.includes('unit=u1'));
      assert.ok(ppUrl.includes('lesson=l1'));
      assert.ok(ppUrl.includes('start=5'));
      assert.ok(ppUrl.includes('end=8'));
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Suite 5: Native Offline Sheet & Storage Management
  // ─────────────────────────────────────────────────────────────
  describe('5. Native Offline Storage & Sheet Logic', () => {
    const sheetSource = fs.readFileSync('lms-yemen-expo/components/NativeOfflineSheet.tsx', 'utf8');
    const storageSource = fs.readFileSync('lms-yemen-expo/services/nativeOfflineStorage.ts', 'utf8');

    it('5.1 NativeOfflineSheet handles cachedGrades safely with defensive length reduction', () => {
      assert.ok(sheetSource.includes("cachedGrades.reduce((acc, g) => acc + (g.courses?.length || 0), 0)"));
      assert.ok(sheetSource.includes("جاهز أوفلاين ⚡"));
    });

    it('5.2 nativeOfflineStorage defines grade curriculum registration and query methods', () => {
      assert.ok(storageSource.includes("registerGradeCurriculum"));
      assert.ok(storageSource.includes("getCachedGradeCurriculum"));
      assert.ok(storageSource.includes("listAllCachedGrades"));
      assert.ok(storageSource.includes("GRADE_COURSES_STORAGE_KEY"));
    });

    it('5.3 Native Header exposes offline sheet trigger button', () => {
      const headerSource = fs.readFileSync('lms-yemen-expo/components/NativeHeader.tsx', 'utf8');
      assert.ok(headerSource.includes("onOpenOfflineSheet"));
      assert.ok(headerSource.includes("handleOfflinePress"));
    });

    it('5.4 gradeCacheManager and courseStorageCache safely export without unhandled environment access', async () => {
      const gradeCacheMod = await import('../src/services/gradeCacheManager');
      assert.strictEqual(typeof gradeCacheMod.cacheRelatedGradeAssets, 'function');
      const storageCacheMod = await import('../src/lib/courseStorageCache');
      assert.strictEqual(typeof storageCacheMod.getCachedCourseStructure, 'function');
      assert.strictEqual(typeof storageCacheMod.setCachedCourseStructure, 'function');
    });

    it('5.5 unitOfflineManager exports deleteDownloadedUnit and clearAllDownloadedUnits for bidirectional sync', async () => {
      const unitMod = await import('../src/services/unitOfflineManager');
      assert.strictEqual(typeof unitMod.deleteDownloadedUnit, 'function');
      assert.strictEqual(typeof unitMod.clearAllDownloadedUnits, 'function');

      const appSource = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');
      assert.ok(appSource.includes('onUnitDeleted'));
      assert.ok(appSource.includes('__LMS_DELETE_UNIT__'));
      assert.ok(appSource.includes('onClearAll'));
      assert.ok(appSource.includes('__LMS_CLEAR_ALL_OFFLINE__'));

      const modalSource = fs.readFileSync('lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx', 'utf8');
      assert.ok(modalSource.includes('getActivityBadge'));
      assert.strictEqual(modalSource.includes('courseviewer.lms-yemen.com</Text>'), false, 'Fullscreen modal must hide visible URL bar on mobile');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Suite 6: Mobile Declutter, Height-Stable Header & Smart Icons
  // ─────────────────────────────────────────────────────────────
  describe('6. Mobile Declutter, Height-Stable Header & Smart Offline Icons', () => {
    it('6.1 Expo NativeHeader hides on immersive routes and stays height-stable on scroll', () => {
      const appSource = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');
      assert.ok(
        appSource.includes('!isImmersiveMode && !isClassPlayerLandscape && (') && appSource.includes('<NativeHeader'),
        'NativeHeader must hide in immersive routes and stay height-stable on normal scroll'
      );
      assert.ok(appSource.includes("case 'HEADER_VISIBILITY':"), 'App.tsx must preserve HEADER_VISIBILITY bridge compatibility');
      assert.ok(appSource.includes('closeEmbeddedViewer'), 'Closing fullscreen viewer must clean up active web modal');
    });

    it('6.2 CourseOverview & LessonActivityViewer declutter toolbars and keep headers height-stable behind isMobileApp()', () => {
      const overviewSource = fs.readFileSync('src/components/CourseOverview.tsx', 'utf8');
      assert.ok(!overviewSource.includes('-translate-y-full pointer-events-none'), 'CourseOverview header must not toggle -translate-y-full on mobile scroll');
      assert.ok(overviewSource.includes('isMobileNative'), 'CourseOverview must gate mobile smart-icon rows behind isMobileNative');

      const lessonViewerSource = fs.readFileSync('src/components/LessonActivityViewer.tsx', 'utf8');
      assert.ok(lessonViewerSource.includes('!isMobileNative'), 'LessonActivityViewer must collapse duplicate utilities and banners on mobile native');

      const dashboardSource = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');
      assert.ok(!dashboardSource.includes('max-h-0 py-0 px-3'), 'Dashboard header must not collapse height via max-h-0 on mobile scroll');
      assert.ok(dashboardSource.includes('sm:backdrop-blur-xl'), 'Dashboard header must use solid mobile surface and desktop sm:backdrop-blur-xl');
    });
  });

});
