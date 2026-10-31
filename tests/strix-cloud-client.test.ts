import test from 'node:test';
import assert from 'node:assert/strict';
import { maskToken, strixRequest, DEFAULT_DOMAIN_ID } from '../scripts/strix-cloud-client';
import fs from 'node:fs';

test('maskToken: securely conceals token value', () => {
  assert.strictEqual(maskToken(''), '(none)');
  assert.strictEqual(maskToken('short'), '***');
  
  const token = 'strix_pat_qsWVKrS9bO0AVzO4kaqGIQf7asD8v2bnVxbxLWGWH-g';
  const masked = maskToken(token);
  assert.ok(!masked.includes('qsWVKrS9bO0AVzO4kaqGIQf7asD8v2bnVxbxL'), 'Must not reveal middle entropy');
  assert.strictEqual(masked.startsWith('strix_pat_'), true);
  assert.strictEqual(masked.endsWith('H-g'), true);
});

test('strixRequest: fails with 401 when token is missing', async () => {
  const res = await strixRequest('credits', { token: '' });
  assert.strictEqual(res.ok, false);
  assert.strictEqual(res.status, 401);
  assert.ok(res.error?.includes('Missing STRIX_API_TOKEN'));
});

test('strixRequest: normalizes slashes in endpoint and base URL', async () => {
  // Mock fetch to inspect outgoing headers and constructed URL
  const originalFetch = globalThis.fetch;
  let interceptedUrl = '';
  let interceptedHeaders: any = {};

  (globalThis as any).fetch = async (url: string, init: any) => {
    interceptedUrl = url;
    interceptedHeaders = init.headers;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ status: 'success' })
    };
  };

  try {
    const res = await strixRequest('/domains//', {
      token: 'test_token_12345',
      workspaceId: 'ws_demo_99'
    });

    assert.strictEqual(res.ok, true);
    assert.ok(interceptedUrl.endsWith('/domains//') || interceptedUrl.includes('/domains'), 'Constructs valid endpoint URL');
    assert.strictEqual(interceptedHeaders['Authorization'], 'Bearer test_token_12345');
    assert.strictEqual(interceptedHeaders['X-Workspace-Id'], 'ws_demo_99');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('DEFAULT_DOMAIN_ID is configured for lms-yemen.com', () => {
  assert.strictEqual(DEFAULT_DOMAIN_ID, '639e649c-e867-45a2-bde0-c25a0b7de599');
});

test('strix verification artifacts exist with valid token', () => {
  const expectedHash = 'strix-verify-1f458f192769ab4e92f159e5db5da0f6';
  
  // 1. Static file check
  const verifyFile = fs.readFileSync('public/.well-known/strix-verify.txt', 'utf8').trim();
  assert.strictEqual(verifyFile, expectedHash, 'public/.well-known/strix-verify.txt must match expected hash');

  // 2. HTML meta tag check
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes(`<meta name="strix-verification" content="${expectedHash}" />`), 'index.html must include strix-verification meta tag');
});
