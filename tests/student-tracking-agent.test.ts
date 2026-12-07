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
  __LMS_IS_CONNECTED__: true,
};

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { setFeatureEnabled, resetFeatureOverride } from '../src/features/core/featureManager';
import {
  clearTrackingQueue,
  getPendingTrackingCount,
  getQueuedTrackingItems,
} from '../src/features/student-tracking/trackingQueueStorage';
import { StudentTrackingAgent } from '../src/features/student-tracking/agent/StudentTrackingAgent';

describe('StudentTrackingAgent Lifecycle & Online/Offline Sync', () => {
  let postedCalls: Array<{ url: string; body: any }> = [];

  beforeEach(async () => {
    (globalThis as any).window.localStorage.clear();
    (globalThis as any).window.__LMS_IS_CONNECTED__ = true;
    resetFeatureOverride('student-tracking');
    await clearTrackingQueue();
    postedCalls = [];
  });

  it('1. Respects Feature Manager: no-ops when student-tracking is disabled', async () => {
    setFeatureEnabled('student-tracking', false);
    const agent = new StudentTrackingAgent({
      getAccessToken: async () => 'tok-1',
      getUserId: () => 'student-1',
      fetcher: async (url, init) => {
        postedCalls.push({ url: String(url), body: JSON.parse(String(init?.body || '{}')) });
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const handle = await agent.startSession({
      courseSlug: 'bio10p1',
      unitCode: 'u1',
      lessonCode: 'l1',
      activityType: 'classrooms',
    });
    assert.strictEqual(handle, null);
    assert.strictEqual(postedCalls.length, 0);
    assert.strictEqual(await getPendingTrackingCount(), 0);
  });

  it('2. Online session dispatches xAPI initialized + experienced + completed directly to backend', async () => {
    setFeatureEnabled('student-tracking', true);
    const agent = new StudentTrackingAgent({
      getAccessToken: async () => 'tok-online',
      getUserId: () => 'student-1',
      fetcher: async (url, init) => {
        postedCalls.push({ url: String(url), body: JSON.parse(String(init?.body || '{}')) });
        return new Response(JSON.stringify({ success: true, syncedSessions: 1, syncedStatements: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const handle = await agent.startSession({
      courseSlug: 'bio10p1',
      unitCode: 'u1',
      lessonCode: 'l1',
      activityType: 'classrooms',
      assetSource: 'online_r2',
    });
    assert.ok(handle);
    assert.strictEqual(handle?.connectivityMode, 'online');

    await agent.recordXApiActivity({
      verb: 'experienced',
      activityId: 'bio10p1/u1/l1/classrooms',
      activityType: 'classrooms',
      assetSource: 'online_r2',
      courseSlug: 'bio10p1',
      unitCode: 'u1',
      lessonCode: 'l1',
    });

    await agent.endSession({ completed: true, progressPercent: 100 });

    const sessionCalls = postedCalls.filter((c) => c.url.includes('/api/tracking/session'));
    const eventCalls = postedCalls.filter((c) => c.url.includes('/api/tracking/events'));
    assert.ok(sessionCalls.length >= 2, 'Expected start and end session calls');
    assert.ok(eventCalls.length >= 2, 'Expected xAPI initialized/experienced/completed calls');
    assert.strictEqual(sessionCalls[0].body.connectivityMode, 'online');
    assert.strictEqual(await getPendingTrackingCount(), 0);
  });

  it('3. Offline CourseViewer2 session queues xAPI statements & session locally and auto-flushes on reconnect', async () => {
    setFeatureEnabled('student-tracking', true);
    (globalThis as any).window.__LMS_IS_CONNECTED__ = false;

    const agent = new StudentTrackingAgent({
      getAccessToken: async () => 'tok-offline',
      getUserId: () => 'student-1',
      fetcher: async (url, init) => {
        postedCalls.push({ url: String(url), body: JSON.parse(String(init?.body || '{}')) });
        return new Response(
          JSON.stringify({ success: true, syncedSessions: 1, syncedStatements: 2, duplicateCount: 0 }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      },
    });

    const handle = await agent.startSession({
      courseSlug: 'chem10p1',
      unitCode: 'u2',
      lessonCode: 'l3',
      activityType: 'printed',
      assetSource: 'courseviewer2_localdb',
    });
    assert.ok(handle);
    assert.strictEqual(handle?.connectivityMode, 'offline');
    assert.strictEqual(handle?.assetSource, 'courseviewer2_localdb');

    await agent.recordXApiActivity({
      verb: 'interacted',
      activityId: 'chem10p1/u2/l3/printed',
      activityType: 'printed',
      assetSource: 'courseviewer2_localdb',
      courseSlug: 'chem10p1',
      unitCode: 'u2',
      lessonCode: 'l3',
    });
    await agent.endSession({ completed: true, progressPercent: 100 });

    assert.strictEqual(postedCalls.length, 0, 'Must not hit network while offline');
    const queued = await getQueuedTrackingItems();
    assert.ok(queued.length >= 3, 'Session + xAPI statements must be queued offline');
    assert.ok(queued.every((q) => q.connectivityMode === 'offline'));

    // Reconnect and flush
    (globalThis as any).window.__LMS_IS_CONNECTED__ = true;
    const syncRes = await agent.syncOfflineQueue();
    assert.strictEqual(syncRes.success, true);
    assert.ok(syncRes.syncedCount >= 3);
    assert.strictEqual(await getPendingTrackingCount(), 0);

    const syncCalls = postedCalls.filter((c) => c.url.includes('/api/tracking/sync'));
    assert.strictEqual(syncCalls.length, 1);
    assert.strictEqual(syncCalls[0].body.sessions.length, 1);
    assert.ok(syncCalls[0].body.statements.length >= 2);
  });

  it('4. flushActiveSessionOnPageHide persists active session & suspended xAPI statement synchronously', async () => {
    setFeatureEnabled('student-tracking', true);
    (globalThis as any).window.__LMS_IS_CONNECTED__ = false;

    const agent = new StudentTrackingAgent({ getUserId: () => 'student-1' });
    await agent.startSession({
      courseSlug: 'math10p1',
      unitCode: 'u1',
      lessonCode: 'l2',
      activityType: 'lesson',
      assetSource: 'courseviewer2_localdb',
    });

    await clearTrackingQueue();
    agent.flushActiveSessionOnPageHide();

    assert.strictEqual(agent.getStatusSnapshot().pendingSyncCount, 2);
    const queued = await getQueuedTrackingItems();
    assert.strictEqual(queued.length, 2);
    assert.ok(queued.some((q) => q.kind === 'study_session'));
    assert.ok(queued.some((q) => q.kind === 'xapi_statement' && q.payload.verb === 'suspended'));
  });

  it('5. Lifecycle mutex serializes overlapping startSession and endSession transitions', async () => {
    setFeatureEnabled('student-tracking', true);
    (globalThis as any).window.__LMS_IS_CONNECTED__ = false;

    const agent = new StudentTrackingAgent({ getUserId: () => 'student-1' });
    const [h1, h2] = await Promise.all([
      agent.startSession({ courseSlug: 'c1', unitCode: 'u1', lessonCode: 'l1' }),
      agent.startSession({ courseSlug: 'c1', unitCode: 'u1', lessonCode: 'l2' }),
    ]);

    assert.ok(h1 && h2);
    assert.strictEqual(agent.getStatusSnapshot().activeSession?.lessonCode, 'l2');
    await agent.endSession({ completed: false });
    assert.strictEqual(agent.getStatusSnapshot().activeSession, null);
  });
});
