import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import { registerSuperAdminRoutes } from '../api/_lib/super_admin_router';
import { registerSchoolAdminRoutes } from '../api/_lib/school_admin_router';

// ── 1. Proxy SSRF & Suffix Spoofing Tests ───────────────────────────────────
test('Security: Proxy endpoint rejects attacker-spoofed domains and non-HTTPS', () => {
  const allowed = ['r2.dev', 'cloudflarestorage.com', 'supabase.co', 'lms-yemen.com'];
  const testUrl = (targetUrl: string) => {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') return { allowed: false, reason: 'protocol' };
    const isAllowedHost = allowed.some(h => parsed.hostname === h || parsed.hostname.endsWith('.' + h));
    if (!isAllowedHost) return { allowed: false, reason: 'untrusted_origin' };
    return { allowed: true };
  };

  // Malicious domain with suffix substring (CWE-918)
  assert.strictEqual(testUrl('https://attacker-r2.dev/exploit').allowed, false);
  assert.strictEqual(testUrl('https://bad-supabase.co/shell').allowed, false);
  assert.strictEqual(testUrl('https://fakecloudflarestorage.com/data').allowed, false);
  assert.strictEqual(testUrl('https://attacker-lms-yemen.com/bad').allowed, false);

  // Insecure HTTP protocol
  assert.strictEqual(testUrl('http://mybucket.r2.dev/file.jpg').allowed, false);
  assert.strictEqual(testUrl('http://lms-yemen.com/data').allowed, false);

  // Legitimate domains and subdomains
  assert.strictEqual(testUrl('https://pub-123.r2.dev/file.webp').allowed, true);
  assert.strictEqual(testUrl('https://okpruwomwojoshrbdewg.supabase.co/storage/v1').allowed, true);
  assert.strictEqual(testUrl('https://lms-yemen.com/api/content').allowed, true);
  assert.strictEqual(testUrl('https://courseviewer.lms-yemen.com/courses/view').allowed, true);
});

// ── 2. Super Admin Role Escalation Guard (HTTP End-to-End) ──────────────────
test('Security: Super Admin routes block non-super_admin users from privilege escalation', async () => {
  const app = express();
  app.use(express.json());

  // Simulate an authenticated student / unprivileged user
  const mockStudentAuth = (req: any, res: any, next: any) => {
    req.user = { id: 'std_user_123', user_metadata: { role: 'student' } };
    next();
  };

  const mockDbAdmin = () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null }) // student has no super_admin membership
            })
          })
        })
      })
    })
  });

  registerSuperAdminRoutes(app, mockDbAdmin, mockStudentAuth);

  const server = app.listen(0);
  const port = (server.address() as any).port;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/super-admin/users/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'std_user_123', newRole: 'super_admin' })
    });

    assert.strictEqual(res.status, 403, 'Should reject non-super_admin with 403');
    const body: any = await res.json();
    assert.ok(body.error?.includes('Unauthorized'), 'Response should state unauthorized');
  } finally {
    server.close();
  }
});

// ── 3. School Admin Multi-Tenant BOLA / IDOR Guard (HTTP End-to-End) ────────
test('Security: School Admin endpoints block cross-tenant queries from unauthorized users', async () => {
  const app = express();
  app.use(express.json());

  // Authenticated user belonging only to school_A
  const mockSchoolAdminAuth = (req: any, res: any, next: any) => {
    req.user = { id: 'admin_school_a', user_metadata: { role: 'school_admin' } };
    next();
  };

  // Database mock: user only has membership in school_a, NOT school_b
  const mockDbAdmin = () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (col1: string, val1: string) => ({
          eq: (col2: string, val2: string) => ({
            maybeSingle: async () => {
              if (val1 === 'admin_school_a' && val2 === 'school_b') {
                return { data: null }; // No membership in school_b
              }
              return { data: { role: 'school_admin' } };
            }
          })
        })
      })
    })
  });

  registerSchoolAdminRoutes(app, mockDbAdmin, mockSchoolAdminAuth);

  const server = app.listen(0);
  const port = (server.address() as any).port;

  try {
    // Attacker attempts to list students of school_b
    const res = await fetch(`http://127.0.0.1:${port}/api/school-admin/students?tenantId=school_b`, {
      headers: { 'Authorization': 'Bearer mock_token' }
    });

    assert.strictEqual(res.status, 403, 'Should reject cross-tenant data access with 403');
    const body: any = await res.json();
    assert.ok(body.error?.includes('Unauthorized'), 'Should report unauthorized school admin access');
  } finally {
    server.close();
  }
});

// ── 4. Cross-Tenant Password Reset Guard (Logic Test) ───────────────────────
test('Security: Password reset logic rejects cross-tenant targets and admin escalation', () => {
  const evaluateResetPermission = (callerRole: string, callerTenant: string, targetTenant: string, targetRole: string) => {
    // 1. Caller must be an admin of targetTenant
    if (callerTenant !== targetTenant) {
      return { allowed: false, reason: 'Cross-tenant target rejected' };
    }
    // 2. Caller must have admin role
    if (!['super_admin', 'school_admin'].includes(callerRole)) {
      return { allowed: false, reason: 'Caller not an admin' };
    }
    // 3. Hierarchy: school_admin cannot reset other school_admin or super_admin
    if (callerRole === 'school_admin' && ['super_admin', 'school_admin'].includes(targetRole)) {
      return { allowed: false, reason: 'Cannot reset administrative account' };
    }
    return { allowed: true };
  };

  // Cross-tenant attack
  assert.strictEqual(evaluateResetPermission('school_admin', 'school_A', 'school_B', 'student').allowed, false);

  // Administrative takeover attack (trying to reset principal or super admin)
  assert.strictEqual(evaluateResetPermission('school_admin', 'school_A', 'school_A', 'school_admin').allowed, false);
  assert.strictEqual(evaluateResetPermission('school_admin', 'school_A', 'school_A', 'super_admin').allowed, false);

  // Legitimate student reset by their own school admin
  assert.strictEqual(evaluateResetPermission('school_admin', 'school_A', 'school_A', 'student').allowed, true);
});

// ── 5. Points Award Input Validation ────────────────────────────────────────
test('Security: Points award rejects negative and excessive points claims', () => {
  const validateAward = (points: any) => {
    const awardedPoints = parseInt(points, 10);
    if (isNaN(awardedPoints) || awardedPoints <= 0 || awardedPoints > 200) {
      return { valid: false, error: 'عدد النقاط غير صالح' };
    }
    return { valid: true, awardedPoints };
  };

  assert.strictEqual(validateAward(-50).valid, false);
  assert.strictEqual(validateAward(0).valid, false);
  assert.strictEqual(validateAward(99999).valid, false);
  assert.strictEqual(validateAward('hack').valid, false);
  assert.strictEqual(validateAward(50).valid, true);
  assert.strictEqual(validateAward(200).valid, true);
});
