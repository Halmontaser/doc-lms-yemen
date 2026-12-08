import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

describe('Vercel Serverless Bundle & Rewrite Parity (api/server.mjs)', () => {
  let serverProc: ChildProcess | null = null;
  let baseUrl: string;

  before(async () => {
    const bundlePath = path.join(process.cwd(), 'api/server.mjs');
    assert.ok(fs.existsSync(bundlePath), 'api/server.mjs must exist (run npm run build:api)');
    const bundleUrl = pathToFileURL(bundlePath).href;

    const childScript = `
      import http from 'node:http';
      const mod = await import(process.argv[1]);
      const handler = mod.default;
      if (typeof handler !== 'function') {
        throw new Error('api/server.mjs must export default HTTP handler');
      }
      const server = http.createServer(handler);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        process.stdout.write('LISTENING ' + addr.port + '\\n');
      });
      const shutdown = () => {
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 250).unref();
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    `;

    serverProc = spawn(
      process.execPath,
      ['--input-type=module', '-e', childScript, bundleUrl],
      {
        cwd: process.cwd(),
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    const port = await new Promise<number>((resolve, reject) => {
      let stdoutBuf = '';
      let stderrBuf = '';
      const cleanup = () => {
        clearTimeout(timer);
        serverProc!.stdout?.off('data', onStdout);
        serverProc!.stderr?.off('data', onStderr);
        serverProc!.off('error', onError);
        serverProc!.off('exit', onExit);
      };
      const fail = (err: Error) => {
        cleanup();
        try {
          serverProc?.kill('SIGKILL');
        } catch {
          // ignore
        }
        reject(err);
      };
      const onStdout = (chunk: Buffer) => {
        stdoutBuf += chunk.toString('utf8');
        const match = stdoutBuf.match(/LISTENING (\d+)/);
        if (match) {
          cleanup();
          resolve(Number(match[1]));
        }
      };
      const onStderr = (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
      };
      const onError = (err: Error) => fail(err);
      const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
        fail(new Error(`api/server.mjs child exited prematurely (code=${code}, signal=${signal}). stderr: ${stderrBuf}`));
      };
      const timer = setTimeout(() => {
        fail(new Error(`Timed out waiting for api/server.mjs child process. stderr: ${stderrBuf}`));
      }, 10000);

      serverProc!.stdout?.on('data', onStdout);
      serverProc!.stderr?.on('data', onStderr);
      serverProc!.once('error', onError);
      serverProc!.once('exit', onExit);
    });

    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    const proc = serverProc;
    serverProc = null;
    if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;

    await new Promise<void>((resolve) => {
      const killTimer = setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // ignore if already exited
        }
        resolve();
      }, 2000);
      killTimer.unref();

      proc.once('exit', () => {
        clearTimeout(killTimer);
        resolve();
      });

      proc.kill('SIGTERM');
    });

    proc.stdout?.destroy();
    proc.stderr?.destroy();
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

  it('3. Compiled api/server.mjs enforces auth gates cleanly (401 JSON, never 500) on tracking, xAPI, parent, sync & offline endpoints', async () => {
    const checks: Array<{ path: string; method: string; body?: string; headers?: Record<string, string> }> = [
      { path: '/api/tracking/session', method: 'POST', body: '{}' },
      { path: '/api/tracking/events', method: 'POST', body: '{}' },
      { path: '/api/tracking/sync', method: 'POST', body: '{}' },
      { path: '/api/tracking/summary', method: 'GET' },
      { path: '/api/xapi/store', method: 'POST', body: '{}' },
      { path: '/api/parent/child-tracking/11111111-1111-1111-1111-111111111111', method: 'GET' },
      { path: '/api/link-student', method: 'POST', body: JSON.stringify({ studentCode: '123456' }) },
      { path: '/api/link-parent', method: 'POST', body: JSON.stringify({ parentCode: '123456' }) },
      { path: '/api/v1/sync/user-metadata', method: 'PATCH', body: JSON.stringify({ lessonListDensity: 'detailed' }) },
      { path: '/api/admin/ui-settings', method: 'GET' },
      { path: '/api/admin/ui-settings', method: 'PATCH', body: '{}' },
      { path: '/api/admin/ui-settings/draft', method: 'DELETE' },
      { path: '/api/admin/ui-settings/approve', method: 'POST', body: '{}' },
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

  it('4. Compiled api/server.mjs serves /api/v1/sync/feature-config with ETag/304 & clean /api/auth/login validation', async () => {
    const t0 = Date.now();
    const syncRes1 = await fetch(`${baseUrl}/api/v1/sync/feature-config`);
    const elapsedMs = Date.now() - t0;
    assert.strictEqual(syncRes1.status, 200);
    const etag = syncRes1.headers.get('etag');
    assert.ok(etag && etag.includes('cfg-'), `Expected cfg- ETag, got ${etag}`);
    const syncText = await syncRes1.text();
    assert.ok(Buffer.byteLength(syncText, 'utf8') < 16384, 'Public feature-config payload should stay under 16KB');
    const syncJson = JSON.parse(syncText);
    assert.strictEqual(syncJson.success, true);
    assert.ok(syncJson.snapshot?.uiSettings, 'Snapshot must include uiSettings');
    console.log(`  [Benchmark] /api/v1/sync/feature-config: ${Buffer.byteLength(syncText, 'utf8')}B in ${elapsedMs}ms`);

    const syncRes304 = await fetch(`${baseUrl}/api/v1/sync/feature-config`, {
      headers: { 'If-None-Match': etag! },
    });
    assert.strictEqual(syncRes304.status, 304, 'Matching If-None-Match must return 304 Not Modified');

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '', password: '' }),
    });
    assert.ok(loginRes.status >= 400 && loginRes.status < 500, `Expected 4xx on empty login, got ${loginRes.status}`);
    assert.ok((loginRes.headers.get('content-type') || '').includes('application/json'));
  });
});
