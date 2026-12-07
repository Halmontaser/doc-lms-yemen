// Setup window & localStorage mock before module imports
const mockStorage: Record<string, string> = {};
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
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
  __LMS_IS_CONNECTED__: false,
};

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  buildXApiStatement,
  XAPI_VERB_IRIS,
} from '../src/features/student-tracking/xapiBuilder';
import {
  enqueueTrackingItem,
  getQueuedTrackingItems,
  removeQueuedTrackingItems,
  getPendingTrackingCount,
  saveLocalTrackingSummary,
  getLocalTrackingSummary,
  clearTrackingQueue,
} from '../src/features/student-tracking/trackingQueueStorage';
import { xapiLite } from '../src/services/xapiService';

describe('xAPI Statement Builder & Offline Tracking Queue', () => {
  beforeEach(async () => {
    (globalThis as any).window.localStorage.clear();
    (globalThis as any).window.__LMS_IS_CONNECTED__ = false;
    await clearTrackingQueue();
  });

  it('1. buildXApiStatement builds canonical xAPI IRIs and online/offline provenance', () => {
    const stmt = buildXApiStatement({
      verb: 'completed',
      activityId: 'bio10p1/u1/l1/classrooms',
      activityType: 'classrooms',
      connectivityMode: 'offline',
      assetSource: 'courseviewer2_localdb',
      courseSlug: 'bio10p1',
      unitCode: 'u1',
      lessonCode: 'l1',
      sessionId: 'sess-123',
      durationSeconds: 185,
      score: 90,
      maxScore: 100,
      completion: true,
      success: true,
      metadata: { classroom_id: '1v_nRmh_wh', lesson_title: 'الخلية الحيوانية' },
    });

    assert.ok(stmt.clientStatementId.startsWith('xapi_'));
    assert.strictEqual(stmt.verb, 'completed');
    assert.strictEqual(stmt.verbIri, XAPI_VERB_IRIS.completed);
    assert.ok(stmt.objectIri.includes('bio10p1/u1/l1/classrooms'));
    assert.strictEqual(stmt.connectivityMode, 'offline');
    assert.strictEqual(stmt.assetSource, 'courseviewer2_localdb');
    assert.strictEqual(stmt.queuedOffline, true);
    assert.strictEqual(stmt.durationIso, 'PT185S');
    assert.strictEqual(stmt.contextExtensions['https://lms-yemen.com/xapi/ext/connectivity_mode'], 'offline');
    assert.strictEqual(stmt.contextExtensions['https://lms-yemen.com/xapi/ext/asset_source'], 'courseviewer2_localdb');
  });

  it('2. trackingQueueStorage persists, deduplicates by clientId, and removes synced items cleanly', async () => {
    await enqueueTrackingItem({
      clientId: 'evt-1',
      kind: 'xapi_statement',
      payload: { verb: 'initialized', activityId: 'chem10/u1/l1' },
      connectivityMode: 'offline',
      assetSource: 'courseviewer2_localdb',
      occurredAt: '2026-12-07T01:00:00.000Z',
    });
    // Duplicate clientId must replace/deduplicate cleanly
    await enqueueTrackingItem({
      clientId: 'evt-1',
      kind: 'xapi_statement',
      payload: { verb: 'completed', activityId: 'chem10/u1/l1' },
      connectivityMode: 'offline',
      assetSource: 'courseviewer2_localdb',
      occurredAt: '2026-12-07T01:05:00.000Z',
    });
    await enqueueTrackingItem({
      clientId: 'sess-1',
      kind: 'study_session',
      payload: { clientSessionId: 'sess-1', activeSeconds: 120 },
      connectivityMode: 'offline',
      assetSource: 'courseviewer2_localdb',
      occurredAt: '2026-12-07T01:05:00.000Z',
    });

    assert.strictEqual(await getPendingTrackingCount(), 2);
    const items = await getQueuedTrackingItems();
    assert.strictEqual(items.length, 2);
    assert.strictEqual(items[0].payload.verb, 'completed');

    await removeQueuedTrackingItems(['evt-1']);
    assert.strictEqual(await getPendingTrackingCount(), 1);
    const remaining = await getQueuedTrackingItems();
    assert.strictEqual(remaining[0].clientId, 'sess-1');
  });

  it('3. saveLocalTrackingSummary and getLocalTrackingSummary persist per-user summaries', () => {
    saveLocalTrackingSummary('user-1', {
      todayMinutes: 25,
      weeklyMinutes: 140,
      onlineSessionsCount: 3,
      offlineSessionsCount: 2,
      onlineMinutes: 90,
      offlineMinutes: 50,
      courseviewerAssetsCount: 4,
      lastActiveAt: '2026-12-07T02:00:00.000Z',
    });

    const loaded = getLocalTrackingSummary('user-1');
    assert.ok(loaded);
    assert.strictEqual(loaded?.todayMinutes, 25);
    assert.strictEqual(loaded?.offlineSessionsCount, 2);
    assert.strictEqual(loaded?.courseviewerAssetsCount, 4);
  });

  it('4. xapiLite.recordStatement queues offline statement when disconnected without throwing', async () => {
    const res = await xapiLite.recordStatement({
      verb: 'experienced',
      activityId: 'phy10p1/u2/l3/printed',
      activityType: 'printed',
      connectivityMode: 'offline',
      assetSource: 'courseviewer2_localdb',
      courseSlug: 'phy10p1',
      unitCode: 'u2',
      lessonCode: 'l3',
    });

    assert.ok(res);
    assert.strictEqual(res.queuedOffline, true);
    assert.strictEqual(await getPendingTrackingCount(), 1);
  });
});
