import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import { registerSubscriptionAndParentRoutes } from '../api/_lib/subscriptions_and_parent_router';
import { registerSchoolAdminRoutes } from '../api/_lib/school_admin_router';
import { registerSuperAdminRoutes } from '../api/_lib/super_admin_router';

test('Voucher Redemption API: Preview returns proper card data and error on invalid code', async () => {
  const app = express();
  app.use(express.json());

  // Mock admin returning null for fallback mock mode
  const mockAdmin = () => null;
  const mockAuth = (req: any, res: any, next: any) => {
    req.user = { id: 'test-student-01', user_metadata: { role: 'student' } };
    next();
  };

  registerSubscriptionAndParentRoutes(app, mockAdmin, mockAuth);

  const server = await new Promise<any>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Missing code parameter
    const noCodeRes = await fetch(`${baseUrl}/api/vouchers/preview`);
    assert.strictEqual(noCodeRes.status, 400);
    const noCodeData = await noCodeRes.json();
    assert.ok(noCodeData.error.includes('مطلوب'));

    // 2. Subscription Voucher Preview
    const subRes = await fetch(`${baseUrl}/api/vouchers/preview?code=LMS-SCH-TEST-1234`);
    assert.strictEqual(subRes.status, 200);
    const subData = await subRes.json();
    assert.strictEqual(subData.success, true);
    assert.strictEqual(subData.type, 'subscription');
    assert.strictEqual(subData.durationDays, 120);
    assert.strictEqual(subData.isRedeemed, false);

    // 3. Points Voucher Preview
    const ptsRes = await fetch(`${baseUrl}/api/vouchers/preview?code=LMS-PTS-500-GEMS`);
    assert.strictEqual(ptsRes.status, 200);
    const ptsData = await ptsRes.json();
    assert.strictEqual(ptsData.success, true);
    assert.strictEqual(ptsData.type, 'points');

    // 4. Rate Limiter test on preview endpoint
    let rateLimited = false;
    for (let i = 0; i < 26; i++) {
      const res = await fetch(`${baseUrl}/api/vouchers/preview?code=LMS-BURST-${i}`);
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.strictEqual(rateLimited, true);
  } finally {
    server.close();
  }
});

test('School Quota Workflow: Quota expansion request and approval endpoints', async () => {
  const app = express();
  app.use(express.json());

  const mockAdmin = () => null;
  const mockAuth = (req: any, res: any, next: any) => {
    req.user = { id: 'default-super-admin', user_metadata: { role: 'super_admin' } };
    next();
  };

  registerSchoolAdminRoutes(app, mockAdmin, mockAuth);
  registerSuperAdminRoutes(app, mockAdmin, mockAuth);

  const server = await new Promise<any>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Submit quota expansion request (Missing seats)
    const badReq = await fetch(`${baseUrl}/api/school-admin/quota/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: 'al-rowad', requestedSeats: -50 })
    });
    assert.strictEqual(badReq.status, 400);

    // 2. Submit valid quota expansion request
    const validReq = await fetch(`${baseUrl}/api/school-admin/quota/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: 'al-rowad',
        requestedSeats: 250,
        reason: 'زيادة إقبال الطلاب على الفرع الرئيسي'
      })
    });
    assert.strictEqual(validReq.status, 200);
    const reqData = await validReq.json();
    assert.strictEqual(reqData.success, true);
    assert.strictEqual(reqData.request.requested_seats, 250);
    assert.strictEqual(reqData.request.status, 'pending');

    // 3. Query school quota requests
    const listReq = await fetch(`${baseUrl}/api/school-admin/quota/requests?tenantId=al-rowad`);
    assert.strictEqual(listReq.status, 200);
    const listData = await listReq.json();
    assert.strictEqual(listData.success, true);
    assert.ok(Array.isArray(listData.requests));
    assert.ok(listData.requests.length >= 1);

    // 4. Super Admin approval (invalid seats)
    const badSeatsRes = await fetch(`${baseUrl}/api/super-admin/schools/quota/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: 'al-rowad',
        requestId: reqData.request.id,
        additionalSeats: -50
      })
    });
    assert.strictEqual(badSeatsRes.status, 400);

    // 5. Super Admin approval (valid)
    const approveRes = await fetch(`${baseUrl}/api/super-admin/schools/quota/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: 'al-rowad',
        requestId: reqData.request.id,
        additionalSeats: 250
      })
    });
    assert.strictEqual(approveRes.status, 200);
    const approveData = await approveRes.json();
    assert.strictEqual(approveData.success, true);
    assert.strictEqual(approveData.seatsAdded, 250);
  } finally {
    server.close();
  }
});
