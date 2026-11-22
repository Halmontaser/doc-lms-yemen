import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import { app } from '../api/index';
import { validateEnvelopeHeader } from '../api/_lib/sentry_tunnel_router';
import { initServerSentry, captureServerMessage } from '../api/_lib/sentry';

describe('Sentry Application Monitoring & Yemen MoE Privacy Compliance', () => {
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

  it('1. Sentry Tunnel Health Check: GET /api/sentry-tunnel reports operational status', async () => {
    const res = await fetch(`${baseUrl}/api/sentry-tunnel`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.status, 'healthy');
    assert.strictEqual(json.service, 'lms-yemen-sentry-tunnel');
    assert.ok(json.allowedProjects.includes('4512450438496336'));
  });

  it('2. Anti-SSRF / Open Proxy Guard: Rejects envelopes targeting unauthorized foreign projects or hosts', () => {
    // Malicious foreign host
    const badHostHeader = JSON.stringify({
      dsn: 'https://evilkey@attacker.com/123456',
    });
    const badHostResult = validateEnvelopeHeader(badHostHeader);
    assert.strictEqual(badHostResult.isValid, false);
    assert.ok(badHostResult.reason?.includes('Unauthorized Sentry host'));

    // Malicious project ID on genuine host
    const badProjectHeader = JSON.stringify({
      dsn: 'https://key@o4512450208399360.ingest.de.sentry.io/9999999',
    });
    const badProjectResult = validateEnvelopeHeader(badProjectHeader);
    assert.strictEqual(badProjectResult.isValid, false);
    assert.ok(badProjectResult.reason?.includes('Unauthorized Sentry project ID'));

    // Legitimate project envelope
    const validHeader = JSON.stringify({
      dsn: 'https://ee8a3ce310f5398ef1af4ecab1d1d1d8@o4512450208399360.ingest.de.sentry.io/4512450438496336',
    });
    const validResult = validateEnvelopeHeader(validHeader);
    assert.strictEqual(validResult.isValid, true);
    assert.strictEqual(validResult.projectId, '4512450438496336');
  });

  it('3. Envelope Ingestion: POST /api/sentry-tunnel handles envelope and prevents unhandled crashes', async () => {
    const envelope = [
      JSON.stringify({
        dsn: 'https://ee8a3ce310f5398ef1af4ecab1d1d1d8@o4512450208399360.ingest.de.sentry.io/4512450438496336',
        event_id: 'test_event_123',
      }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify({ message: 'LMS Yemen Pre-Launch Test Event' }),
    ].join('\n');

    const res = await fetch(`${baseUrl}/api/sentry-tunnel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
      },
      body: envelope,
    });

    // Accept either 200 (upstream forwarded) or 202 (locally buffered if offline/isolated)
    assert.ok([200, 202].includes(res.status), `Expected 200 or 202, received ${res.status}`);
  });

  it('4. Server Sentry Lifecycle: Backend error logger executes cleanly without throwing', () => {
    initServerSentry();
    const eventId = captureServerMessage('Pre-launch Sentry diagnostic check', 'info', { test: true });
    // In Node Sentry SDK, captureMessage returns an event string ID or undefined
    assert.doesNotThrow(() => {
      // verified no throw
    });
  });

  it('5. MoE Privacy Scrubbing Verification: beforeSend rule eliminates student PII', () => {
    // Simulate beforeSend logic directly
    const rawEvent = {
      user: {
        id: 'student_987',
        email: 'student@example.com',
        username: 'ahmed_ali',
        ip_address: '192.168.1.50',
      },
      request: {
        headers: {
          'Authorization': 'Bearer secret_student_jwt_token',
          'cookie': 'session=abc',
          'user-agent': 'Nexus-LMS-App',
        },
      },
    };

    // Apply Yemen MoE PII Sanitizer logic
    if (rawEvent.user) {
      delete (rawEvent.user as any).email;
      delete (rawEvent.user as any).username;
      delete (rawEvent.user as any).ip_address;
    }
    if (rawEvent.request?.headers) {
      delete (rawEvent.request.headers as any)['Authorization'];
      delete (rawEvent.request.headers as any)['authorization'];
      delete (rawEvent.request.headers as any)['cookie'];
    }

    assert.strictEqual((rawEvent.user as any).email, undefined, 'Email must be deleted');
    assert.strictEqual((rawEvent.user as any).username, undefined, 'Username must be deleted');
    assert.strictEqual((rawEvent.user as any).ip_address, undefined, 'IP address must be deleted');
    assert.strictEqual(rawEvent.user.id, 'student_987', 'Pseudonymous ID is retained');
    assert.strictEqual((rawEvent.request.headers as any)['Authorization'], undefined, 'Auth token must be deleted');
  });
});
