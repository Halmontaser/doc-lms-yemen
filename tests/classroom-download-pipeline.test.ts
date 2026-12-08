import fs from 'node:fs';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeLessonClassrooms,
  discoverLessonClassrooms,
  fetchClassroomFolderInventory,
  reconcileAndRewriteManifest,
  verifyClassroomAssetsComplete,
  isTtsStoragePath,
} from '../src/lib/classroomInventory';
import {
  downloadClassroomPackage,
  downloadSingleLesson,
  downloadUnit,
  fetchBinaryWithPriority,
  getCourseDailyDownloadStatus,
  getCourseLessonDownloadStates,
  subscribeLessonDownloadStates,
  clearLessonDownloadState,
  getLessonOfflineStatus,
  isUnitDownloaded,
  checkIsClassroomDownloaded,
  OFFLINE_LESSON_TTL_MS,
  removeLessonOffline,
} from '../src/services/unitOfflineManager';
import {
  getCvLocalLesson,
  getCvMediaBlob,
  hasCvMediaBlobExact,
  saveCvLocalLesson,
  buildCvLessonKey,
  storeCvMediaBlob,
  clearAllCvStorage,
} from '../src/lib/courseviewerStorage';
import { resolveClassroomData, normalizeClassroomForOnlinePlayback } from '../src/modules/local-players/localClassroomResolver';
import { registerOfflineSyncRoutes } from '../api/_lib/offline_sync_router';
import { cleanUnitCode, R2_COURSES_BASE } from '../src/lib/utils';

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
          objectStoreNames: { contains: (sName: string) => dbEntry!.stores.has(sName) },
          createObjectStore: (sName: string, opts?: { keyPath?: string }) => {
            if (!dbEntry!.stores.has(sName)) {
              dbEntry!.stores.set(sName, { keyPath: opts?.keyPath || 'id', rows: new Map() });
            }
            return makeStoreApi(dbEntry!.stores.get(sName)!);
          },
          transaction: () => {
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
        if (isUpgrade && req.onupgradeneeded) req.onupgradeneeded({ target: req });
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
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(key: string) { return map.has(key) ? map.get(key)! : null; },
    key(index: number) { return Array.from(map.keys())[index] ?? null; },
    removeItem(key: string) { map.delete(key); },
    setItem(key: string, value: string) { map.set(key, String(value)); },
  };
}

describe('Classroom Download Manager 5-Step Pipeline', () => {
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
    (globalThis as any).IDBKeyRange = { only: (value: any) => ({ _only: value }) };
    (globalThis as any).localStorage = memStorage;
    (globalThis as any).caches = undefined;
    (globalThis as any).window = {
      location: { protocol: 'file:', hostname: '', href: 'file:///android_asset/web/index.html' },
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
    try { await clearAllCvStorage(); } catch {}
    fakeIdb._reset();
    (globalThis as any).indexedDB = origIndexedDB;
    (globalThis as any).IDBKeyRange = origIDBKeyRange;
    (globalThis as any).localStorage = origLocalStorage;
    (globalThis as any).window = origWindow;
    (globalThis as any).caches = origCaches;
    globalThis.fetch = origFetch;
  });

  it('1. mergeLessonClassrooms & discoverLessonClassrooms preserve v1, v2, ... without meta clobbering', () => {
    const ad = {
      classrooms: [
        { classroom_id: 'v1_id', version: 1, title: 'إصدار 1', url: 'http://open.maic.chat/classroom/v1_id' },
        { classroom_id: 'v2_id', version: 2, title: 'إصدار 2', url: 'http://open.maic.chat/classroom/v2_id' },
      ],
    };
    const meta = {
      classrooms: [{ id: 'v1_id', path: 'eng10p1/u2/l12/v1_id' }],
      classroomsid: ['v1_id'],
    };

    const merged = mergeLessonClassrooms(ad, meta, {});
    assert.equal(merged.classrooms.length, 2);
    assert.deepEqual(merged.classroomsid, ['v1_id', 'v2_id']);
    assert.equal(merged.classrooms[0].path, 'eng10p1/u2/l12/v1_id');
    assert.equal(merged.classrooms[1].version, 2);

    const discovered = discoverLessonClassrooms(
      { classrooms: merged.classrooms, subject_code: 'eng10p1', unit_code: 'u2', lesson_code: 'l12' },
      { subject: 'eng10p1', unit: 'u2', lesson: 'l12' },
      ['v3_from_r2']
    );
    assert.deepEqual(
      discovered.map((d) => [d.classroomId, d.version, d.r2Prefix]),
      [
        ['v1_id', 1, 'classrooms/eng10p1/u2/l12/v1_id'],
        ['v2_id', 2, 'classrooms/eng10p1/u2/l12/v2_id'],
        ['v3_from_r2', 3, 'classrooms/eng10p1/u2/l12/v3_from_r2'],
      ]
    );
  });

  it('2. Never downloads from open.maic.chat when file exists in downloaded CF audio/media; ignores tts/; fetches missing external media into exact R2 structure and rewrites manifest', async () => {
    const callOrder: string[] = [];
    const manifestJson = {
      id: 'cls_mix_1',
      scenes: [
        {
          id: 'sc1',
          title: 'المشهد الأول',
          content: {
            canvas: {
              elements: [
                { id: 'img_cf', type: 'image', src: 'http://open.maic.chat/api/classroom-media/cls_mix_1/media/cf_diagram.png' },
                { id: 'img_ext', type: 'image', src: 'http://open.maic.chat/api/classroom-media/cls_mix_1/media/ext_photo.jpeg' },
              ],
            },
          },
          actions: [
            { type: 'speech', text: 'مرحباً', audioUrl: 'http://open.maic.chat/api/classroom-media/cls_mix_1/audio/intro.mp3' },
            { type: 'speech', text: 'تابع', audioUrl: 'http://open.maic.chat/api/classroom-media/cls_mix_1/audio/ext_voice.mp3' },
          ],
        },
      ],
    };

    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      callOrder.push(url);

      if (url.includes('/api/r2/classroom-inventory')) {
        return new Response(
          JSON.stringify({
            success: true,
            prefix: 'classrooms/adb10p1/u1/l2/cls_mix_1',
            manifests: [
              {
                filename: 'classdata.json',
                key: 'classrooms/adb10p1/u1/l2/cls_mix_1/classdata.json',
                url: `${R2_COURSES_BASE}/classrooms/adb10p1/u1/l2/cls_mix_1/classdata.json`,
                size: 512,
              },
            ],
            audio: [
              {
                filename: 'intro.mp3',
                key: 'classrooms/adb10p1/u1/l2/cls_mix_1/audio/intro.mp3',
                url: `${R2_COURSES_BASE}/classrooms/adb10p1/u1/l2/cls_mix_1/audio/intro.mp3`,
                size: 100,
              },
              // Even if a rogue tts/ entry slipped in, client must ignore it
              {
                filename: 'ignored.mp3',
                key: 'classrooms/adb10p1/u1/l2/cls_mix_1/tts/ignored.mp3',
                url: `${R2_COURSES_BASE}/classrooms/adb10p1/u1/l2/cls_mix_1/tts/ignored.mp3`,
                size: 100,
              },
            ],
            media: [
              {
                filename: 'cf_diagram.png',
                key: 'classrooms/adb10p1/u1/l2/cls_mix_1/media/cf_diagram.png',
                url: `${R2_COURSES_BASE}/classrooms/adb10p1/u1/l2/cls_mix_1/media/cf_diagram.png`,
                size: 200,
              },
            ],
            ignoredTtsCount: 3,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/classdata.json')) {
        return new Response(JSON.stringify(manifestJson), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('.mp3')) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]), {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg' },
        });
      }
      if (url.endsWith('.png') || url.endsWith('.jpeg')) {
        return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 8]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      return new Response('', { status: 404 });
    }) as any;

    const pkg = await downloadClassroomPackage({
      subject: 'adb10p1',
      unit: 'u1',
      lesson: 'l2',
      classroomId: 'cls_mix_1',
      version: 1,
    });

    assert.equal(pkg.isComplete, true, `Expected complete package, missing: ${JSON.stringify(pkg.verification.missingAssets)}`);
    assert.equal(pkg.verification.verifiedAudio, 2);
    assert.equal(pkg.verification.verifiedMedia, 2);

    // Verify tts/ was never requested
    assert.equal(callOrder.some((u) => isTtsStoragePath(u)), false, 'Must NEVER download tts/ files');

    // Verify audio/ and media/ from CF R2 were downloaded BEFORE classdata.json
    const idxIntro = callOrder.findIndex((u) => u.includes('/audio/intro.mp3') && u.includes('.r2.dev'));
    const idxDiag = callOrder.findIndex((u) => u.includes('/media/cf_diagram.png') && u.includes('.r2.dev'));
    const idxManifest = callOrder.findIndex((u) => u.endsWith('/classdata.json'));
    assert.ok(idxIntro !== -1 && idxDiag !== -1 && idxManifest !== -1);
    assert.ok(idxIntro < idxManifest && idxDiag < idxManifest, 'CF audio/ and media/ folders must download BEFORE classdata.json');

    // Verify open.maic.chat was NEVER requested for intro.mp3 or cf_diagram.png
    assert.equal(callOrder.some((u) => u.includes('open.maic.chat') && u.includes('intro.mp3')), false);
    assert.equal(callOrder.some((u) => u.includes('open.maic.chat') && u.includes('cf_diagram.png')), false);

    // Verify open.maic.chat WAS requested for ext_photo.jpeg and ext_voice.mp3 (absent from CF)
    assert.ok(callOrder.some((u) => u.includes('open.maic.chat') && u.includes('ext_photo.jpeg')));
    assert.ok(callOrder.some((u) => u.includes('open.maic.chat') && u.includes('ext_voice.mp3')));

    // Verify exact R2 folder structure created in device storage
    assert.equal(await hasCvMediaBlobExact('classrooms/adb10p1/u1/l2/cls_mix_1/audio/intro.mp3'), true);
    assert.equal(await hasCvMediaBlobExact('classrooms/adb10p1/u1/l2/cls_mix_1/audio/ext_voice.mp3'), true);
    assert.equal(await hasCvMediaBlobExact('classrooms/adb10p1/u1/l2/cls_mix_1/media/cf_diagram.png'), true);
    assert.equal(await hasCvMediaBlobExact('classrooms/adb10p1/u1/l2/cls_mix_1/media/ext_photo.jpeg'), true);

    // Verify manifest rewritten to relative audio/ and media/ paths
    assert.equal(pkg.rewrittenManifest.scenes[0].content.canvas.elements[0].src, 'media/cf_diagram.png');
    assert.equal(pkg.rewrittenManifest.scenes[0].content.canvas.elements[1].src, 'media/ext_photo.jpeg');
    assert.equal(pkg.rewrittenManifest.scenes[0].actions[0].audioUrl, 'audio/intro.mp3');
    assert.equal(pkg.rewrittenManifest.scenes[0].actions[1].audioUrl, 'audio/ext_voice.mp3');
  });

  it('3. Honesty Gate: never marks classroom or unit finished if even 1 audio or image fails to download (or returns HTML error)', async () => {
    const manifestJson = {
      id: 'cls_broken',
      scenes: [
        {
          id: 'sc1',
          title: 'مشهد ناقص',
          content: {
            canvas: {
              elements: [{ id: 'img_bad', type: 'image', src: 'http://open.maic.chat/api/classroom-media/cls_broken/media/missing_img.jpeg' }],
            },
          },
          actions: [
            { type: 'speech', text: 'صوت موجود', audioUrl: 'audio/ok.mp3' },
            { type: 'speech', text: 'صوت مفقود', audioUrl: 'http://open.maic.chat/api/classroom-media/cls_broken/audio/missing_voice.mp3' },
          ],
        },
      ],
    };

    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      if (url.includes('/api/r2/classroom-inventory')) {
        if (!url.includes('classroomId=')) {
          return new Response(JSON.stringify({ success: true, classrooms: ['cls_broken'] }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            success: true,
            prefix: 'classrooms/bio10p1/u1/l1/cls_broken',
            manifests: [
              { filename: 'classdata.json', key: 'classrooms/bio10p1/u1/l1/cls_broken/classdata.json', url: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/cls_broken/classdata.json`, size: 300 },
            ],
            audio: [
              { filename: 'ok.mp3', key: 'classrooms/bio10p1/u1/l1/cls_broken/audio/ok.mp3', url: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/cls_broken/audio/ok.mp3`, size: 120 },
            ],
            media: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/classdata.json')) {
        return new Response(JSON.stringify(manifestJson), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('/api/course-v2/')) {
        return new Response(
          JSON.stringify({
            success: true,
            lesson: {
              id: 'les-1',
              lesson_code: 'l1',
              lesson_name: 'الدرس الأول',
              subject_code: 'bio10p1',
              unit_code: 'u1',
              classrooms: [{ classroom_id: 'cls_broken', version: 1 }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('ok.mp3')) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 5, 6]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      if (url.includes('missing_img.jpeg')) {
        // Simulate server returning 200 OK HTML error page instead of image
        return new Response('<html>404 Not Found</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      return new Response('', { status: 404 });
    }) as any;

    const progressEvents: any[] = [];
    await downloadUnit(
      { id: 'c1', slug: 'bio10p1', subject_code: 'bio10p1', title: 'الأحياء' } as any,
      {
        id: 'u1',
        unit_code: 'u1',
        unit_name: 'الوحدة الأولى',
        lessons: [{ id: 'les-1', lesson_code: 'l1', lesson_name: 'الدرس الأول', start_page: 1, end_page: 1 }],
      } as any,
      (p) => progressEvents.push(p),
      { includeClassroom: true, includePages: false }
    );

    const lastProgress = progressEvents[progressEvents.length - 1];
    assert.equal(lastProgress.status, 'error', 'Unit download MUST report error when any classroom audio/image is missing');
    assert.ok((lastProgress.missingAssetsCount || 0) >= 2);
    assert.equal(isUnitDownloaded('bio10p1', 'u1'), false, 'Unit MUST NOT be marked downloaded when incomplete');
    assert.equal(await checkIsClassroomDownloaded('bio10p1', 'u1', 'l1', 'cls_broken'), false);

    const stored = await getCvLocalLesson('bio10p1', 'u1', 'l1', 'cls_broken');
    assert.ok(stored);
    assert.equal(stored!.isComplete, false);
    assert.ok(stored!.missingAssets?.includes('audio/missing_voice.mp3'));
    assert.ok(stored!.missingAssets?.includes('media/missing_img.jpeg'));

    // Offline resolver MUST refuse to serve incomplete classroom
    const offlineResolved = await resolveClassroomData({
      subject: 'bio10p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: 'cls_broken',
      isOnline: false,
    });
    assert.equal(offlineResolved, null, 'Incomplete classroom must NOT resolve offline as complete');
  });

  it('4. Multi-version unit download caches both v1 and v2 independently without asset collisions and plays both offline', async () => {
    const manifests: Record<string, any> = {
      v1_cls: {
        id: 'v1_cls',
        scenes: [
          {
            id: 's1',
            title: 'V1 Scene',
            content: { canvas: { elements: [{ id: 'e1', type: 'image', src: 'slide.png' }] } },
            actions: [{ type: 'speech', text: 'نسخة أولى', audioUrl: 'voice.mp3' }],
          },
        ],
      },
      v2_cls: {
        id: 'v2_cls',
        scenes: [
          {
            id: 's1',
            title: 'V2 Scene',
            content: { canvas: { elements: [{ id: 'e1', type: 'image', src: 'slide.png' }] } },
            actions: [{ type: 'speech', text: 'نسخة ثانية', audioUrl: 'voice.mp3' }],
          },
        ],
      },
    };

    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      if (url.includes('/api/course-v2/')) {
        return new Response(
          JSON.stringify({
            success: true,
            lesson: {
              id: 'les-multi',
              lesson_code: 'l12',
              lesson_name: 'Multi Version Lesson',
              subject_code: 'eng10p1',
              unit_code: 'u2',
              classrooms: [
                { classroom_id: 'v1_cls', version: 1 },
                { classroom_id: 'v2_cls', version: 2 },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/r2/classroom-inventory')) {
        if (!url.includes('classroomId=')) {
          return new Response(JSON.stringify({ success: true, classrooms: ['v1_cls', 'v2_cls'] }), { status: 200 });
        }
        const cId = url.includes('v2_cls') ? 'v2_cls' : 'v1_cls';
        return new Response(
          JSON.stringify({
            success: true,
            prefix: `classrooms/eng10p1/u2/l12/${cId}`,
            manifests: [{ filename: 'classdata.json', key: `classrooms/eng10p1/u2/l12/${cId}/classdata.json`, url: `${R2_COURSES_BASE}/classrooms/eng10p1/u2/l12/${cId}/classdata.json`, size: 200 }],
            audio: [{ filename: 'voice.mp3', key: `classrooms/eng10p1/u2/l12/${cId}/audio/voice.mp3`, url: `${R2_COURSES_BASE}/classrooms/eng10p1/u2/l12/${cId}/audio/voice.mp3`, size: 10 }],
            media: [{ filename: 'slide.png', key: `classrooms/eng10p1/u2/l12/${cId}/media/slide.png`, url: `${R2_COURSES_BASE}/classrooms/eng10p1/u2/l12/${cId}/media/slide.png`, size: 10 }],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/classdata.json')) {
        const cId = url.includes('v2_cls') ? 'v2_cls' : 'v1_cls';
        return new Response(JSON.stringify(manifests[cId]), { status: 200 });
      }
      if (url.endsWith('.mp3')) {
        const marker = url.includes('v2_cls') ? 0x22 : 0x11;
        return new Response(new Uint8Array([0x49, 0x44, 0x33, marker]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      if (url.endsWith('.png')) {
        const marker = url.includes('v2_cls') ? 0x44 : 0x33;
        return new Response(new Uint8Array([0x89, 0x50, 0x4e, marker]), { status: 200, headers: { 'Content-Type': 'image/png' } });
      }
      return new Response('', { status: 404 });
    }) as any;

    await downloadUnit(
      { id: 'c_eng', slug: 'eng10p1', subject_code: 'eng10p1', title: 'English 10' } as any,
      {
        id: 'u2',
        unit_code: 'u2',
        unit_name: 'Unit 2',
        lessons: [{ id: 'les-multi', lesson_code: 'l12', lesson_name: '2.12', start_page: 1, end_page: 1 }],
      } as any,
      undefined,
      { includeClassroom: true, includePages: false }
    );

    assert.equal(isUnitDownloaded('eng10p1', 'u2'), true);
    assert.equal(await checkIsClassroomDownloaded('eng10p1', 'u2', 'l12', 'v1_cls'), true);
    assert.equal(await checkIsClassroomDownloaded('eng10p1', 'u2', 'l12', 'v2_cls'), true);

    const b1 = await getCvMediaBlob('classrooms/eng10p1/u2/l12/v1_cls/audio/voice.mp3');
    const b2 = await getCvMediaBlob('classrooms/eng10p1/u2/l12/v2_cls/audio/voice.mp3');
    assert.ok(b1 && b2);
    assert.equal(new Uint8Array(await b1!.arrayBuffer())[3], 0x11);
    assert.equal(new Uint8Array(await b2!.arrayBuffer())[3], 0x22);

    const r1 = await resolveClassroomData({ subject: 'eng10p1', unit: 'u2', lesson: 'l12', classroomId: 'v1_cls', isOnline: false });
    const r2 = await resolveClassroomData({ subject: 'eng10p1', unit: 'u2', lesson: 'l12', classroomId: 'v2_cls', isOnline: false });
    assert.ok(r1 && r1.isOffline && r1.data.scenes[0].actions[0].audioUrl?.startsWith('blob:'));
    assert.ok(r2 && r2.isOffline && r2.data.scenes[0].actions[0].audioUrl?.startsWith('blob:'));
  });

  it('hydrates dialogue items and clears uncached relative visuals in localClassroomResolver', async () => {
    const cId = 'cls_dialogue_vis';
    const prefix = `classrooms/sci9p1/u1/l1/${cId}`;
    await storeCvMediaBlob(`${prefix}/audio/intro.mp3`, new Blob(['mp3'], { type: 'audio/mpeg' }), 'audio/mpeg');
    await storeCvMediaBlob(`${prefix}/media/cached.png`, new Blob(['png'], { type: 'image/png' }), 'image/png');

    await saveCvLocalLesson({
      lessonKey: buildCvLessonKey('sci9p1', 'u1', 'l1', cId),
      subject: 'sci9p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: cId,
      basePrefix: prefix,
      isComplete: true,
      title: 'Dialogue & Visuals',
      scenesCount: 1,
      sizeBytes: 512,
      downloadedAt: Date.now(),
      mediaFiles: [`${prefix}/audio/intro.mp3`, `${prefix}/media/cached.png`],
      classroomData: {
        scenes: [
          {
            id: 's1',
            content: {
              canvas: {
                elements: [
                  { type: 'image', src: 'media/cached.png' },
                  { type: 'image', src: 'media/uncached.png' },
                ],
              },
            },
            actions: [
              { type: 'spotlight', visualUrl: './media/uncached_spot.png' },
              { type: 'speech', audioUrl: 'audio/intro.mp3', visualUrl: 'media/cached.png' },
            ],
          },
        ],
        dialogue: [
          { type: 'speech', audioUrl: 'audio/intro.mp3', visualUrl: 'media/uncached_dlg.png' },
        ],
        steps: [
          {
            content: {
              canvas: {
                elements: [
                  { type: 'image', src: 'media/cached.png' },
                  { type: 'image', src: 'media/missing_step.png' },
                ],
              },
            },
            actions: [{ type: 'speech', audioUrl: 'audio/intro.mp3', visualUrl: 'media/uncached_step.png' }],
          },
        ],
      },
    });

    const resolved = await resolveClassroomData({
      subject: 'sci9p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: cId,
      isOnline: false,
    });

    assert.ok(resolved && resolved.isOffline);
    const elements = resolved.data.scenes[0].content.canvas.elements;
    assert.ok(elements[0].src.startsWith('blob:'), 'Cached scene image must hydrate to blob:');
    assert.equal(elements[1].src, '', 'Uncached relative image must be cleared instead of leaking dead relative path');
    assert.equal(resolved.data.scenes[0].actions[0].visualUrl, undefined, 'Uncached action visualUrl must be cleared');
    assert.ok(resolved.data.scenes[0].actions[1].audioUrl?.startsWith('blob:'));
    assert.ok(resolved.data.scenes[0].actions[1].visualUrl?.startsWith('blob:'));
    assert.ok(resolved.data.dialogue[0].audioUrl?.startsWith('blob:'), 'Top-level dialogue audio must hydrate to blob:');
    assert.equal(resolved.data.dialogue[0].visualUrl, undefined, 'Uncached dialogue relative visualUrl must be cleared');
    assert.ok(resolved.data.steps[0].content.canvas.elements[0].src.startsWith('blob:'), 'Top-level step image must hydrate to blob:');
    assert.equal(resolved.data.steps[0].content.canvas.elements[1].src, '', 'Uncached step image must be cleared');
    assert.ok(resolved.data.steps[0].actions[0].audioUrl?.startsWith('blob:'), 'Top-level step audio must hydrate to blob:');
    assert.equal(resolved.data.steps[0].actions[0].visualUrl, undefined, 'Uncached step relative visualUrl must be cleared');
  });

  it('forwards custom r2Prefix query parameter to /api/r2/classroom-inventory', async () => {
    let requestedUrl = '';
    globalThis.fetch = (async (input: any) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          success: true,
          prefix: 'classrooms/custom/folder/v1',
          manifests: [{ filename: 'classdata.json', key: 'classrooms/custom/folder/v1/classdata.json', url: `${R2_COURSES_BASE}/classrooms/custom/folder/v1/classdata.json`, size: 50 }],
          audio: [],
          media: [],
          ignoredTtsCount: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as any;

    const inv = await fetchClassroomFolderInventory({
      subject: 'bio10p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: 'v1',
      r2Prefix: '/classrooms/custom/folder/v1/',
    });

    assert.ok(requestedUrl.includes('&prefix=classrooms%2Fcustom%2Ffolder%2Fv1'), `Expected prefix query param in ${requestedUrl}`);
    assert.equal(inv.fromServerInventory, true);
    assert.equal(inv.prefix, 'classrooms/custom/folder/v1');
  });

  it('rejects 200 OK text/html, text/plain, and application/json error responses when fetching binary classroom assets', async () => {
    globalThis.fetch = (async (input: any) => {
      const u = String(input);
      if (u.includes('html-fallback')) {
        return new Response('<html><body>404 Not Found</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      if (u.includes('json-error')) {
        return new Response('{"error":"not found"}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (u.includes('text-error')) {
        return new Response('Not Found', {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return new Response(new Uint8Array([0x49, 0x44, 0x33]), {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      });
    }) as any;

    const rejected = await fetchBinaryWithPriority(
      [`${R2_COURSES_BASE}/html-fallback.mp3`, `${R2_COURSES_BASE}/json-error.mp3`, `${R2_COURSES_BASE}/text-error.mp3`],
      'audio/mpeg'
    );
    assert.equal(rejected, null, 'Non-binary 200 OK responses must be rejected when expecting audio/mpeg');

    const accepted = await fetchBinaryWithPriority(
      [`${R2_COURSES_BASE}/html-fallback.mp3`, `${R2_COURSES_BASE}/json-error.mp3`, `${R2_COURSES_BASE}/valid.mp3`],
      'audio/mpeg'
    );
    assert.ok(accepted && accepted.resolvedUrl.endsWith('/valid.mp3'));
  });

  it('returns 503 on transient offline sync errors even in NODE_ENV=test while treating DB constraint errors idempotently', async () => {
    const routes: Record<string, any> = {};
    const mockApp = {
      post(path: string, ...handlers: any[]) {
        routes[`POST ${path}`] = handlers[handlers.length - 1];
      },
      get(path: string, ...handlers: any[]) {
        routes[`GET ${path}`] = handlers[handlers.length - 1];
      },
    };

    let nextError: any = { status: 503, message: 'Service Unavailable' };
    const mockSupabase = {
      from() {
        return {
          upsert: async () => ({ error: nextError }),
        };
      },
    };

    registerOfflineSyncRoutes(mockApp, () => mockSupabase);
    const handler = routes['POST /api/v1/sync/offline_event'];
    assert.ok(typeof handler === 'function');

    const invoke = async (id: string) => {
      let statusCode = 200;
      let body: any = null;
      const req: any = {
        headers: { 'x-idempotency-key': id },
        body: { id, actionType: 'LESSON_PROGRESS', payload: { studentId: 'stu-1', lessonId: 'les-1', progressPercent: 100 } },
      };
      const res: any = {
        status(code: number) { statusCode = code; return this; },
        json(data: any) { body = data; return this; },
      };
      await handler(req, res);
      return { statusCode, body };
    };

    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      const first = await invoke('evt-retry-regression-1');
      assert.equal(first.statusCode, 503, 'HTTP 503 failure must return 503 even under NODE_ENV=test');
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }

    nextError = null;
    const retry = await invoke('evt-retry-regression-1');
    assert.equal(retry.statusCode, 200, 'Retry with same idempotency key after recovery must succeed');

    const dup = await invoke('evt-retry-regression-1');
    assert.equal(dup.statusCode, 409, 'Subsequent duplicate after 200 must return 409 idempotent');

    nextError = { code: '23503', message: 'violates foreign key constraint' };
    const fkEvt = await invoke('evt-fk-constraint-1');
    assert.equal(fkEvt.statusCode, 200, 'Non-transient Postgres FK error must remain idempotent 200');
  });

  it('normalizes steps and dialogue for online playback and resolves steps-only manifests offline', async () => {
    const cId = 'steps_only_cls';
    const prefix = `classrooms/chem10p1/u1/l1/${cId}`;
    await storeCvMediaBlob(`${prefix}/audio/step1.mp3`, new Blob(['mp3'], { type: 'audio/mpeg' }), 'audio/mpeg');
    await storeCvMediaBlob(`${prefix}/media/fig1.png`, new Blob(['png'], { type: 'image/png' }), 'image/png');

    await saveCvLocalLesson({
      lessonKey: buildCvLessonKey('chem10p1', 'u1', 'l1', cId),
      subject: 'chem10p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: cId,
      basePrefix: prefix,
      isComplete: true,
      title: 'Steps Only Classroom',
      scenesCount: 0,
      sizeBytes: 256,
      downloadedAt: Date.now(),
      mediaFiles: [`${prefix}/audio/step1.mp3`, `${prefix}/media/fig1.png`],
      classroomData: {
        steps: [
          {
            content: { canvas: { elements: [{ type: 'image', src: 'media/fig1.png' }] } },
            actions: [{ type: 'speech', audioUrl: 'audio/step1.mp3' }],
          },
        ],
      },
    });

    const resolved = await resolveClassroomData({
      subject: 'chem10p1',
      unit: 'u1',
      lesson: 'l1',
      classroomId: cId,
      isOnline: false,
    });
    assert.ok(resolved && resolved.isOffline, 'Steps-only manifest must resolve cleanly offline without scenes array');
    assert.ok(resolved.data.steps[0].content.canvas.elements[0].src.startsWith('blob:'));
    assert.ok(resolved.data.steps[0].actions[0].audioUrl?.startsWith('blob:'));

    const onlineNorm: any = normalizeClassroomForOnlinePlayback(
      {
        steps: [
          {
            content: { canvas: { elements: [{ type: 'image', src: 'https://open.maic.chat/files/fig1.png' }] } },
            actions: [{ type: 'speech', audioUrl: 'https://open.maic.chat/files/step1.mp3' }],
          },
        ],
        dialogue: [{ type: 'speech', audioUrl: 'step1.mp3', visualUrl: 'fig1.png' }],
      } as any,
      'chem10p1',
      'u1',
      'l1',
      cId
    );
    assert.equal(
      onlineNorm.steps[0].content.canvas.elements[0].src,
      `${R2_COURSES_BASE}/classrooms/chem10p1/u1/l1/${cId}/media/fig1.png`
    );
    assert.equal(
      onlineNorm.steps[0].actions[0].audioUrl,
      `${R2_COURSES_BASE}/classrooms/chem10p1/u1/l1/${cId}/audio/step1.mp3`
    );
    assert.equal(
      onlineNorm.dialogue[0].audioUrl,
      `${R2_COURSES_BASE}/classrooms/chem10p1/u1/l1/${cId}/audio/step1.mp3`
    );
    assert.equal(
      onlineNorm.dialogue[0].visualUrl,
      `${R2_COURSES_BASE}/classrooms/chem10p1/u1/l1/${cId}/media/fig1.png`
    );
  });

  it('downloads and removes a single lesson without marking sibling lessons or whole unit downloaded', async () => {
    const manifest = {
      scenes: [
        {
          id: 's1',
          content: { canvas: { elements: [{ type: 'image', src: 'media/fig.png' }] } },
          actions: [{ type: 'speech', audioUrl: 'audio/v1.mp3' }],
        },
      ],
    };

    globalThis.fetch = (async (input: any) => {
      const u = String(input);
      if (u.includes('/api/course-v2/')) {
        const subj = u.includes('phy10p1') ? 'phy10p1' : 'math10p1';
        return new Response(
          JSON.stringify({
            success: true,
            lesson: {
              id: 'les-1',
              lesson_code: 'l1',
              lesson_name: 'Lesson 1',
              subject_code: subj,
              unit_code: 'u1',
              classrooms: [{ classroom_id: 'single_cls' }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/api/r2/classroom-inventory')) {
        const subj = u.includes('phy10p1') ? 'phy10p1' : 'math10p1';
        return new Response(
          JSON.stringify({
            success: true,
            prefix: `classrooms/${subj}/u1/l1/single_cls`,
            manifests: [{ filename: 'classdata.json', key: `classrooms/${subj}/u1/l1/single_cls/classdata.json`, url: `${R2_COURSES_BASE}/classrooms/${subj}/u1/l1/single_cls/classdata.json`, size: 100 }],
            audio: [{ filename: 'v1.mp3', key: `classrooms/${subj}/u1/l1/single_cls/audio/v1.mp3`, url: `${R2_COURSES_BASE}/classrooms/${subj}/u1/l1/single_cls/audio/v1.mp3`, size: 10 }],
            media: [{ filename: 'fig.png', key: `classrooms/${subj}/u1/l1/single_cls/media/fig.png`, url: `${R2_COURSES_BASE}/classrooms/${subj}/u1/l1/single_cls/media/fig.png`, size: 10 }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.endsWith('/classdata.json')) {
        return new Response(JSON.stringify(manifest), { status: 200 });
      }
      if (u.endsWith('.mp3')) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      if (u.endsWith('.png')) {
        return new Response(new Uint8Array([0x89, 0x50, 0x4e]), { status: 200, headers: { 'Content-Type': 'image/png' } });
      }
      return new Response('', { status: 404 });
    }) as any;

    const unitObj: any = {
      id: 'u1',
      unit_code: 'u1',
      unit_name: 'Unit 1',
      lessons: [
        { id: 'les-1', lesson_code: 'l1', lesson_name: 'L1', start_page: 1, end_page: 0 },
        { id: 'les-2', lesson_code: 'l2', lesson_name: 'L2', start_page: 2, end_page: 2 },
      ],
    };

    const res = await downloadSingleLesson(
      { id: 'math10p1', slug: 'math10p1', subject_code: 'math10p1', title: 'Math 10' } as any,
      unitObj,
      unitObj.lessons[0],
      undefined,
      { includeClassroom: true, includePages: false }
    );

    assert.equal(res.status, 'completed');
    assert.equal(isUnitDownloaded('math10p1', 'u1'), false, 'Single-lesson download must not mark whole unit downloaded');
    assert.equal(getLessonOfflineStatus('math10p1', 'u1', 'l1').isDownloaded, true);
    assert.equal(getLessonOfflineStatus('math10p1', 'u1', 'l2').isDownloaded, false);
    assert.equal(getCourseDailyDownloadStatus('math10p1').downloadedToday, true);
    assert.equal(
      getCourseDailyDownloadStatus('math10p1', Date.now() + OFFLINE_LESSON_TTL_MS + 1000).downloadedToday,
      false,
      'Daily quota must expire after 1 day (24h)'
    );

    // Second different lesson in the same course on the same day must be blocked (1 lesson / course / day)
    const blocked = await downloadSingleLesson(
      { id: 'math10p1', slug: 'math10p1', subject_code: 'math10p1', title: 'Math 10' } as any,
      unitObj,
      unitObj.lessons[1],
      undefined,
      { includeClassroom: true, includePages: false }
    );
    assert.equal(blocked.status, 'error');
    assert.equal(getLessonOfflineStatus('math10p1', 'u1', 'l2').isDownloaded, false);

    // Deleting l1 frees storage, while daily quota for math10p1 stays consumed today
    await removeLessonOffline('math10p1', 'u1', 'l1');
    assert.equal(getLessonOfflineStatus('math10p1', 'u1', 'l1').isDownloaded, false);
    assert.equal(await checkIsClassroomDownloaded('math10p1', 'u1', 'l1', 'single_cls'), false);

    // A different course still gets its own 1-lesson-per-day quota
    const otherCourse = await downloadSingleLesson(
      { id: 'phy10p1', slug: 'phy10p1', subject_code: 'phy10p1', title: 'Physics 10' } as any,
      unitObj,
      unitObj.lessons[0],
      undefined,
      { includeClassroom: true, includePages: false }
    );
    assert.equal(otherCourse.status, 'completed');
    assert.equal(getCourseDailyDownloadStatus('phy10p1').downloadedToday, true);

    // Expired 1-day lesson metadata must report not downloaded
    const rawMetaKey = 'offline_lesson_phy10p1_u1_l1';
    const metaObj = JSON.parse(localStorage.getItem(rawMetaKey) || '{}');
    metaObj.expiresAt = Date.now() - 1000;
    localStorage.setItem(rawMetaKey, JSON.stringify(metaObj));
    assert.equal(getLessonOfflineStatus('phy10p1', 'u1', 'l1').isDownloaded, false);
  });

  it('CourseOverview uses 1-line minimal lesson list with state management, Feature Manager, and xAPI monitoring; CourseListV2 removes heavy blur/stagger bloat', () => {
    const overview = fs.readFileSync('src/components/CourseOverview.tsx', 'utf8');
    assert.ok(overview.includes('handleDownloadLesson') && overview.includes('handleRemoveLessonDownload'));
    assert.ok(overview.includes('LessonListRow') && overview.includes('LessonDownloadUiState'));
    assert.ok(overview.includes('useFeaturesMap') && overview.includes('studentTrackingAgent.recordXApiActivity'));
    assert.equal(overview.includes('setSelectiveModalUnit'), false, 'Unit download modal must be removed');
    assert.equal(overview.includes('handleDownloadUnit'), false, 'Unit download handler must be removed');
    assert.equal(overview.includes('اسأل المعلم الذكي DeepTutor عن:'), false, 'Per-lesson AI shortcut must be removed from list');
    assert.equal(overview.includes('فتح غرفة مذاكرة وأنشطة لـ:'), false, 'Per-lesson StudyParty shortcut must be removed from list');
    assert.equal(overview.includes('أنشطة وتدريبات'), false, 'Redundant per-lesson subtitle pill must be removed');
    assert.equal(overview.includes('استذكار بدون استهلاك نت'), false, 'Redundant per-lesson offline promo pill must be removed');
    assert.equal(overview.includes('درس رقمي تفاعلي'), false, 'Redundant per-lesson placeholder pill must be removed');
    assert.equal(overview.includes('دروس ومحتوى الوحدة'), false, 'Redundant expanded unit banner strip must be removed');
    assert.equal(overview.includes('مركز المذاكرة الذكية للمقرر'), false, 'Bloated AI hub card above units must be removed');

    const courseList = fs.readFileSync('src/pages/CourseListV2.tsx', 'utf8');
    assert.equal(courseList.includes('<StudentTrackingSummaryCard'), false, 'CourseListV2 must not inject tracking banner above courses grid');
    assert.equal(courseList.includes('staggerChildren'), false, 'CourseListV2 must not use Framer Motion grid stagger');
    assert.ok(courseList.includes('studentTrackingAgent.recordXApiActivity'), 'CourseListV2 must record course selection via xAPI');

    const expoApp = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');
    assert.equal(expoApp.includes('styles.offlineBanner'), false, 'Duplicate red native offline strip must be removed');
    assert.ok(expoApp.includes('nativeSyncQueue.setAuthTokenProvider'), 'Expo shell must wire auth token provider for offline sync queue');
    assert.ok(expoApp.includes('DELETE_LESSON_OFFLINE') && expoApp.includes('offline_lesson_'), 'Expo shell must sync single-lesson offline deletions');
    const indicator = fs.readFileSync('src/components/OfflineIndicator.tsx', 'utf8');
    assert.ok(indicator.includes('isMobileApp') && indicator.includes('!isOnline && !isNativePhone'), 'WebView must suppress duplicate yellow offline pill on phone');

    const nativeSheet = fs.readFileSync('lms-yemen-expo/components/NativeOfflineSheet.tsx', 'utf8');
    assert.ok(nativeSheet.includes('24 ساعة') && nativeSheet.includes('unit.singleLesson'), 'NativeOfflineSheet must render 24h single-lesson status');
    const nativeStorage = fs.readFileSync('lms-yemen-expo/services/nativeOfflineStorage.ts', 'utf8');
    assert.ok(nativeStorage.includes('u?.expiresAt') && nativeStorage.includes('targetLesson'), 'nativeOfflineStorage must prune expired 24h lessons and support single-lesson deletes');
  });

  it('emits granular progress (10% -> intermediate -> 100%), persists state across remounts, and cleans stale downloading locks on cold boot', async () => {
    const manifest = {
      id: 'prog_cls',
      scenes: [
        {
          id: 's1',
          actions: [
            { type: 'speech', audioUrl: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/prog_cls/audio/a1.mp3` },
            { type: 'image', visualUrl: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/prog_cls/media/img1.png` },
          ],
        },
      ],
    };

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u.includes('/api/course-v2/lessons/')) {
        return new Response(
          JSON.stringify({
            success: true,
            lesson: {
              id: 'les-prog-1',
              lesson_code: 'l1',
              lesson_name: 'Bio L1',
              subject_code: 'bio10p1',
              unit_code: 'u1',
              start_page: 1,
              end_page: 2,
              classrooms: [{ classroom_id: 'prog_cls', version: 1 }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/api/r2/classroom-inventory')) {
        return new Response(
          JSON.stringify({
            success: true,
            prefix: 'classrooms/bio10p1/u1/l1/prog_cls',
            manifests: [{ filename: 'classdata.json', key: 'classrooms/bio10p1/u1/l1/prog_cls/classdata.json', url: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/prog_cls/classdata.json`, size: 100 }],
            audio: [{ filename: 'a1.mp3', key: 'classrooms/bio10p1/u1/l1/prog_cls/audio/a1.mp3', url: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/prog_cls/audio/a1.mp3`, size: 10 }],
            media: [{ filename: 'img1.png', key: 'classrooms/bio10p1/u1/l1/prog_cls/media/img1.png', url: `${R2_COURSES_BASE}/classrooms/bio10p1/u1/l1/prog_cls/media/img1.png`, size: 10 }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.endsWith('/classdata.json')) {
        return new Response(JSON.stringify(manifest), { status: 200 });
      }
      if (u.endsWith('.mp3')) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
      }
      if (u.endsWith('.png') || u.endsWith('.webp')) {
        return new Response(new Uint8Array([0x89, 0x50, 0x4e]), { status: 200, headers: { 'Content-Type': 'image/png' } });
      }
      return new Response('', { status: 404 });
    }) as any;

    const observedPercents: number[] = [];
    const subscribedSnapshots: number[] = [];
    const unsub = subscribeLessonDownloadStates('bio10p1', (states) => {
      const st = states['u1/l1'];
      if (st) subscribedSnapshots.push(st.percent);
    });

    const unitObj: any = {
      id: 'u1',
      unit_code: 'u1',
      unit_name: 'Unit 1',
      lessons: [{ id: 'les-prog-1', lesson_code: 'l1', lesson_name: 'Bio L1', start_page: 1, end_page: 2 }],
    };

    const res = await downloadSingleLesson(
      { id: 'bio10p1', slug: 'bio10p1', subject_code: 'bio10p1', title: 'Bio 10' } as any,
      unitObj,
      unitObj.lessons[0],
      (p) => observedPercents.push(p.percent),
      { includeClassroom: true, includePages: true }
    );
    unsub();

    assert.equal(res.status, 'completed');
    assert.equal(res.percent, 100);
    assert.ok(
      observedPercents.some((pct) => pct > 10 && pct < 100),
      `Expected intermediate progress values between 10 and 100, got: ${JSON.stringify(observedPercents)}`
    );
    assert.ok(subscribedSnapshots.includes(100), 'Subscriber should receive final 100% state');

    // Persisted state survives remounts
    const persistedAfter = getCourseLessonDownloadStates('bio10p1');
    assert.equal(persistedAfter['u1/l1']?.status, 'completed');
    assert.equal(persistedAfter['u1/l1']?.percent, 100);

    // Simulate a stale 'downloading' lock left behind from a previous boot session
    const rawMap = JSON.parse(localStorage.getItem('lms_lesson_download_state_v1') || '{}');
    rawMap['bio10p1::u1/l2'] = {
      courseSlug: 'bio10p1',
      unitCode: 'u1',
      lessonCode: 'l2',
      status: 'downloading',
      percent: 10,
      updatedAt: Date.now() - 1000,
      bootSessionId: 'previous_dead_boot_session',
    };
    localStorage.setItem('lms_lesson_download_state_v1', JSON.stringify(rawMap));

    const recovered = getCourseLessonDownloadStates('bio10p1');
    assert.equal(recovered['u1/l2']?.status, 'paused_or_interrupted');
    assert.equal(recovered['u1/l2']?.percent, 10);

    clearLessonDownloadState('bio10p1', 'u1', 'l2');
    assert.equal(getCourseLessonDownloadStates('bio10p1')['u1/l2'], undefined);
  });
});
