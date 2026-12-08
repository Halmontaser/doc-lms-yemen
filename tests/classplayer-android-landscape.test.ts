import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Android Force-Landscape ClassPlayer & Auto-Fit Slide Invariants', () => {
  it('1. mobileBridge posts SET_SCREEN_ORIENTATION landscape/unspecified cleanly with mocked ReactNativeWebView', async () => {
    const postedMessages: any[] = [];
    const handlers: Array<(ev: any) => void> = [];

    (globalThis as any).window = {
      ReactNativeWebView: {
        postMessage: (raw: string) => postedMessages.push(JSON.parse(raw)),
      },
      navigator: { userAgent: 'LMSYemenApp/1.0' },
      screen: {},
      addEventListener: (_type: string, fn: any) => handlers.push(fn),
      removeEventListener: () => {},
    };

    const {
      enterNativeLandscapeClassPlayer,
      exitNativeLandscapeClassPlayer,
      onNativeMessage,
      requestNativeOrientation,
    } = await import('../src/lib/mobileBridge');

    assert.strictEqual(requestNativeOrientation('landscape', true), true);
    await enterNativeLandscapeClassPlayer({ subject: 'bio10p1', unit: 'u1', lesson: 'l1', classroomId: 'cls-1' });
    await exitNativeLandscapeClassPlayer();

    assert.ok(
      postedMessages.some((m) => m.type === 'SET_SCREEN_ORIENTATION' && m.payload?.mode === 'landscape' && m.payload?.immersive === true),
      'Must post SET_SCREEN_ORIENTATION landscape + immersive'
    );
    assert.ok(
      postedMessages.some((m) => m.type === 'SET_SCREEN_ORIENTATION' && m.payload?.mode === 'unspecified' && m.payload?.immersive === false),
      'Must post SET_SCREEN_ORIENTATION unspecified + non-immersive on exit'
    );

    let exitTriggered = false;
    const unsub = onNativeMessage('EXIT_CLASSPLAYER', () => {
      exitTriggered = true;
    });
    assert.strictEqual(typeof unsub, 'function');
    unsub();
    assert.strictEqual(exitTriggered, false);
  });

  it('2. Android Kotlin native orientation & manifest configChanges preserve WebView state across rotation', () => {
    const kt = fs.readFileSync(
      path.resolve('lms-yemen-expo/android/app/src/main/java/com/lmsyemen/expo/WebViewCheckerModule.kt'),
      'utf8'
    );
    const manifest = fs.readFileSync(
      path.resolve('lms-yemen-expo/android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    const nativeOrientation = fs.readFileSync(
      path.resolve('lms-yemen-expo/services/nativeOrientation.ts'),
      'utf8'
    );
    const expoApp = fs.readFileSync(path.resolve('lms-yemen-expo/App.tsx'), 'utf8');

    assert.ok(kt.includes('fun setOrientation(mode: String, immersive: Boolean, promise: Promise)'));
    assert.ok(kt.includes('ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE'));
    assert.ok(kt.includes('ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED'));
    assert.ok(kt.includes('WindowInsetsControllerCompat'));
    assert.ok(manifest.includes('smallestScreenSize'), 'AndroidManifest must declare smallestScreenSize to prevent Activity restart');
    assert.ok(manifest.includes('orientation|screenSize|screenLayout'));
    assert.ok(nativeOrientation.includes('WebViewChecker'));
    assert.ok(expoApp.includes("case 'SET_SCREEN_ORIENTATION':"));
    assert.ok(expoApp.includes("postMessageToWeb('EXIT_CLASSPLAYER'"));
    assert.ok(expoApp.includes('isClassPlayerLandscape'));
  });

  it('3. ClassPlayer component, FeatureGuard /classplayer route & ClassroomViewer Android launcher are wired', () => {
    const classPlayerSrc = fs.readFileSync(path.resolve('src/components/ClassPlayer/ClassPlayer.tsx'), 'utf8');
    const classPlayerPageSrc = fs.readFileSync(path.resolve('src/pages/ClassPlayerPage.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const viewerSrc = fs.readFileSync(path.resolve('src/components/renderers/ClassroomViewer.tsx'), 'utf8');

    assert.ok(classPlayerSrc.includes('enterNativeLandscapeClassPlayer'));
    assert.ok(classPlayerSrc.includes('exitNativeLandscapeClassPlayer'));
    assert.ok(classPlayerSrc.includes("onNativeMessage('EXIT_CLASSPLAYER'"));
    assert.ok(classPlayerPageSrc.includes('FeatureGuard feature="classroom"'));
    assert.ok(classPlayerPageSrc.includes('cleanUnitCode'));
    assert.ok(classPlayerPageSrc.includes('cleanLessonCode'));
    assert.ok(appSrc.includes('/classplayer/:courseSlug/:unitCode/:lessonCode/:classroomId?'));
    assert.ok(viewerSrc.includes('ClassPlayer'));
    assert.ok(viewerSrc.includes("getMobilePlatform() !== 'android'"));
  });

  it('4. SlideScene, SceneRenderer, OpenMAIC ClassroomViewer & LocalClassroomPlayer prevent mobile slide clipping', () => {
    const slideSceneSrc = fs.readFileSync(path.resolve('src/modules/local-players/openmaic/viewer/SlideScene.tsx'), 'utf8');
    const sceneRendererSrc = fs.readFileSync(path.resolve('src/modules/local-players/openmaic/viewer/SceneRenderer.tsx'), 'utf8');
    const openmaicViewerSrc = fs.readFileSync(path.resolve('src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx'), 'utf8');
    const localPlayerSrc = fs.readFileSync(path.resolve('src/modules/local-players/LocalClassroomPlayer.tsx'), 'utf8');

    assert.ok(slideSceneSrc.includes('Math.min(stageSize.w, stageSize.h * stageAspect'), 'SlideScene must fit both width and height strictly inside stageSize');
    assert.ok(slideSceneSrc.includes('data-testid="openmaic-slide-stage"'));
    assert.ok(sceneRendererSrc.includes("minHeight: 0"), 'SceneRenderer flex wrapper must set minHeight: 0');
    assert.ok(openmaicViewerSrc.includes('minHeight: embed ? 0 : 500'), 'OpenMAIC viewer must not hardcode minHeight: 500 when embedded');
    assert.ok(localPlayerSrc.includes('useLandscapeSideRail'), 'LocalClassroomPlayer must dock zero-occlusion side rail in mobile landscape');
    assert.ok(localPlayerSrc.includes('role="toolbar"'));
  });
});
