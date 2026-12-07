import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

describe('Vercel Serverless Bundle & Rewrite Parity (api/server.mjs)', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const bundlePath = path.join(process.cwd(), 'api/server.mjs');
    assert.ok(fs.existsSync(bundlePath), 'api/server.mjs must exist (run npm run build:api)');
    const mod = await import(pathToFileURL(bundlePath).href);
    const handler = mod.default;
    assert.strictEqual(typeof handler, 'function', 'api/server.mjs must export default HTTP handler');

    server = http.createServer(handler);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('1. vercel.json defines required API rewrite & PWA headers', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));
    const rewrites = cfg.rewrites || [];
    assert.ok(rewrites.some((r: any) => r.source === '/api/(.*)' && r.destination === '/api/server'));
    assert.ok(rewrites.some((r: any) => r.source === '/(.*)' && r.destination === '/index.html'));
  });

  it('2. Compiled api/server.mjs serves /api/health, /api/features/resolved, and /api/v1/sync/status', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.status, 'ok');

    const featuresRes = await fetch(`${baseUrl}/api/features/resolved`);
    assert.strictEqual(featuresRes.status, 200);
    const featuresJson = await featuresRes.json();
    const map = featuresJson.features || featuresJson;
    assert.strictEqual(map['student-tracking']?.isCore, true);
    assert.notStrictEqual(map['student-tracking']?.state, 'hidden');

    const syncRes = await fetch(`${baseUrl}/api/v1/sync/status`);
    assert.strictEqual(syncRes.status, 200);
    const syncJson = await syncRes.json();
    assert.strictEqual(syncJson.status, 'operational');
  });

  it('3. Compiled api/server.mjs enforces auth gates cleanly (401 JSON, never 500) on tracking, xAPI, parent & offline endpoints', async () => {
    const checks: Array<{ path: string; method: string; body?: string; headers?: Record<string, string> }> = [
      { path: '/api/tracking/session', method: 'POST', body: '{}' },
      { path: '/api/tracking/events', method: 'POST', body: '{}' },
      { path: '/api/tracking/sync', method: 'POST', body: '{}' },
      { path: '/api/tracking/summary', method: 'GET' },
      { path: '/api/xapi/store', method: 'POST', body: '{}' },
      { path: '/api/parent/child-tracking/11111111-1111-1111-1111-111111111111', method: 'GET' },
      {
        path: '/api/v1/sync/offline_event',
        method: 'POST',
        headers: { 'X-Idempotency-Key': `smoke_${Date.now()}` },
        body: JSON.stringify({ id: `smoke_${Date.now()}`, actionType: 'XAPI_STATEMENT', payload: {} }),
      },
    ];

    for (const c of checks) {
      const res = await fetch(`${baseUrl}${c.path}`, {
        method: c.method,
        headers: { 'Content-Type': 'application/json', ...(c.headers || {}) },
        ...(c.body ? { body: c.body } : {}),
      });
      assert.strictEqual(res.status, 401, `${c.method} ${c.path} must return 401 unauthenticated`);
      assert.ok((res.headers.get('content-type') || '').includes('application/json'));
    }
  });
});
