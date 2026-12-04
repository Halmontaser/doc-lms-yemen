import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractClassroomMediaAssets,
  extractClassroomMediaUrls,
  canOpenActivityNow,
  downloadUnit,
  deleteDownloadedUnit,
  deletePagesOnly,
  getLessonOfflineStatus,
  verifyLessonOfflineAvailability,
  checkIsClassroomDownloaded,
  type LessonOfflineStatus,
} from '../src/services/unitOfflineManager';
import {
  storeCvMediaBlob,
  getCvMediaBlob,
  storeCvPageImageBlob,
  getCvPageImageBlob,
  checkCvPagesRangeCached,
  saveCvLocalLesson,
  getCvLocalLesson,
  deleteCvMediaExactKeys,
  clearAllCvStorage,
} from '../src/lib/courseviewerStorage';
import {
  checkLocalClassroom,
  normalizeClassroomForOnlinePlayback,
  resolveClassroomData,
} from '../src/modules/local-players/localClassroomResolver';
import { R2_COURSES_BASE, R2_IMAGES_BASE, cleanUnitCode } from '../src/lib/utils';

// ─── Lightweight In-Memory IndexedDB + Storage Mock for Node ──────

class FakeIDBRequest<T = any> {
  result!: T;
  error: any = null;
  onsuccess: ((ev: any) => void) | null = null;
  onerror: ((ev: any) => void) | null = null;
  onupgradeneeded: ((ev: any) => void) | null = null;
  _succeed(val: T) {
    this.result = val;
    queueMicrotask(() => this.onsuccess?.({ target: this }));
  }
}

function createFakeIndexedDB() {
  const databases = new Map<string, { version: number; stores: Map<string, { keyPath: string; rows: Map<string, any> }> }>();

  const makeStoreApi = (storeObj: { keyPath: string; rows: Map<string, any> }) => ({
    put(value: any) {
      const req = new FakeIDBRequest<any>();
      const k = String(value[storeObj.keyPath]);
      storeObj.rows.set(k, value);
      req._succeed(k);
      return req;
    },
    get(key: string) {
      const req = new FakeIDBRequest<any>();
      req._succeed(storeObj.rows.get(String(key)));
      return req;
    },
    getAll() {
      const req = new FakeIDBRequest<any[]>();
      req._succeed(Array.from(storeObj.rows.values()));
      return req;
    },
    getAllKeys() {
      const req = new FakeIDBRequest<string[]>();
      req._succeed(Array.from(storeObj.rows.keys()));
      return req;
    },
    delete(key: string) {
      const req = new FakeIDBRequest<undefined>();
      storeObj.rows.delete(String(key));
      req._succeed(undefined);
      return req;
    },
    clear() {
      const req = new FakeIDBRequest<undefined>();
      storeObj.rows.clear();
      req._succeed(undefined);
      return req;
    },
    createIndex() {
      return {};
    },
    index(indexName: string) {
      return {
        getAll(query?: any) {
          const req = new FakeIDBRequest<any[]>();
          const target = query && '_only' in query ? query._only : query;
          const all = Array.from(storeObj.rows.values());
          const filtered = all.filter((row: any) => {
            if (!target) return true;
            if (indexName === 'by_subject_unit' && Array.isArray(target)) {
              const rowSubj = String(row.subject || '').trim().toLowerCase();
              const rowUnit = cleanUnitCode(String(row.unit || '')).toLowerCase();
              return rowSubj === String(target[0] || '').toLowerCase() && rowUnit === String(target[1] || '').toLowerCase();
            }
            if (indexName === 'by_subject') {
              return String(row.subject || '').trim().toLowerCase() === String(target || '').toLowerCase();
            }
            return true;
          });
          req._succeed(filtered);
          return req;
        },
      };
    },
  });

  return {
    open(name: string, version = 1) {
      const req = new FakeIDBRequest<any>();
      queueMicrotask(() => {
        let dbEntry = databases.get(name);
        const isUpgrade = !dbEntry || version > dbEntry.version;
        if (!dbEntry) {
          dbEntry = { version, stores: new Map() };
          databases.set(name, dbEntry);
        } else if (version > dbEntry.version) {
          dbEntry.version = version;
        }

        const dbInstance: any = {
          objectStoreNames: {
            contains: (sName: string) => dbEntry!.stores.has(sName),
          },
          createObjectStore: (sName: string, opts?: { keyPath?: string }) => {
            if (!dbEntry!.stores.has(sName)) {
              dbEntry!.stores.set(sName, { keyPath: opts?.keyPath || 'id', rows: new Map() });
            }
            return makeStoreApi(dbEntry!.stores.get(sName)!);
          },
          transaction: (storeNames: string | string[], _mode?: string) => {
            const list = Array.isArray(storeNames) ? storeNames : [storeNames];
            const tx: any = {
              oncomplete: null as any,
              onerror: null as any,
              objectStore: (sName: string) => {
                const st = dbEntry!.stores.get(sName) || { keyPath: 'id', rows: new Map() };
                dbEntry!.stores.set(sName, st);
                return makeStoreApi(st);
              },
            };
            queueMicrotask(() => tx.oncomplete?.({ target: tx }));
            return tx;
          },
        };

        req.result = dbInstance;
        if (isUpgrade && req.onupgradeneeded) {
          req.onupgradeneeded({ target: req });
        }
        req.onsuccess?.({ target: req });
      });
      return req;
    },
    _reset() {
      databases.clear();
    },
  };
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function collectFiles(dir: string, exts = ['.ts', '.tsx']): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.expo' || entry.name === 'android' || entry.name === 'dist') continue;
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe('Mobile Offline Assets, CF-First Audio, Local Players & UI Hygiene Verification', () => {
  let fakeIdb: ReturnType<typeof createFakeIndexedDB>;
  const origIndexedDB = (globalThis as any).indexedDB;
  const origIDBKeyRange = (globalThis as any).IDBKeyRange;
  const origLocalStorage = (globalThis as any).localStorage;
  const origWindow = (globalThis as any).window;
  const origCaches = (globalThis as any).caches;
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    fakeIdb = createFakeIndexedDB();
    const memStorage = createMemoryStorage();
    (globalThis as any).indexedDB = fakeIdb;
    (globalThis as any).IDBKeyRange = {
      only: (value: any) => ({ _only: value }),
    };
    (globalThis as any).localStorage = memStorage;
    // Simulate Android WebView file:// container where window.caches is undefined!
    (globalThis as any).caches = undefined;
    (globalThis as any).window = {
      location: {
        protocol: 'file:',
        hostname: '',
        href: 'file:///android_asset/web/index.html',
      },
      localStorage: memStorage,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      __LMS_NATIVE_CONTAINER__: true,
      __LMS_IS_CONNECTED__: true,
      navigator: { onLine: true },
    };
  });

  afterEach(async () => {
    try {
      await clearAllCvStorage();
    } catch {}
    fakeIdb._reset();
    (globalThis as any).indexedDB = origIndexedDB;
    (globalThis as any).IDBKeyRange = origIDBKeyRange;
    (globalThis as any).localStorage = origLocalStorage;
    (globalThis as any).window = origWindow;
    (globalThis as any).caches = origCaches;
    globalThis.fetch = origFetch;
  });

  // ───────────────────────────────────────────────────────────────
  // 1. CF Audio First Priority & Asset Extraction
  // ───────────────────────────────────────────────────────────────
  describe('1. Classroom Asset Extraction & Cloudflare Audio First Priority', () => {
    it('1.1 Extracts audio from scenes[].actions[] and images from canvas.elements[] & visualUrl with CF R2 audio FIRST', () => {
      const sampleManifest = {
        id: 'cls_phy12_u1_l4',
        scenes: [
          {
            id: 'scene-1',
            title: 'مقدمة الدرس',
            content: {
              canvas: {
                elements: [
                  { id: 'img-1', type: 'image', src: 'http://open.maic.chat/api/classroom-media/cls_phy12_u1_l4/media/wave_diagram.png' },
                  { id: 'txt-1', type: 'text', content: 'نص' },
                ],
              },
            },
            actions: [
              { type: 'speech', text: 'أهلاً بكم', audioUrl: 'http://open.maic.chat/api/classroom-media/cls_phy12_u1_l4/audio/intro.mp3' },
              { type: 'speech', text: 'الشرح التالي', audioId: 'step2_voice.mp3', visualUrl: 'spotlight_graph.webp' },
            ],
          },
        ],
      };

      const ctx = {
        subject: 'phy12p1',
        unit: 'u1',
        lesson: 'l4',
        classroomId: 'cls_phy12_u1_l4',
      };

      const descriptors = extractClassroomMediaAssets(sampleManifest, ctx);
      const audioDescs = descriptors.filter((d) => d.kind === 'audio');
      const imageDescs = descriptors.filter((d) => d.kind === 'image');

      assert.equal(audioDescs.length, 2, 'Should extract both speech action audios');
      assert.equal(imageDescs.length, 2, 'Should extract canvas image element AND visualUrl');

      // First audio candidate MUST be Cloudflare R2 classrooms/{s}/{u}/{l}/{id}/audio/...
      assert.ok(
        audioDescs[0].candidateUrls[0].startsWith(`${R2_COURSES_BASE}/classrooms/phy12p1/u1/l4/cls_phy12_u1_l4/audio/intro.mp3`),
        `Expected CF R2 audio first, got: ${audioDescs[0].candidateUrls[0]}`
      );
      // Zero /tts/ folder paths anywhere; external link comes after CF audio/ folder
      for (const desc of audioDescs) {
        assert.equal(
          desc.candidateUrls.some((u) => /\/tts\//.test(u)),
          false,
          `Audio candidates must NOT reference /tts/ folder: ${JSON.stringify(desc.candidateUrls)}`
        );
        assert.equal(/\/tts\//.test(desc.storageKey), false, `Audio storageKey must NOT contain /tts/: ${desc.storageKey}`);
      }
      const cfIdx = audioDescs[0].candidateUrls.findIndex((u) => u.startsWith(`${R2_COURSES_BASE}/classrooms/phy12p1/u1/l4/cls_phy12_u1_l4/audio/intro.mp3`));
      const externalIdx = audioDescs[0].candidateUrls.findIndex((u) => u.includes('open.maic.chat'));
      assert.ok(cfIdx === 0 && externalIdx > cfIdx, 'CF audio/ path must precede external audio fallback');

      // Legacy URL extractor must also extract both audio and image URLs cleanly
      const urls = extractClassroomMediaUrls(sampleManifest, ctx);
      assert.ok(urls.some((u) => u.includes('intro.mp3')));
      assert.ok(urls.some((u) => u.includes('step2_voice.mp3')));
      assert.ok(urls.some((u) => u.includes('wave_diagram.png')));
      assert.ok(urls.some((u) => u.includes('spotlight_graph.webp')));
    });

    it('1.2 Online playback normalization prioritizes CF audio/ and keeps external link as fallbackAudioUrl (no /tts/)', () => {
      const normalized = normalizeClassroomForOnlinePlayback(
        {
          id: 'cls_ext',
          title: 'Ext fallback test',
          scenes: [
            {
              id: 'sc1',
              type: 'slide',
              title: 'Intro',
              order: 0,
              content: { type: 'slide', canvas: { id: 'c1', elements: [] } },
              actions: [
                {
                  id: 'a1',
                  type: 'speech',
                  text: 'مرحبا',
                  audioUrl: 'https://cdn.example.org/external_audio/voice_01.mp3',
                } as any,
              ],
            },
          ],
        },
        'phy12p1',
        'u1',
        'l4',
        'cls_ext'
      );

      const act = (normalized.scenes[0].actions[0] as any);
      assert.equal(
        act.audioUrl,
        `${R2_COURSES_BASE}/classrooms/phy12p1/u1/l4/cls_ext/audio/voice_01.mp3`
      );
      assert.equal(act.fallbackAudioUrl, 'https://cdn.example.org/external_audio/voice_01.mp3');
      assert.equal(/\/tts\//.test(act.audioUrl), false);

      const viewerSrc = fs.readFileSync('src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx', 'utf8');
      assert.ok(viewerSrc.includes('fallbackAudioUrl'), 'Viewer must retry external fallbackAudioUrl before browser TTS');
      assert.equal(/\/tts\/scene_/.test(viewerSrc), false, 'Viewer must not reference /tts/ files');
      assert.ok(viewerSrc.includes('failOnce'), 'tryPlayUrl must guard onerror + play().catch with single-shot failOnce');
      assert.ok(viewerSrc.includes('cache.clear()'), 'Viewer must release audioCache entries on cleanup');
      assert.ok(viewerSrc.includes('if (a && a.error)'), 'tryPlayUrl must evict pre-errored cached Audio elements');
      assert.ok(viewerSrc.includes('else if (fallbackExternalUrl && isNavigatorOnline)'), 'Fallback-only audio branch must respect online state');
      assert.ok(viewerSrc.includes('getIsOnlineNow()'), 'Viewer must check getIsOnlineNow() for Expo WebView connectivity');
    });

    it('1.3 No TTS voice-updater or /api/custom-voice generator components exist in lms_yemen', () => {
      const roots = ['src', 'api', 'lms-yemen-expo'];
      const files = roots.flatMap((r) => collectFiles(r, ['.ts', '.tsx', '.js', '.mjs']));
      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        assert.equal(
          content.includes('/api/custom-voice') || content.includes('generate_high_quality_tts'),
          false,
          `${file} must NOT include voice-updater or /api/custom-voice components`
        );
      }
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 2. Android file:// WebView Persistence (caches === undefined)
  // ───────────────────────────────────────────────────────────────
  describe('2. IndexedDB Blob Persistence on Android file:// WebView', () => {
    it('2.1 Stores and retrieves binary classroom media & printed pages even when CacheStorage is undefined', async () => {
      assert.equal((globalThis as any).caches, undefined, 'Precondition: Android file:// has no CacheStorage');

      const audioBuf = new Uint8Array([0x49, 0x44, 0x33, 0x03, 1, 2, 3, 4]).buffer;
      await storeCvMediaBlob('classroom-media/c1/audio/intro.mp3', new Blob([audioBuf], { type: 'audio/mpeg' }), 'audio/mpeg');
      const retrievedAudio = await getCvMediaBlob('classroom-media/c1/audio/intro.mp3');
      assert.ok(retrievedAudio, 'Audio blob must persist in IndexedDB media_blobs');
      assert.equal(retrievedAudio!.size, 8);
      assert.equal(retrievedAudio!.type, 'audio/mpeg');

      const pageBuf = new Uint8Array([0x52, 0x49, 0x46, 0x46, 9, 8, 7, 6]).buffer;
      await storeCvPageImageBlob('phy12p1', 'u1', 'l4', 10, new Blob([pageBuf], { type: 'image/webp' }));
      await storeCvPageImageBlob('phy12p1', 'u1', 'l4', 11, new Blob([pageBuf], { type: 'image/webp' }));

      const retrievedPage = await getCvPageImageBlob('phy12p1', 'u1', 'l4', 10);
      assert.ok(retrievedPage, 'Printed page blob must persist in IndexedDB media_blobs');

      const rangeCheck = await checkCvPagesRangeCached('phy12p1', 'u1', 'l4', 10, 11);
      assert.equal(rangeCheck.isFullyCached, true);
      assert.equal(rangeCheck.cachedPages.length, 2);
      assert.equal(rangeCheck.totalPages, 2);
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 3. Independent Local Players (Zero Worker / Zero CF Links)
  // ───────────────────────────────────────────────────────────────
  describe('3. Independent Local Players Resolve Offline Without CF Worker', () => {
    it('3.1 resolveClassroomData plays from CourseViewerLocalDB offline without hitting fetch', async () => {
      let fetchCalled = false;
      globalThis.fetch = (async () => {
        fetchCalled = true;
        throw new Error('Must not call network while loading cached classroom');
      }) as any;

      const manifest = {
        id: 'cls_local_1',
        title: 'تجربة محلية',
        scenes: [
          {
            id: 's1',
            title: 'المشهد الأول',
            content: {
              canvas: { elements: [{ id: 'e1', type: 'image', src: 'diagram1.png' }] },
            },
            actions: [
              { type: 'speech', text: 'شرح صوتي محفوظ', audioUrl: 'voice1.mp3' },
            ],
          },
        ],
      };

      await saveCvLocalLesson({
        lessonKey: 'phy12p1/u1/l4/cls_local_1',
        subject: 'phy12p1',
        unit: 'u1',
        lesson: 'l4',
        classroomId: 'cls_local_1',
        title: 'تجربة محلية',
        scenesCount: 1,
        sizeBytes: 2048,
        classroomData: manifest,
        downloadedAt: Date.now(),
        mediaFiles: ['diagram1.png', 'voice1.mp3'],
        hasPrintedPages: true,
        printedPagesRange: { start: 1, end: 2 },
        isComplete: true,
      });

      await storeCvMediaBlob('diagram1.png', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), 'image/png');
      await storeCvMediaBlob('voice1.mp3', new Blob([new Uint8Array([4, 5, 6])], { type: 'audio/mpeg' }), 'audio/mpeg');

      const check = await checkLocalClassroom('phy12p1', 'u1', 'l4', 'cls_local_1');
      assert.ok(check && check.isOffline, 'checkLocalClassroom must find cached local classroom');

      const resolved = await resolveClassroomData({
        subject: 'phy12p1',
        unit: 'u1',
        lesson: 'l4',
        classroomId: 'cls_local_1',
        isOnline: false,
      });

      assert.ok(resolved, 'Must resolve locally cached classroom while offline');
      assert.equal(resolved!.isOffline, true);
      assert.equal(fetchCalled, false, 'Must NOT trigger network fetch when offline copy exists');
      const actionAudio = resolved!.data.scenes[0].actions[0].audioUrl || '';
      const elemSrc = resolved!.data.scenes[0].content.canvas.elements[0].src || '';
      assert.ok(actionAudio.startsWith('blob:'), `Audio must hydrate to local blob: URL, got ${actionAudio}`);
      assert.ok(elemSrc.startsWith('blob:'), `Image must hydrate to local blob: URL, got ${elemSrc}`);
    });

    it('3.2 Neither ClassroomViewer, PrintedPagesViewer, HtmlViewer, local-players, nor Expo shell expose courseviewer.lms-yemen.com or worker endpoints', () => {
      const filesToCheck = [
        'src/components/renderers/ClassroomViewer.tsx',
        'src/components/renderers/PrintedPagesViewer.tsx',
        'src/components/renderers/HtmlViewer.tsx',
        'src/components/renderers/HtmlLessonViewer.tsx',
        'src/components/renderers/HtmlLessonIframeViewer.tsx',
        ...collectFiles('src/modules/local-players').map((p) => path.relative(process.cwd(), p)),
        'lms-yemen-expo/App.tsx',
        'lms-yemen-expo/externalUrlGuard.ts',
        'lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx',
        'lms-yemen-expo/components/NativeOfflineSheet.tsx',
        'lms-yemen-expo/services/nativeOfflineStorage.ts',
      ];

      for (const rel of filesToCheck) {
        const src = fs.readFileSync(rel, 'utf8');
        assert.equal(
          src.includes('courseviewer.lms-yemen.com'),
          false,
          `${rel} must NOT contain courseviewer.lms-yemen.com`
        );
        assert.equal(
          src.includes('courseviewer-cf-pages.pages.dev'),
          false,
          `${rel} must NOT contain courseviewer-cf-pages.pages.dev`
        );
      }

      const cvSrc = fs.readFileSync('src/components/renderers/ClassroomViewer.tsx', 'utf8');
      assert.ok(cvSrc.includes('LocalClassroomPlayer'), 'ClassroomViewer must use LocalClassroomPlayer');
      const ppSrc = fs.readFileSync('src/components/renderers/PrintedPagesViewer.tsx', 'utf8');
      assert.ok(ppSrc.includes('LocalPrintedPagesPlayer'), 'PrintedPagesViewer must use LocalPrintedPagesPlayer');
    });

    it('3.3 ClassroomViewer revokes probe objectUrls, resets mid cleanly, and recovers cached classroomId offline', () => {
      const cvSrc = fs.readFileSync('src/components/renderers/ClassroomViewer.tsx', 'utf8');
      assert.ok(cvSrc.includes('revokeLocalObjectUrls(localCheck.objectUrls)'), 'Must revoke checkLocalClassroom objectUrls');
      assert.ok(cvSrc.includes('localCheck?.record?.classroomId'), 'Must resolve cached classroomId when explicitId is absent');
      assert.ok(cvSrc.includes('setMid(null)'), 'Must reset stale mid before matching next lesson/version');
    });

    it('3.4 LocalPrintedPagesPlayer preserves 0-indexed startPage, guards stale async loads, and resets error state online', () => {
      const lppSrc = fs.readFileSync('src/modules/local-players/LocalPrintedPagesPlayer.tsx', 'utf8');
      assert.equal(lppSrc.includes('Number(rawStart) || 1'), false, 'Must NOT coerce startPage=0 to 1');
      assert.ok(lppSrc.includes('loadGenRef'), 'Must guard async loadLocalPages against stale concurrent runs');
      assert.ok(lppSrc.includes('if (isOnline)'), 'Must reset failedPages/candidateIdx when connectivity returns');
    });

    it('3.5 HtmlViewer drops allow-same-origin from srcDoc sandbox, adds storage shim, preserves DOCTYPE, and injects <base href> only online', () => {
      const htmlSrc = fs.readFileSync('src/components/renderers/HtmlViewer.tsx', 'utf8');
      assert.equal(htmlSrc.includes('sandbox="allow-scripts allow-same-origin'), false, 'srcDoc sandbox must NOT include allow-same-origin');
      assert.ok(htmlSrc.includes('sandbox="allow-scripts allow-forms allow-popups"'), 'srcDoc sandbox must be restricted safely');
      assert.ok(htmlSrc.includes('<base href='), 'Must inject <base href> when online and missing');
      assert.ok(htmlSrc.includes('localStorage') && htmlSrc.includes('sessionStorage'), 'Must include opaque-origin storage shim for sandboxed HTML lessons');
      assert.ok(htmlSrc.includes('<!doctype\\b'), 'Must preserve DOCTYPE when <head> is missing instead of triggering Quirks Mode');
      assert.ok(htmlSrc.includes('new URL(directUrl, window.location.href)'), 'Must resolve relative directUrl against window.location.href for <base href>');
    });

    it('3.6 vite.config.ts defines PACKAGE_VERSION and built vendor-math bundles contain zero eval("require") calls', () => {
      const viteSrc = fs.readFileSync('vite.config.ts', 'utf8');
      assert.ok(viteSrc.includes("'PACKAGE_VERSION'"), 'vite.config.ts define must include PACKAGE_VERSION');
      assert.ok(viteSrc.includes('optimizeDeps') && viteSrc.includes('esbuildOptions'), 'vite.config.ts must configure optimizeDeps.esbuildOptions.define for dev pre-bundling');

      for (const assetsDir of ['dist/assets', 'lms-yemen-expo/android/app/src/main/assets/web/assets']) {
        if (!fs.existsSync(assetsDir)) continue;
        const mathChunks = fs.readdirSync(assetsDir).filter((f) => f.startsWith('vendor-math-') && f.endsWith('.js'));
        for (const chunk of mathChunks) {
          const code = fs.readFileSync(path.join(assetsDir, chunk), 'utf8');
          assert.equal(/eval\s*\(\s*["']require["']\s*\)/.test(code), false, `${assetsDir}/${chunk} must NOT contain eval("require")`);
        }
      }
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 4. Static Arabic "لا يوجد نشاط متاح حالياً" Fallback
  // ───────────────────────────────────────────────────────────────
  describe('4. Static Arabic No Activity Available Fallback', () => {
    it('4.1 EmptyState defines NoActivityAvailable with static Arabic message and all viewers render it when empty', () => {
      const emptySrc = fs.readFileSync('src/components/renderers/EmptyState.tsx', 'utf8');
      assert.ok(emptySrc.includes('export function NoActivityAvailable'));
      assert.ok(emptySrc.includes('لا يوجد نشاط متاح حالياً'));

      const viewerFiles = [
        'src/components/renderers/ClassroomViewer.tsx',
        'src/components/renderers/PrintedPagesViewer.tsx',
        'src/components/renderers/HtmlViewer.tsx',
        'src/components/renderers/VideoPlayer.tsx',
        'src/components/renderers/SimulationViewer.tsx',
        'src/components/renderers/EngyupViewer.tsx',
        'src/components/renderers/ContentReader.tsx',
        'src/modules/local-players/LocalClassroomPlayer.tsx',
        'src/modules/local-players/LocalPrintedPagesPlayer.tsx',
      ];

      for (const file of viewerFiles) {
        const src = fs.readFileSync(file, 'utf8');
        assert.ok(src.includes('NoActivityAvailable'), `${file} must render NoActivityAvailable when empty/unavailable`);
      }
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 5. No Program-Structure Hints or Internal Codes (phy12p1/u1/l4)
  // ───────────────────────────────────────────────────────────────
  describe('5. No Program-Structure Hints or Exposed Internal Path Codes', () => {
    it('5.1 User-facing components and Expo shell contain zero technical engine labels or phy12p1/u1/l4 UI codes', () => {
      const overview = fs.readFileSync('src/components/CourseOverview.tsx', 'utf8');
      const sidebar = fs.readFileSync('src/components/CourseSidebar.tsx', 'utf8');
      const lessonViewer = fs.readFileSync('src/components/LessonActivityViewer.tsx', 'utf8');
      const copyright = fs.readFileSync('src/lib/copyrightManager.ts', 'utf8');
      const viewerV2 = fs.readFileSync('src/components/CourseViewerV2.tsx', 'utf8');
      const lessonStudio = fs.readFileSync('src/components/TeacherDashboard/TeacherLessonStudio.tsx', 'utf8');
      const lessonPlanModal = fs.readFileSync('src/components/TeacherDashboard/TeacherLessonPlanModal.tsx', 'utf8');
      const lessonPlannerTab = fs.readFileSync('src/components/TeacherDashboard/LessonPlannerTab.tsx', 'utf8');
      const quizStudioTab = fs.readFileSync('src/components/TeacherDashboard/QuizExamStudioTab.tsx', 'utf8');
      const moeExplorer = fs.readFileSync('src/components/MoeSupervision/tabs/MoeCurriculumExplorerTab.tsx', 'utf8');
      const offlineSheet = fs.readFileSync('lms-yemen-expo/components/NativeOfflineSheet.tsx', 'utf8');
      const modal = fs.readFileSync('lms-yemen-expo/components/NativeEmbeddedViewerModal.tsx', 'utf8');
      const appExpo = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');

      const combinedUi = [
        overview,
        sidebar,
        lessonViewer,
        copyright,
        offlineSheet,
        modal,
        appExpo,
      ].join('\n');

      const forbiddenTechHints = [
        'OpenMAIC',
        'Cloudflare',
        'CacheStorage',
        'CourseViewerLocalDB',
        '900px WebP',
        'صفحات 900px',
        'صفحات أوفلاين 900px',
        'HTML تفاعلي',
        '(Engyup)',
        'مشغل سحابي',
        'المشغل السحابي',
      ];
      for (const hint of forbiddenTechHints) {
        assert.equal(combinedUi.includes(hint), false, `UI must NOT expose technical hint: "${hint}"`);
      }

      // Internal curriculum path/code leakage checks
      assert.equal(lessonStudio.includes('كود: ${data.lesson_code}'), false, 'TeacherLessonStudio must not print raw lesson_code');
      assert.equal(lessonPlanModal.includes('الدرس: {plan.lesson_code}'), false, 'TeacherLessonPlanModal must not print raw lesson_code');
      assert.equal(lessonPlanModal.includes('المقرر: {plan.course_slug}'), false, 'TeacherLessonPlanModal must not print raw course_slug');
      assert.equal(lessonPlannerTab.includes('رمز الوحدة:'), false, 'LessonPlannerTab must not expose unit_code');
      assert.equal(lessonPlannerTab.includes('رمز الدرس:'), false, 'LessonPlannerTab must not expose lesson_code');
      assert.equal(quizStudioTab.includes('رمز الوحدة:'), false, 'QuizExamStudioTab must not expose unit_code');
      assert.equal(moeExplorer.includes('كود: {selectedCourse.subject_code'), false, 'MoeCurriculumExplorerTab must not print subject_code');
      assert.equal(viewerV2.includes('و${selectedUnitIdx + 1} • د${selectedLessonIdx + 1}'), false, 'CourseViewerV2 must not show shorthand u/l codes');
      assert.ok(viewerV2.includes('if (!isMobileNative)'), 'CourseViewerV2 must suppress /{slug}/u/l URL rewrites on mobile');
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 6. Full Unit Download: Classroom Audio + Images + Printed Pages
  // ───────────────────────────────────────────────────────────────
  describe('6. Unit Download Pre-Caches Classroom Audio, Images & Printed Pages', () => {
    it('6.1 downloadUnit downloads CF audio, classroom images, printed pages & reports verified per-lesson status', async () => {
      const requestedUrls: string[] = [];
      const mockClassJson = {
        id: 'cls_u1_l4',
        scenes: [
          {
            id: 'sc1',
            title: 'التجربة الاستهلالية',
            content: {
              canvas: { elements: [{ id: 'img1', type: 'image', src: 'atom_model.png' }] },
            },
            actions: [
              { type: 'speech', text: 'مرحباً بكم في الدرس الرابع', audioUrl: 'explanation.mp3' },
            ],
          },
        ],
      };

      globalThis.fetch = (async (input: any) => {
        const url = String(input);
        requestedUrls.push(url);
        if (url.includes('classdata.json')) {
          return new Response(JSON.stringify(mockClassJson), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('.mp3')) {
          return new Response(new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3, 4]), {
            status: 200,
            headers: { 'Content-Type': 'audio/mpeg' },
          });
        }
        if (url.endsWith('.png')) {
          return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]), {
            status: 200,
            headers: { 'Content-Type': 'image/png' },
          });
        }
        if (url.endsWith('.webp')) {
          return new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46, 5, 6, 7, 8]), {
            status: 200,
            headers: { 'Content-Type': 'image/webp' },
          });
        }
        return new Response('', { status: 404 });
      }) as any;

      const unitData: any = {
        id: 'unit-1',
        unit_code: 'u1',
        unit_name: 'الوحدة الأولى: الفيزياء الذرية',
        lessons: [
          {
            id: 'lesson-4',
            lesson_code: 'l4',
            lesson_name: 'النموذج الذري',
            start_page: 1,
            end_page: 2,
            classrooms: ['cls_u1_l4'],
          },
        ],
      };

      const courseData: any = {
        slug: 'phy12p1',
        subject_code: 'phy12p1',
        title: 'الفيزياء - الصف الثالث الثانوي',
      };

      await downloadUnit(courseData, unitData, undefined, {
        includeClassroom: true,
        includePages: true,
      });

      // Assert CF R2 audio was requested FIRST
      const audioReq = requestedUrls.find((u) => u.includes('explanation.mp3'));
      assert.ok(audioReq, 'Must fetch explanation.mp3 audio');
      assert.ok(
        audioReq!.startsWith(`${R2_COURSES_BASE}/classrooms/phy12p1/u1/l4/cls_u1_l4/audio/explanation.mp3`),
        `Must prioritize CF R2 audio URL first, got: ${audioReq}`
      );

      // Assert classroom image & printed pages were fetched
      assert.ok(requestedUrls.some((u) => u.includes('atom_model.png')), 'Must download classroom image');
      assert.ok(requestedUrls.some((u) => u.includes('page-1-w900.webp')), 'Must download printed page 1');
      assert.ok(requestedUrls.some((u) => u.includes('page-2-w900.webp')), 'Must download printed page 2');

      // Assert persistent storage records exist
      const storedLesson = await getCvLocalLesson('phy12p1', 'u1', 'l4', 'cls_u1_l4');
      assert.ok(storedLesson, 'Classroom lesson JSON must be saved in CourseViewerLocalDB');
      assert.equal(await checkIsClassroomDownloaded('phy12p1', 'u1', 'l4', 'cls_u1_l4'), true);

      const page1 = await getCvPageImageBlob('phy12p1', 'u1', 'l4', 1);
      const page2 = await getCvPageImageBlob('phy12p1', 'u1', 'l4', 2);
      assert.ok(page1 && page2, 'Both printed page blobs must be stored in media_blobs');

      // Assert status APIs report accurately
      const syncStatus = getLessonOfflineStatus('phy12p1', 'u1', 'l4', 1, 2);
      assert.equal(syncStatus.isDownloaded, true);
      assert.equal(syncStatus.hasClassroom, true);
      assert.equal(syncStatus.hasPages, true);

      const verifiedStatus = await verifyLessonOfflineAvailability({
        courseSlug: 'phy12p1',
        subjectCode: 'phy12p1',
        unitCode: 'u1',
        lessonCode: 'l4',
        startPage: 1,
        endPage: 2,
      });
      assert.equal(verifiedStatus.hasClassroom, true);
      assert.equal(verifiedStatus.hasPages, true);
    });

    it('6.2 verifyLessonOfflineAvailability rejects stale localStorage hasClassroom when IndexedDB has no classroom record', async () => {
      localStorage.setItem(
        'offline_lesson_phy12p1_u1_l9',
        JSON.stringify({
          hasClassroom: true,
          hasPages: false,
          hasHtml: false,
          hasQuiz: false,
          hasFlashcards: false,
          pagesCount: 0,
          mediaCount: 0,
          sizeBytes: 0,
          updatedAt: Date.now(),
        })
      );

      const verified = await verifyLessonOfflineAvailability({
        courseSlug: 'phy12p1',
        subjectCode: 'phy12p1',
        unitCode: 'u1',
        lessonCode: 'l9',
        startPage: 1,
        endPage: 2,
      });

      assert.equal(verified.hasClassroom, false, 'Must prove IndexedDB record exists instead of trusting stale localStorage meta');
    });

    it('6.3 Expo nativeOfflineStorage downloads CF audio first + external fallback, .wav CF fallback, HTTP 2xx cleanup, images, and .jpg/.png pages', () => {
      const nativeSrc = fs.readFileSync('lms-yemen-expo/services/nativeOfflineStorage.ts', 'utf8');
      assert.equal(/\/tts\//.test(nativeSrc), false, 'Expo nativeOfflineStorage must NOT construct /tts/ URLs');
      assert.ok(nativeSrc.includes('enqueueAudio') && nativeSrc.includes('enqueueVisual'), 'Must download both classroom audio and visuals');
      assert.ok(nativeSrc.includes('.jpg') && nativeSrc.includes('.png'), 'Printed pages downloader must include .jpg/.png fallbacks');
      assert.ok(nativeSrc.includes('.wav'), 'Audio candidates should include .wav fallback');
      assert.ok(nativeSrc.includes('normalizeCodePrefix'), 'Must normalize pure numeric unit/lesson codes with u/l prefix');
      assert.ok(nativeSrc.includes('result.status >= 200 && result.status < 300'), 'Must strictly validate HTTP 2xx responses');
      assert.ok(nativeSrc.includes('localAudioPath') && nativeSrc.includes('localMediaPath'), 'Manifest must persist resolved local paths after download');
      assert.ok(nativeSrc.includes('assetGroupsMap'), 'Must deduplicate shared asset groups via assetGroupsMap');
      const writeIdx = nativeSrc.indexOf('FileSystem.writeAsStringAsync(manifestPath');
      const loopIdx = nativeSrc.indexOf('for (let i = 0; i < assetGroups.length');
      assert.ok(loopIdx !== -1 && writeIdx > loopIdx, 'Native manifest must be written AFTER assetGroups finish downloading');
    });

    it('6.4 deleteDownloadedUnit cleans up classroom-media blobs without wiping u10+/c10+ sibling prefixes', async () => {
      await storeCvMediaBlob('classroom-media/c1/audio/v1.mp3', new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' }), 'audio/mpeg');
      await storeCvMediaBlob('classroom-media/c10/audio/v1.mp3', new Blob([new Uint8Array([7, 7, 7])], { type: 'audio/mpeg' }), 'audio/mpeg');
      await storeCvPageImageBlob('phy12p1', 'u10', 'l1', 1, new Blob([new Uint8Array([8, 8, 8])], { type: 'image/webp' }));
      await storeCvPageImageBlob('phy12p1', 'u1', 'l1', 1, new Blob([new Uint8Array([6, 6, 6])], { type: 'image/webp' }));

      await saveCvLocalLesson({
        lessonKey: 'phy12p1/u1/l1/c1',
        subject: 'phy12p1',
        unit: 'u1',
        lesson: 'l1',
        classroomId: 'c1',
        title: 'حذف الوحدة الأولى فقط',
        scenesCount: 1,
        sizeBytes: 128,
        classroomData: { id: 'c1', scenes: [] },
        downloadedAt: Date.now(),
        mediaFiles: ['https://cdn.example.org/ext_orphan.mp3', 'shared_name.mp3'],
        isComplete: true,
      });
      await storeCvMediaBlob('https://cdn.example.org/ext_orphan.mp3', new Blob([new Uint8Array([4, 5])], { type: 'audio/mpeg' }), 'audio/mpeg');
      // Another unit sharing same bare filename under its own prefix must NOT be wiped by deleteDownloadedUnit
      await storeCvMediaBlob('classroom-media/other_cls/audio/shared_name.mp3', new Blob([new Uint8Array([9, 9])], { type: 'audio/mpeg' }), 'audio/mpeg');

      await deleteDownloadedUnit('phy12p1', 'u1');

      assert.equal(await getCvMediaBlob('classroom-media/c1/audio/v1.mp3'), null, 'Unit 1 classroom-media must be removed');
      assert.equal(await getCvPageImageBlob('phy12p1', 'u1', 'l1', 1), null, 'Unit 1 page blob must be removed');
      assert.equal(await getCvMediaBlob('https://cdn.example.org/ext_orphan.mp3'), null, 'Unit 1 mediaFiles blob must be removed');
      assert.equal(await getCvLocalLesson('phy12p1', 'u1', 'l1', 'c1'), null, 'Unit 1 lesson record must be removed');

      // Sibling prefix protection (u1 must NOT delete u10, c1 must NOT delete c10)
      assert.ok(await getCvMediaBlob('classroom-media/c10/audio/v1.mp3'), 'c10 classroom audio must stay intact when c1 is deleted');
      assert.ok(await getCvPageImageBlob('phy12p1', 'u10', 'l1', 1), 'u10 page blob must stay intact when u1 is deleted');
      assert.ok(await getCvMediaBlob('classroom-media/other_cls/audio/shared_name.mp3'), 'Unrelated unit sharing bare filename must stay intact');

      await deleteCvMediaExactKeys(['classroom-media/other_cls/audio/shared_name.mp3']);
      assert.equal(await getCvMediaBlob('classroom-media/other_cls/audio/shared_name.mp3'), null);
    });

    it('6.5 Shared downloadAndCacheClassroomAssets helper is used across unitOfflineManager & useDownloadManager without duplication', () => {
      const uomSrc = fs.readFileSync('src/services/unitOfflineManager.ts', 'utf8');
      const hookSrc = fs.readFileSync('src/hooks/useDownloadManager.ts', 'utf8');
      assert.ok(uomSrc.includes('export async function downloadAndCacheClassroomAssets'));
      assert.ok(hookSrc.includes('downloadAndCacheClassroomAssets'), 'useDownloadManager must reuse downloadAndCacheClassroomAssets');
      assert.ok(
        uomSrc.includes("await storeCvMediaBlob(`html/${sCode}/${uCode}/${lCode}`, fetched.blob, 'text/html')"),
        'Protected offline download must also cache HTML blobs into IndexedDB for HtmlViewer offline lookup'
      );
    });

    it('6.6 Unit-wide deletePagesOnly(subject, unit) clears printed pages while keeping classroom media intact and updates metadata', async () => {
      localStorage.setItem(
        'offline_lesson_phy12p1_u3_l1',
        JSON.stringify({
          hasClassroom: true,
          hasPages: true,
          hasHtml: false,
          hasQuiz: false,
          hasFlashcards: false,
          classroomId: 'cls_keep_1',
          pagesCount: 2,
          mediaCount: 1,
          sizeBytes: 100,
          updatedAt: Date.now(),
        })
      );
      await storeCvPageImageBlob('phy12p1', 'u3', 'l1', 1, new Blob([new Uint8Array([1, 2])], { type: 'image/webp' }));
      await storeCvMediaBlob('classroom-media/cls_keep_1/audio/intro.mp3', new Blob([new Uint8Array([3, 4])], { type: 'audio/mpeg' }), 'audio/mpeg');

      await deletePagesOnly('phy12p1', 'u3');

      assert.equal(await getCvPageImageBlob('phy12p1', 'u3', 'l1', 1), null, 'Unit printed pages must be removed');
      assert.ok(await getCvMediaBlob('classroom-media/cls_keep_1/audio/intro.mp3'), 'Classroom audio must remain intact');
      const updatedMeta = JSON.parse(localStorage.getItem('offline_lesson_phy12p1_u3_l1') || '{}');
      assert.equal(updatedMeta.hasPages, false);
      assert.equal(updatedMeta.hasClassroom, true);
    });
  });

  // ───────────────────────────────────────────────────────────────
  // 7. Offline Activity Gate Blocks Opening Uncached Activities
  // ───────────────────────────────────────────────────────────────
  describe('7. Offline Gate Blocks Uncached Activities (Printed Pages, Classroom, Video, etc.)', () => {
    it('7.1 When offline without local copy, canOpenActivityNow blocks printed pages, classroom, HTML, videos & simulations', () => {
      const noCacheStatus: LessonOfflineStatus = {
        isDownloaded: false,
        hasClassroom: false,
        hasPages: false,
        hasHtml: false,
      };

      for (const actId of ['printed', 'classrooms', 'html_file', 'html_view', 'videos', 'generated_video', 'simulations', 'engyup', 'almotahib']) {
        const res = canOpenActivityNow({
          activityId: actId,
          isOnline: false,
          offlineStatus: noCacheStatus,
        });
        assert.equal(res.allowed, false, `Offline uncached activity "${actId}" MUST NOT open`);
        assert.ok(res.reason && res.reason.length > 0, `Blocked activity "${actId}" must provide Arabic message`);
      }

      // Online allows opening any available activity
      const onlinePrinted = canOpenActivityNow({
        activityId: 'printed',
        isOnline: true,
        offlineStatus: noCacheStatus,
      });
      assert.equal(onlinePrinted.allowed, true);
    });

    it('7.2 When offline WITH cached copy, classroom-only allows classroom but still blocks undownloaded printed pages', () => {
      const classroomOnlyStatus: LessonOfflineStatus = {
        isDownloaded: true,
        hasClassroom: true,
        hasPages: false,
        hasHtml: false,
      };

      const classGate = canOpenActivityNow({
        activityId: 'classrooms',
        isOnline: false,
        offlineStatus: classroomOnlyStatus,
      });
      assert.equal(classGate.allowed, true, 'Downloaded classroom must open offline');

      const pagesGate = canOpenActivityNow({
        activityId: 'printed',
        isOnline: false,
        offlineStatus: classroomOnlyStatus,
      });
      assert.equal(pagesGate.allowed, false, 'Undownloaded printed pages MUST stay blocked even if classroom was downloaded');
    });

    it('7.3 LessonActivityViewer wires canOpenActivityNow gate, passes htmlUrl to verifier, and derives badge from canOpenActivityNow', () => {
      const src = fs.readFileSync('src/components/LessonActivityViewer.tsx', 'utf8');
      assert.ok(src.includes('canOpenActivityNow'), 'LessonActivityViewer must use canOpenActivityNow');
      assert.ok(src.includes('openActivityWithGate'), 'LessonActivityViewer must guard modal opening via openActivityWithGate');
      assert.ok(src.includes('offlineBlockedNotice'), 'LessonActivityViewer must surface Arabic notice when blocked offline');
      assert.ok(src.includes('htmlUrl: data ? generateHtmlUrl(data)'), 'LessonActivityViewer must pass htmlUrl to verifyLessonOfflineAvailability');
      assert.ok(src.includes('effectiveOfflineStatus'), 'LessonActivityViewer must merge flashcards/quiz availability');
    });

    it('7.4 canOpenActivityNow gates practices, challenges, flashcards, questions & test by verified data availability', () => {
      const noQuizStatus: LessonOfflineStatus = {
        isDownloaded: true,
        hasClassroom: true,
        hasPages: true,
        hasHtml: false,
        hasQuizData: false,
        hasFlashcardsData: false,
      };
      for (const actId of ['practices', 'challenges', 'questions', 'test', 'flashcards']) {
        assert.equal(
          canOpenActivityNow({ activityId: actId, isOnline: false, offlineStatus: noQuizStatus }).allowed,
          false,
          `${actId} must be blocked offline when quiz/flashcards data is absent`
        );
      }

      const withDataStatus: LessonOfflineStatus = {
        ...noQuizStatus,
        hasQuizData: true,
        hasFlashcardsData: true,
      };
      for (const actId of ['practices', 'challenges', 'questions', 'test', 'flashcards']) {
        assert.equal(
          canOpenActivityNow({ activityId: actId, isOnline: false, offlineStatus: withDataStatus }).allowed,
          true,
          `${actId} must open offline when quiz/flashcards data is present`
        );
      }
    });
  });
});
