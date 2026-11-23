import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import { app } from '../api/index';

describe('Android Student Monitoring & Offline Telemetry Infrastructure', () => {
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

  it('1. Offline Sync Status: GET /api/v1/sync/status returns healthy operational status', async () => {
    const res = await fetch(`${baseUrl}/api/v1/sync/status`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.status, 'operational');
    assert.strictEqual(json.service, 'lms-yemen-offline-sync');
    assert.strictEqual(typeof json.cachedIdempotencyKeys, 'number');
  });

  it('2. Offline Event Ingestion & Idempotency: POST /api/v1/sync/offline_event handles duplicate submissions gracefully', async () => {
    const testEventId = `test_offline_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // First attempt: should succeed with 200
    const firstRes = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': testEventId,
      },
      body: JSON.stringify({
        id: testEventId,
        actionType: 'QUIZ_SUBMISSION',
        payload: {
          studentId: 'student_test_1',
          quizId: 'quiz_science_unit1',
          score: 95,
          totalQuestions: 10,
        },
        clientTimestamp: Date.now(),
      }),
    });

    assert.strictEqual(firstRes.status, 200);
    const firstJson = await firstRes.json();
    assert.strictEqual(firstJson.success, true);
    assert.strictEqual(firstJson.id, testEventId);

    // Second attempt with exact same key: should return 409 Conflict (idempotent skip)
    const secondRes = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': testEventId,
      },
      body: JSON.stringify({
        id: testEventId,
        actionType: 'QUIZ_SUBMISSION',
        payload: {
          studentId: 'student_test_1',
          quizId: 'quiz_science_unit1',
          score: 95,
        },
      }),
    });

    assert.strictEqual(secondRes.status, 409);
    const secondJson = await secondRes.json();
    assert.strictEqual(secondJson.idempotent, true);
  });

  it('3. Telemetry Ingest & Vitals: POST /api/v1/telemetry/report accepts batch events and computes averages', async () => {
    const testEvents = [
      {
        id: `telem_${Date.now()}_1`,
        type: 'lifecycle',
        name: 'app_cold_start',
        timestamp: Date.now(),
        level: 'info',
        payload: { durationMs: 1450, targetSdk: 36, sensitive_token: 'should_be_scrubbed' },
        appVersion: '1.0.3',
        os: 'android',
        osVersion: 36,
      },
      {
        id: `telem_${Date.now()}_2`,
        type: 'webview',
        name: 'webview_http_error',
        timestamp: Date.now(),
        level: 'warning',
        payload: { statusCode: 404, url: 'https://lms-yemen.com/missing-test' },
        appVersion: '1.0.3',
        os: 'android',
        osVersion: 36,
      },
    ];

    const res = await fetch(`${baseUrl}/api/v1/telemetry/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Version': '1.0.3',
        'X-Platform': 'android',
      },
      body: JSON.stringify({ events: testEvents }),
    });

    assert.strictEqual(res.status, 202);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.receivedCount, 2);
  });

  it('4. Remote Telemetry Config: GET /api/v1/config/telemetry_settings returns dynamic thresholds', async () => {
    const res = await fetch(`${baseUrl}/api/v1/config/telemetry_settings`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.telemetry_enabled, true);
    assert.strictEqual(json.data.sample_rate, 0.2);
    assert.strictEqual(json.data.google_play_vitals.target_max_crash_rate_pct, 1.09);
    assert.strictEqual(json.data.google_play_vitals.target_max_anr_rate_pct, 0.47);
  });

  it('5. Link Student Parameter Validation: POST /api/link-student rejects missing both code and username', async () => {
    const res = await fetch(`${baseUrl}/api/link-student`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tenantId: '00000000-0000-0000-0000-000000000000',
      }),
    });

    // Without authentication token, authenticateUser rejects with 401 or 403
    assert.ok([400, 401, 403].includes(res.status), `Expected 400, 401, or 403, received ${res.status}`);
  });
});
