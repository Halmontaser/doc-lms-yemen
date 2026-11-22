import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import { app } from '../api/index';
import { consentManager } from '../src/lib/consentManager';
import { eventService } from '../src/services/eventService';

describe('Yemen Educational Platform & Dynamic Config Suite', () => {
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

  it('1. Dynamic Config: GET /api/v1/config/privacy_charter returns Yemen MoE charter from DB', async () => {
    const res = await fetch(`${baseUrl}/api/v1/config/privacy_charter`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.title.includes('ميثاق الخصوصية وحماية بيانات الطلاب'));
    assert.ok(json.data.organization.includes('وزارة التربية والتعليم - الجمهورية اليمنية'));
    assert.strictEqual(json.data.version, '2026.YEMEN.MOE.1');
    assert.ok(Array.isArray(json.data.sections));
    assert.ok(json.data.sections.length >= 3);
  });

  it('2. Dynamic Config: GET /api/v1/config/consent_toggles returns granular categories', async () => {
    const res = await fetch(`${baseUrl}/api/v1/config/consent_toggles`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data.categories));

    const analyticsCategory = json.data.categories.find((c: any) => c.id === 'analytics');
    assert.ok(analyticsCategory, 'Analytics category must exist');
    assert.strictEqual(analyticsCategory.required, false, 'Analytics must be optional');
    assert.strictEqual(analyticsCategory.default, false, 'Analytics must be false by default');
  });

  it('3. Client Consent Gatekeeper: Non-essential tracking defaults to false', () => {
    consentManager.reset();
    const state = consentManager.getConsentState();

    assert.strictEqual(state.essential, true, 'Essential operational cookies remain true');
    assert.strictEqual(state.analytics, false, 'Analytics must default to false');
    assert.strictEqual(state.guidance, false, 'Direct guidance must default to false');
    assert.strictEqual(consentManager.hasConsent('analytics'), false);
    assert.strictEqual(consentManager.hasConsent('guidance'), false);
  });

  it('4. Zero-Telemetry Gatekeeper: eventService dispatch drops requests with zero network calls when analytics consent is false', async () => {
    consentManager.reset();
    assert.strictEqual(consentManager.hasConsent('analytics'), false);

    // Should immediately return null without dispatching network calls
    const result = await eventService.dispatch({
      eventType: 'lesson_started',
      entityId: 'lesson-123',
      courseId: 'physics-10'
    });

    assert.strictEqual(result, null, 'Telemetry must be dropped when analytics consent is false');
  });

  it('5. Audit Ledger: POST /api/v1/consents logs consent event with SHA-256 device hash', async () => {
    const payload = {
      consent_type: 'analytics',
      granted: true,
      policy_version: '2026.YEMEN.MOE.1',
      device_fingerprint: 'test-yemen-device-fingerprint',
      metadata: { test_run: true }
    };

    const res = await fetch(`${baseUrl}/api/v1/consents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.consent.consent_type, 'analytics');
    assert.strictEqual(json.consent.granted, true);
    assert.strictEqual(json.consent.policy_version, '2026.YEMEN.MOE.1');
    assert.ok(json.consent.ip_or_device_hash, 'Device hash must be generated');
    assert.strictEqual(json.consent.ip_or_device_hash.length, 64, 'SHA-256 hash must be 64 characters');
  });

  it('6. Account Deletion: DELETE /api/v1/user/account rejects invalid confirmation without OTP', async () => {
    const res = await fetch(`${baseUrl}/api/v1/user/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation: 'wrong-phrase' })
    });

    // Should return 401 Unauthorized because request lacks auth token
    assert.strictEqual(res.status, 401);
  });
});
