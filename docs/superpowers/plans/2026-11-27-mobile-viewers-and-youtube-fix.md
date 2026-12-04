# Android WebView Modernization, Viewers & YouTube Playback Implementation Plan

> **Planning Invariant:** Focus strictly and exclusively on the **Android mobile environment** (`lms-yemen-expo`, Android WebView configuration, and mobile-specific renderers).

---

## Goal Description

Resolve critical user-reported issues on the Android mobile APK:
1. **Modernize Android WebView & Eliminate Legacy Views:** Ensure the Android WebView strictly runs the modern mobile view (`/courses-v2` with `CourseViewerV2`) and never falls back or navigates to the legacy `/courses` view. Re-synchronize freshly compiled web assets into `lms-yemen-expo/android/app/src/main/assets/web` so newly installed APKs run the latest modern code.
2. **Fix Embedded YouTube Playback in Android WebView:** Stop `handleShouldStartLoadWithRequest` in `App.tsx` from intercepting and canceling `youtube.com/embed` or subframe iframe navigations with external `Linking.openURL`. Standardize player embeds on `youtube-nocookie.com` with `playsinline=1`.
3. **Restore Native Top-Level Container for Classroom & Printed Pages:** Re-enable and harden `INJECTED_COURSEVIEWER_INTERCEPTOR` and direct Web-Mobile Bridge calls (`OPEN_EMBEDDED_VIEWER`) so Cloudflare Pages activities (`courseviewer.lms-yemen.com`, OpenMAIC Classroom simulations, and interactive textbook pages) launch inside `NativeEmbeddedViewerModal` with full hardware acceleration, unrestricted WebGL, Web Audio autoplay, and gesture isolation.

---

## User Review Required

> [!IMPORTANT]
> **Strict Android-Only Scope:**
> All modifications are restricted to Android-related files (`lms-yemen-expo/App.tsx`, `lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx`, `src/lib/mobileBridge.ts`, `src/components/renderers/VideoPlayer.tsx`, `src/components/renderers/ClassroomViewer.tsx`, `src/components/renderers/PrintedPagesViewer.tsx`, and `tests/mobile-apps-multitest.test.ts`). Desktop web behavior is completely unaffected.

> [!WARNING]
> **Elimination of Legacy `/courses` on Android:**
> On Android, any attempt to navigate to `/courses` or old course views will be redirected instantly to `/courses-v2` (`CourseViewerV2`), guaranteeing that the APK never runs on the old mobile view.

---

## Open Questions

1. **Local APK Rebuild:** Once the automated tests pass (42/42) and local assets are synchronized, should we immediately trigger a local preview APK build (`npm run expo:build:apk`) for your physical testing?
2. **Audio Autoplay Gate on Android:** `mediaPlaybackRequiresUserAction={false}` and `allowsInlineMediaPlayback={true}` are configured for both WebViews to ensure OpenMAIC virtual classroom teachers talk automatically without requiring extra taps. Do you approve keeping autoplay active?

---

## Proposed Changes

### Component 1: Android WebView Shell Configuration (`lms-yemen-expo/App.tsx`)

#### [MODIFY] `lms-yemen-expo/App.tsx`
- Bump `CURRENT_APP_VERSION = '1.0.4';` to match `app.json` (Code 10).
- Reintroduce full `INJECTED_COURSEVIEWER_INTERCEPTOR` with `isCourseViewerUrl()`, MutationObserver, and responsive launcher card (`lms-mobile-embed-card`).
- Update `handleShouldStartLoadWithRequest`:
  - Allow `youtube.com/embed` and `youtube-nocookie.com/embed` to load inline.
  - Allow subframe iframe requests (`!request.isTopFrame`).
  - Intercept rogue `/courses` routes and force redirect to `/courses-v2`.

### Component 2: Native Full-Screen Container (`NativeEmbeddedViewerModal.tsx`)

#### [MODIFY] `lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx`
- Whitelist all required subframe domains in `handleShouldStartLoadWithRequest` (`*.pages.dev`, `courseviewer.lms-yemen.com`, `*.r2.dev`, `*.supabase.co`, `blob:`, `data:`).
- Configure Android WebView properties for full media and graphics performance (`androidLayerType="hardware"`, `allowsInlineMediaPlayback={true}`, `mediaPlaybackRequiresUserAction={false}`, `javaScriptCanOpenWindowsAutomatically={true}`, `mixedContentMode="always"`, `scalesPageToFit={true}`).

### Component 3: Android Renderers & Bridge (`VideoPlayer.tsx`, `ClassroomViewer.tsx`, `PrintedPagesViewer.tsx`, `mobileBridge.ts`)

#### [MODIFY] `src/lib/mobileBridge.ts`
- Export `openEmbeddedViewerInNative(url: string, title: string, activityType: 'classroom' | 'printed-pages' | 'html')`.

#### [MODIFY] `src/components/renderers/VideoPlayer.tsx`
- Update the iframe to `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0` with `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"`.

#### [MODIFY] `src/components/renderers/ClassroomViewer.tsx`
- When `isMobileApp()` is true, display an Android-optimized launcher card and offer a direct "فتح الحصة التفاعلية بشاشة كاملة" button that calls `openEmbeddedViewerInNative`.

#### [MODIFY] `src/components/renderers/PrintedPagesViewer.tsx`
- When `isMobileApp()` is true, display an Android-optimized launcher card and offer a direct "فتح صفحات الكتاب بشاشة كاملة" button calling `openEmbeddedViewerInNative`.

### Component 4: Asset Synchronization & Android Build Pipeline

#### [RUN] Web Asset Sync
- Run `npm run bundle:expo:local` to execute `npm run build:mobile` and sync fresh production assets to `lms-yemen-expo/android/app/src/main/assets/web` (< 12 MB).

---

## Verification Plan

### Automated Tests
1. `npm run test:mobile:multitest` — All 42 tests passing across all 8 suites (100% pass).
2. `npx tsx --test tests/courses-v2-routes.test.ts` — Verifies legacy `/courses` is excluded on mobile while `/courses-v2` is always permitted.
3. `cd lms-yemen-expo && npx tsc --noEmit && cd ..` — Zero TypeScript errors in React Native Expo project.
4. `npm run check` — Clean Vite and web TypeScript build.
5. `npm run bundle:expo:local` — Web assets successfully embedded into `lms-yemen-expo/android/app/src/main/assets/web` under 12 MB.

### Manual Verification
1. **YouTube in Android WebView:** Open a video lesson. Verify the YouTube video plays directly inside the lesson without opening external YouTube or browser apps.
2. **OpenMAIC Classroom on Android:** Open an interactive lesson. Verify the launcher card appears, tapping it opens `NativeEmbeddedViewerModal`, teacher audio speaks automatically, WebGL renders 3D elements, and tapping close returns to the lesson.
3. **Printed Pages on Android:** Open a textbook activity. Verify pinch-to-zoom is smooth and full screen renders correctly without zoom traps.
4. **No Legacy View:** Verify the app opens directly into `/courses-v2` with the modern dark/ambient interface.
