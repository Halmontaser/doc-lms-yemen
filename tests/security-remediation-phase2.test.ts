process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import express from 'express';
import { app } from '../api/index';
import { registerSubscriptionAndParentRoutes } from '../api/_lib/subscriptions_and_parent_router';
import { addLegacyEndpoints } from '../api/_lib/legacy_endpoints';

describe('Security Remediation Phase 2 Test Suite', () => {
  let server: http.Server;
  let baseUrl: string;

  // Mock DB state
  const mockProfiles: Record<string, any> = {
    'student-01': { id: 'student-01', role: 'student', full_name: 'طالب اختباري', username: 'test_student', student_code: 'STD-1234' },
    'parent-01': { id: 'parent-01', role: 'parent', full_name: 'ولي أمر اختباري' },
    'school-admin-01': { id: 'school-admin-01', role: 'school_admin', full_name: 'مدير مدرسة اختباري' },
    'super-admin-01': { id: 'super-admin-01', role: 'super_admin', full_name: 'مشرف عام اختباري' }
  };

  const mockMemberships = [
    { user_id: 'school-admin-01', tenant_id: 'tenant-school-1', role: 'school_admin' },
    { user_id: 'student-01', tenant_id: 'tenant-school-1', role: 'student' },
    { user_id: 'super-admin-01', tenant_id: 'tenant-school-1', role: 'super_admin' }
  ];

  const createQueryBuilder = (table: string) => {
    const filters: Record<string, any> = {};
    const b: any = {
      select: () => b,
      eq: (col: string, val: any) => {
        filters[col] = val;
        return b;
      },
      in: () => b,
      or: () => b,
      order: () => b,
      limit: () => b,
      single: async () => {
        if (table === 'profiles') {
          const p = Object.values(mockProfiles).find((x: any) =>
            Object.entries(filters).every(([k, v]) => x[k] === v)
          );
          return { data: p || null, error: p ? null : new Error('Not found') };
        }
        if (table === 'memberships') {
          const m = mockMemberships.find((x: any) =>
            Object.entries(filters).every(([k, v]) => x[k] === v)
          );
          return { data: m || null, error: m ? null : new Error('Not found') };
        }
        return { data: null, error: null };
      },
      maybeSingle: async () => {
        if (table === 'profiles') {
          const p = Object.values(mockProfiles).find((x: any) =>
            Object.entries(filters).every(([k, v]) => x[k] === v)
          );
          return { data: p || null, error: null };
        }
        if (table === 'memberships') {
          const m = mockMemberships.find((x: any) =>
            Object.entries(filters).every(([k, v]) => x[k] === v)
          );
          return { data: m || null, error: null };
        }
        return { data: null, error: null };
      },
      update: () => b,
      insert: async (rows: any) => b,
      upsert: () => b,
      delete: () => b
    };
    return b;
  };

  const mockAdminClient = {
    from: (table: string) => createQueryBuilder(table),
    rpc: async (fn: string) => {
      return { data: null, error: new Error('RPC fallback') };
    }
  };

  before(async () => {
    const testApp = express();
    testApp.use(express.json());

    // Mock authenticateUser middleware supporting X-User-Id header
    const mockAuth = (req: any, res: any, next: any) => {
      const authHeader = req.headers['authorization'];
      const userIdHeader = req.headers['x-user-id'];
      if (!authHeader && !userIdHeader) {
        return res.status(401).json({ error: 'Unauthorized: Missing token' });
      }
      const userId = (userIdHeader as string) || 'student-01';
      const role = (req.headers['x-user-role'] as string) || mockProfiles[userId]?.role || 'student';
      req.user = { id: userId, role, user_metadata: { role } };
      next();
    };

    // Mount subrouters with mock admin client
    registerSubscriptionAndParentRoutes(testApp, () => mockAdminClient, mockAuth);
    addLegacyEndpoints(testApp);

    // Mount base app routes
    testApp.use(app);

    await new Promise<void>((resolve) => {
      server = testApp.listen(0, () => {
        const addr: any = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(() => {
    if (server) {
      server.closeAllConnections?.();
      server.close();
    }
  });

  // ── 1. Unauthenticated Admin Endpoints ──
  it('1. Rejects unauthenticated calls to /api/admin/subscription-plans and /api/admin/points-policy', async () => {
    // No auth header -> 401
    const res1 = await fetch(`${baseUrl}/api/admin/subscription-plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'hacked_plan', name_ar: 'خطة مخترقة' })
    });
    assert.strictEqual(res1.status, 401, 'Unauthenticated POST /api/admin/subscription-plans must return 401');

    const res2 = await fetch(`${baseUrl}/api/admin/points-policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxDailyGiftAmount: 99999999 })
    });
    assert.strictEqual(res2.status, 401, 'Unauthenticated POST /api/admin/points-policy must return 401');

    // Authenticated as student -> 403 Forbidden
    const res3 = await fetch(`${baseUrl}/api/admin/subscription-plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'student-01', 'x-user-role': 'student' },
      body: JSON.stringify({ id: 'hacked_plan', name_ar: 'خطة مخترقة' })
    });
    assert.strictEqual(res3.status, 403, 'Student calling /api/admin/subscription-plans must receive 403');
  });

  // ── 2. Reflected XSS in /api/printed-pages ──
  it('2. /api/printed-pages rejects script injection and untrusted bucket URLs', async () => {
    // Script payload in query param
    const res1 = await fetch(`${baseUrl}/api/printed-pages?subject=%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E&unit=u1&lesson=l1`);
    assert.strictEqual(res1.status, 400, 'Script injection in params must return 400');
    const data1 = await res1.json();
    assert.strictEqual(data1.error, 'Invalid characters in parameters');

    // Untrusted bucket host
    const res2 = await fetch(`${baseUrl}/api/printed-pages?subject=phy10&unit=u1&lesson=l1&bucket=${encodeURIComponent('https://attacker-domain.com')}`);
    assert.strictEqual(res2.status, 403, 'Untrusted bucket host must return 403');
  });

  // ── 3. Insecure Presigned Uploads ──
  it('3. /api/r2/upload-url rejects unsafe MIME types (HTML/SVG)', async () => {
    const res1 = await fetch(`${baseUrl}/api/r2/upload-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'student-01', 'x-user-role': 'student' },
      body: JSON.stringify({ filename: 'exploit.html', contentType: 'text/html' })
    });
    assert.strictEqual(res1.status, 400, 'HTML contentType must be rejected with 400');
    const data1 = await res1.json();
    assert.strictEqual(data1.error, 'Unsupported or unsafe file type');

    const res2 = await fetch(`${baseUrl}/api/r2/upload-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'student-01', 'x-user-role': 'student' },
      body: JSON.stringify({ filename: 'vector.svg', contentType: 'image/svg+xml' })
    });
    assert.strictEqual(res2.status, 400, 'SVG contentType must be rejected with 400');
  });

  // ── 4. Unauthenticated Partner Embed Tokens ──
  it('4. Rejects unauthenticated partner embed token requests', async () => {
    const res1 = await fetch(`${baseUrl}/api/lms/embed-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ external_user_id: 'victim-01' })
    });
    assert.strictEqual(res1.status, 401, 'Unauthenticated /api/lms/embed-token must return 401');

    const res2 = await fetch(`${baseUrl}/api/engyup/embed-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: 'victim-01' })
    });
    assert.strictEqual(res2.status, 401, 'Unauthenticated /api/engyup/embed-token must return 401');
  });

  // ── 5. Student Account Linking Input & Injection Guard ──
  it('5. /api/link-student rejects missing student identifier and PostgREST filter injection', async () => {
    const res1 = await fetch(`${baseUrl}/api/link-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'parent-01', 'x-user-role': 'parent' },
      body: JSON.stringify({ tenantId: 'tenant-school-1' })
    });
    assert.strictEqual(res1.status, 400, 'Linking without studentCode or studentUsername must return 400');

    const res2 = await fetch(`${baseUrl}/api/link-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'parent-01', 'x-user-role': 'parent' },
      body: JSON.stringify({ studentUsername: 'test",role.eq."super_admin', tenantId: 'tenant-school-1' })
    });
    assert.strictEqual(res2.status, 400, 'PostgREST filter injection in studentUsername must return 400');
    const data2 = await res2.json();
    assert.strictEqual(data2.error, 'Invalid student identifier format');

    const res3 = await fetch(`${baseUrl}/api/link-parent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'student-01', 'x-user-role': 'student' },
      body: JSON.stringify({ parentId: 'parent",id.neq."0', tenantId: 'tenant-school-1' })
    });
    assert.strictEqual(res3.status, 400, 'PostgREST filter injection in parentId must return 400');
    const data3 = await res3.json();
    assert.strictEqual(data3.error, 'Invalid parent identifier format');
  });

  // ── 6. School Invitation Role Escalation ──
  it('6. /api/invitations blocks school_admin from inviting super_admin role', async () => {
    const res = await fetch(`${baseUrl}/api/invitations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'school-admin-01', 'x-user-role': 'school_admin' },
      body: JSON.stringify({ email: 'new_super@nexus.edu', role: 'super_admin', tenantId: 'tenant-school-1' })
    });
    assert.strictEqual(res.status, 403, 'School admin inviting super_admin must return 403');
    const data = await res.json();
    assert.strictEqual(data.error, 'Only Super Admins can invite Super Admin users');
  });

  // ── 7. Voucher Redemption Rate Limiting ──
  it('7. Rate limiter blocks rapid automated voucher guessing attempts (429)', async () => {
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const res = await fetch(`${baseUrl}/api/points/redeem-voucher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token', 'x-user-id': 'attacker-bot-01' },
        body: JSON.stringify({ code: `GUESS-${i}` })
      });
      lastStatus = res.status;
    }
    assert.strictEqual(lastStatus, 429, '6th voucher redemption attempt within 1 minute must return 429');
  });

  // ── 8. Path Traversal in Legacy Endpoints ──
  it('8. Legacy endpoints reject directory traversal sequences', async () => {
    const res1 = await fetch(`${baseUrl}/api/content-html?subject=..%2F..%2Fpasswd&unit=u1&lesson=l1`);
    assert.strictEqual(res1.status, 400, 'Traversal in /api/content-html must return 400');

    const res2 = await fetch(`${baseUrl}/api/html/..%2F..%2Fsecret.key`);
    assert.strictEqual(res2.status, 400, 'Traversal in /api/html/* must return 400');

    const res3 = await fetch(`${baseUrl}/api/classrooms/..%2Fevil/classroom.json`);
    assert.strictEqual(res3.status, 400, 'Traversal in /api/classrooms must return 400');
  });
});
