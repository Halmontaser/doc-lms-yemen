const mockStorage: Record<string, string> = {};
const listenersMap = new Map<string, Set<Function>>();
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => (mockStorage[key] !== undefined ? mockStorage[key] : null),
    setItem: (key: string, val: string) => {
      mockStorage[key] = String(val);
    },
    removeItem: (key: string) => {
      delete mockStorage[key];
    },
    clear: () => {
      Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    },
  },
  addEventListener: (evt: string, fn: Function) => {
    if (!listenersMap.has(evt)) listenersMap.set(evt, new Set());
    listenersMap.get(evt)!.add(fn);
  },
  removeEventListener: (evt: string, fn: Function) => {
    listenersMap.get(evt)?.delete(fn);
  },
  dispatchEvent: (evt: any) => {
    const type = typeof evt === 'string' ? evt : evt?.type;
    listenersMap.get(type)?.forEach((fn) => fn(evt));
    return true;
  },
  __LMS_IS_CONNECTED__: false,
};

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import * as cvStorage from '../src/lib/courseviewerStorage';
import { setFeatureEnabled } from '../src/features/core/featureManager';
import {
  clearTrackingQueue,
  getQueuedTrackingItems,
} from '../src/features/student-tracking/trackingQueueStorage';
import {
  bindCourseViewer2TrackingBridge,
  emitCourseViewerAssetEvent,
  resolveVerbFromInteraction,
} from '../src/features/student-tracking/courseviewer2Bridge';
import { StudentTrackingAgent } from '../src/features/student-tracking/agent/StudentTrackingAgent';
import { resolveFlashcardCompletion } from '../src/components/renderers/FlashcardDeck';

describe('CourseViewer2 & Local Asset Tracking Integration', () => {
  beforeEach(async () => {
    (globalThis as any).window.localStorage.clear();
    (globalThis as any).window.__LMS_IS_CONNECTED__ = false;
    setFeatureEnabled('student-tracking', true);
    await clearTrackingQueue();
  });

  it('1. getCvInventorySummary degrades safely in Node/non-IDB environment', async () => {
    assert.strictEqual(typeof (cvStorage as any).getCvInventorySummary, 'function');
    const list = await (cvStorage as any).getCvInventorySummary();
    assert.ok(Array.isArray(list));
    assert.strictEqual(list.length, 0);
  });

  it('2. CourseViewer2 bridge captures local classroom/pages asset events as offline courseviewer2_localdb xAPI statements', async () => {
    const agent = new StudentTrackingAgent({ getUserId: () => 'student-1' });
    const unbind = bindCourseViewer2TrackingBridge(agent);

    try {
      emitCourseViewerAssetEvent({
        activityType: 'classrooms',
        action: 'scene_played',
        subject: 'bio10p1',
        unit: 'u1',
        lesson: 'l1',
        classroomId: '1v_nRmh_wh',
        isOfflinePlaying: true,
        sceneIndex: 2,
      });

      // Allow async enqueue to settle
      await new Promise((r) => setTimeout(r, 30));
      const queued = await getQueuedTrackingItems();
      assert.strictEqual(queued.length, 1);
      assert.strictEqual(queued[0].kind, 'xapi_statement');
      assert.strictEqual(queued[0].assetSource, 'courseviewer2_localdb');
      assert.strictEqual(queued[0].connectivityMode, 'offline');
      assert.strictEqual(queued[0].payload.verb, 'experienced');
    } finally {
      unbind();
    }
  });

  it('3. CourseViewer2 bridge accepts trusted courseviewer.lms-yemen.com postMessage and ignores untrusted origins', async () => {
    const agent = new StudentTrackingAgent({ getUserId: () => 'student-1' });
    const unbind = bindCourseViewer2TrackingBridge(agent);

    try {
      // Untrusted origin -> ignored
      (globalThis as any).window.dispatchEvent({
        type: 'message',
        origin: 'https://evil.example.com',
        data: { type: 'COURSEVIEWER_EVENT', verb: 'completed', activityId: 'hack' },
      });

      // Trusted courseviewer origin -> recorded
      (globalThis as any).window.dispatchEvent({
        type: 'message',
        origin: 'https://courseviewer.lms-yemen.com',
        data: {
          type: 'COURSEVIEWER_EVENT',
          verb: 'completed',
          activityId: 'phy10p1/u1/l2/classrooms',
          activityType: 'classrooms',
          courseSlug: 'phy10p1',
          unitCode: 'u1',
          lessonCode: 'l2',
          durationSeconds: 150,
        },
      });

      await new Promise((r) => setTimeout(r, 30));
      const queued = await getQueuedTrackingItems();
      assert.strictEqual(queued.length, 1);
      assert.strictEqual(queued[0].assetSource, 'cloudflare_iframe');
      assert.strictEqual(queued[0].payload.verb, 'completed');
    } finally {
      unbind();
    }
  });

  it('4. resolveVerbFromInteraction maps quiz/exam scores accurately and bridge ref-counting prevents double capture', async () => {
    const passRes = resolveVerbFromInteraction('submit_quiz', { score: 85 });
    assert.strictEqual(passRes.verb, 'passed');
    assert.strictEqual(passRes.success, true);
    assert.strictEqual(passRes.maxScore, 100);

    const failRes = resolveVerbFromInteraction('submit_quiz', { score: 30 });
    assert.strictEqual(failRes.verb, 'failed');
    assert.strictEqual(failRes.success, false);

    const agent = new StudentTrackingAgent({ getUserId: () => 'student-1' });
    const unbindA = bindCourseViewer2TrackingBridge(agent);
    const unbindB = bindCourseViewer2TrackingBridge(agent);
    try {
      emitCourseViewerAssetEvent({
        activityType: 'questions',
        action: 'submit_quiz',
        subject: 'math10p1',
        unit: 'u1',
        lesson: 'l1',
        isOfflinePlaying: true,
        metadata: { score: 92 },
      });
      await new Promise((r) => setTimeout(r, 30));
      const queued = await getQueuedTrackingItems();
      assert.strictEqual(queued.length, 1, 'Dual bridge bind must not duplicate events');
      assert.strictEqual(queued[0].payload.verb, 'passed');
      assert.strictEqual(queued[0].payload.score, 92);
    } finally {
      unbindB();
      unbindA();
    }
  });

  it('5. resolveFlashcardCompletion requires visiting all cards once without false trigger on backward wrap', () => {
    const visited = new Set<number>([0]);
    assert.strictEqual(resolveFlashcardCompletion(visited, 2, 3, false), false);
    assert.strictEqual(resolveFlashcardCompletion(visited, 1, 3, false), true);
    assert.strictEqual(resolveFlashcardCompletion(visited, 0, 3, true), false);
  });
});
