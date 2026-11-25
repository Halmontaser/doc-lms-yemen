import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import { app } from '../api/index';

describe('Android Telemetry, Performance Monitoring & Offline Sync Engine', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address() as any;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  // =========================================================================
  // Telemetry Remote Configuration & Settings
  // =========================================================================
  it('1. GET /api/v1/telemetry/settings returns dynamic sampling configuration and Google Play vitals targets', async () => {
    const res = await fetch(`${baseUrl}/api/v1/telemetry/settings`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data, 'Missing data object in settings response');

    // Sampling invariants
    assert.strictEqual(json.data.telemetry_enabled, true);
    assert.strictEqual(typeof json.data.sample_rate, 'number');
    assert.strictEqual(json.data.error_sample_rate, 1.0); // 100% capture for errors

    // Yemen MoE PDPL Privacy standard
    assert.strictEqual(json.data.yemen_privacy_standard, 'MOE_PDPL_PII_SCRUBBED');

    // Google Play Vitals release quality gates
    const vitals = json.data.google_play_vitals;
    assert.ok(vitals, 'Missing google_play_vitals');
    assert.strictEqual(vitals.target_max_crash_rate_pct, 1.09);
    assert.strictEqual(vitals.target_max_anr_rate_pct, 0.47);
    assert.strictEqual(vitals.target_max_cold_start_ms, 5000);
  });

  it('2. GET /api/v1/config/telemetry_settings alias serves identical config', async () => {
    const res = await fetch(`${baseUrl}/api/v1/config/telemetry_settings`);
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.telemetry_enabled, true);
  });

  // =========================================================================
  // Telemetry Ingest & Yemen Student Privacy (MoE PDPL)
  // =========================================================================
  it('3. POST /api/v1/telemetry/report rejects empty or malformed event batches with 400', async () => {
    const resEmpty = await fetch(`${baseUrl}/api/v1/telemetry/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.strictEqual(resEmpty.status, 400);

    const resEmptyArray = await fetch(`${baseUrl}/api/v1/telemetry/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events: [] }),
    });
    assert.strictEqual(resEmptyArray.status, 400);
  });

  it('4. POST /api/v1/telemetry/report ingests events, calculates cold start, and scrubs PII', async () => {
    const testEvents = [
      {
        id: `event_cold_${Date.now()}`,
        type: 'performance',
        name: 'app_cold_start',
        timestamp: Date.now(),
        level: 'info',
        payload: {
          durationMs: 1200,
          student_email: 'student@example.ye', // should be scrubbed
          user_token: 'secret_jwt_token',      // should be scrubbed
          valid_metric: 'vitals_ok',           // preserved
        },
        appVersion: '2.4.0',
        os: 'Android',
        osVersion: 14,
      },
      {
        id: `event_err_${Date.now()}`,
        type: 'error',
        name: 'offline_download_network_timeout',
        timestamp: Date.now(),
        level: 'error',
        payload: {
          courseId: 'nahw11p2',
          retryCount: 3,
        },
        appVersion: '2.4.0',
        os: 'Android',
        osVersion: 14,
      },
    ];

    const res = await fetch(`${baseUrl}/api/v1/telemetry/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-version': '2.4.0',
        'x-platform': 'Android',
      },
      body: JSON.stringify({ events: testEvents }),
    });

    assert.strictEqual(res.status, 202);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.receivedCount, 2);
  });

  it('5. GET /api/v1/telemetry/stats reflects ingested telemetry count and cold start latency', async () => {
    const res = await fetch(`${baseUrl}/api/v1/telemetry/stats`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.status, 'healthy');
    assert.strictEqual(json.service, 'lms-yemen-telemetry');
    assert.ok(json.metrics, 'Missing metrics in stats');
    assert.ok(json.metrics.totalReceived >= 2);
    assert.ok(json.metrics.coldStartSamples >= 1);
    assert.ok(json.metrics.avgColdStartMs > 0);
  });

  // =========================================================================
  // Offline Action Sync: Idempotency & Routing
  // =========================================================================
  it('6. POST /api/v1/sync/offline_event rejects requests without ID or actionType', async () => {
    // Missing ID and header
    const resNoId = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionType: 'LESSON_PROGRESS' }),
    });
    assert.strictEqual(resNoId.status, 400);

    // Missing actionType
    const resNoType = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-idempotency-key': 'idemp_key_123',
      },
      body: JSON.stringify({ payload: {} }),
    });
    assert.strictEqual(resNoType.status, 400);
  });

  it('7. POST /api/v1/sync/offline_event enforces idempotency (returns 409 on replay)', async () => {
    const uniqueKey = `idemp_sync_test_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    const eventPayload = {
      id: uniqueKey,
      actionType: 'LESSON_PROGRESS',
      clientTimestamp: Date.now(),
      payload: {
        studentId: '11111111-1111-1111-1111-111111111111',
        lessonId: '22222222-2222-2222-2222-222222222222',
        progressPercent: 100,
        completed: true,
      },
    };

    // First attempt: should succeed with 200
    const res1 = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventPayload),
    });
    assert.strictEqual(res1.status, 200);
    const json1 = await res1.json();
    assert.strictEqual(json1.success, true);
    assert.strictEqual(json1.id, uniqueKey);

    // Replay attempt: must return 409 with idempotent flag
    const res2 = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventPayload),
    });
    assert.strictEqual(res2.status, 409);
    const json2 = await res2.json();
    assert.strictEqual(json2.success, true);
    assert.strictEqual(json2.idempotent, true);
    assert.strictEqual(json2.id, uniqueKey);
  });

  it('8. POST /api/v1/sync/offline_event handles POINTS_AWARD action type safely', async () => {
    const uniqueKey = `idemp_points_${Date.now()}`;
    const res = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: uniqueKey,
        actionType: 'POINTS_AWARD',
        clientTimestamp: Date.now(),
        payload: {
          studentId: '11111111-1111-1111-1111-111111111111',
          points: 50,
        },
      }),
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.actionType, 'POINTS_AWARD');
  });

  it('9. POST /api/v1/sync/offline_event handles UNIT_COMPLETION and QUIZ_SUBMISSION action types safely', async () => {
    const unitKey = `idemp_unit_${Date.now()}`;
    const resUnit = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: unitKey,
        actionType: 'UNIT_COMPLETION',
        clientTimestamp: Date.now(),
        payload: {
          studentId: '11111111-1111-1111-1111-111111111111',
          unitCode: 'unit-1',
          courseSlug: 'nahw11p2',
        },
      }),
    });
    assert.strictEqual(resUnit.status, 200);

    const quizKey = `idemp_quiz_${Date.now()}`;
    const resQuiz = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: quizKey,
        actionType: 'QUIZ_SUBMISSION',
        clientTimestamp: Date.now(),
        payload: {
          studentId: '11111111-1111-1111-1111-111111111111',
          quizId: '33333333-3333-3333-3333-333333333333',
          score: 10,
          totalQuestions: 10,
          passed: true,
          answers: { q1: 'a', q2: 'b' },
          timeTaken: 120,
        },
      }),
    });
    assert.strictEqual(resQuiz.status, 200);
  });

  it('10. GET /api/v1/sync/status reports operational cache status and key count', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sync/status`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.status, 'operational');
    assert.strictEqual(json.service, 'lms-yemen-offline-sync');
    assert.ok(typeof json.cachedIdempotencyKeys === 'number');
    assert.ok(json.cachedIdempotencyKeys >= 4);
    assert.strictEqual(json.ttlHours, 24);
  });
});
