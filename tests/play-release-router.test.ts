import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'http';
import express from 'express';
import {
  normalizeEmailForHash,
  hashEmailForCohort,
  maskEmail,
  registerPlayReleaseRoutes,
} from '../api/_lib/play_release_router';
import { registerYemenPrivacyAndConfigRoutes } from '../api/_lib/yemen_privacy_router';
import { createRequireSuperAdmin, registerSuperAdminRoutes } from '../api/_lib/super_admin_router';
import {
  buildTrackReleasePayload,
  withPlayEdit,
} from '../scripts/lib/googlePlayClient';

describe('Google Play Release Router & Unified Play API Client', () => {
  let server: http.Server;
  let baseUrl: string;
  let storedConfigValue: any = {
    release_stage: 'closed_testing',
    min_version: '1.0.3',
    latest_version: '1.0.5',
    version_code: 11,
  };

  before(async () => {
    const testApp = express();
    testApp.use(express.json());

    // Lightweight Supabase admin double focused on real table contracts
    const mockAdmin: any = {
      auth: {
        getUser: async () => ({ data: { user: null }, error: new Error('use test headers') }),
      },
      from: (table: string) => {
        if (table === 'system_app_config') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { key: 'app_update_control', value: storedConfigValue, updated_at: new Date().toISOString() },
                    error: null,
                  }),
                }),
              }),
            }),
            upsert: async (row: any) => {
              if (row?.key === 'app_update_control') {
                storedConfigValue = row.value;
              }
              return { error: null };
            },
          };
        }
        if (table === 'memberships') {
          const chain: any = {
            eq: () => chain,
            maybeSingle: async () => ({ data: null, error: null }),
          };
          return { select: () => chain };
        }
        return {
          select: () => ({ order: () => ({ limit: async () => ({ data: null, error: new Error('fallback') }) }) }),
        };
      },
    };

    const getAdmin = () => mockAdmin;
    const authUser = (req: any, res: any, next: any) => {
      if (!req.headers.authorization) return res.status(401).json({ error: 'Unauthorized' });
      const role = String(req.headers['x-user-role'] || 'student');
      req.user = { id: String(req.headers['x-user-id'] || 'usr-1'), user_metadata: { role } };
      next();
    };
    const requireSuperAdmin = createRequireSuperAdmin(getAdmin);

    registerYemenPrivacyAndConfigRoutes(testApp, getAdmin, authUser);
    registerSuperAdminRoutes(testApp, getAdmin, authUser);
    registerPlayReleaseRoutes(testApp, getAdmin, authUser, requireSuperAdmin);

    await new Promise<void>(resolve => {
      server = testApp.listen(0, () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
  });

  it('1. Normalizes and masks emails consistently without exposing plaintext PII', () => {
    assert.strictEqual(normalizeEmailForHash('  Ahmed.Yemen@GMAIL.com '), 'ahmed.yemen@gmail.com');
    assert.strictEqual(
      hashEmailForCohort('Ahmed.Yemen@gmail.com'),
      hashEmailForCohort('  ahmed.yemen@GMAIL.com  ')
    );
    assert.strictEqual(maskEmail('ahmed.yemen@gmail.com'), 'ah***@gmail.com');
  });

  it('2. POST /api/v1/play-testing/opt-in validates email and deduplicates tester cohort', async () => {
    const badRes = await fetch(`${baseUrl}/api/v1/play-testing/opt-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    assert.strictEqual(badRes.status, 400);

    const firstRes = await fetch(`${baseUrl}/api/v1/play-testing/opt-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'Teacher.Ahmed@Gmail.com',
        displayName: 'أ. أحمد',
        governorate: 'صنعاء',
        deviceModel: 'Samsung Galaxy A14',
        androidVersion: 'Android 14',
      }),
    });
    assert.strictEqual(firstRes.status, 201);
    const firstJson = await firstRes.json();
    assert.strictEqual(firstJson.success, true);
    assert.ok(firstJson.optInUrl.includes('play.google.com/apps/testing/com.lmsyemen.expo'));

    // Duplicate email with different casing updates existing tester rather than duplicating
    const dupRes = await fetch(`${baseUrl}/api/v1/play-testing/opt-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'teacher.ahmed@gmail.com', deviceModel: 'Samsung Galaxy A15' }),
    });
    assert.strictEqual(dupRes.status, 200);
    const dupJson = await dupRes.json();
    assert.strictEqual(dupJson.alreadyEnrolled, true);
  });

  it('3. POST /api/v1/play-testing/feedback rejects empty message and persists valid Arabic feedback', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/v1/play-testing/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.strictEqual(emptyRes.status, 400);

    const validRes = await fetch(`${baseUrl}/api/v1/play-testing/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ratingOffline: 5,
        ratingSpeed: 4,
        ratingArabicUi: 5,
        category: 'offline',
        message: 'الدروس المحملة تفتح بسرعة ممتازة بدون إنترنت على شبكة 3G.',
        deviceMeta: { os: 'android', appVersion: '1.0.5' },
      }),
    });
    assert.strictEqual(validRes.status, 201);
    const validJson = await validRes.json();
    assert.strictEqual(validJson.success, true);
    assert.ok(validJson.feedback?.id);

    const summaryRes = await fetch(`${baseUrl}/api/v1/play-testing/summary`);
    assert.strictEqual(summaryRes.status, 200);
    const summaryJson = await summaryRes.json();
    assert.strictEqual(summaryJson.data.minimumRequiredTesters, 12);
    assert.strictEqual(summaryJson.data.targetTestersCount, 20);
    assert.strictEqual(summaryJson.data.requiredDays, 14);
    assert.ok(summaryJson.data.activeTestersCount >= 1);
  });

  it('4. SuperAdmin endpoints enforce role isolation, resolve feedback, and invalidate app_update_control cache', async () => {
    const studentDeny = await fetch(`${baseUrl}/api/super-admin/play-testing/overview`, {
      headers: { Authorization: 'Bearer test', 'x-user-role': 'student', 'x-user-id': 'std-1' },
    });
    assert.strictEqual(studentDeny.status, 403);

    const overviewRes = await fetch(`${baseUrl}/api/super-admin/play-testing/overview`, {
      headers: { Authorization: 'Bearer test', 'x-user-role': 'super_admin', 'x-user-id': 'default-super-admin' },
    });
    assert.strictEqual(overviewRes.status, 200);
    const overviewJson = await overviewRes.json();
    assert.ok(overviewJson.questionnaire.q1.length > 20);
    assert.ok(overviewJson.feedback.length >= 1);

    const fbId = overviewJson.feedback[0].id;
    const patchRes = await fetch(`${baseUrl}/api/super-admin/play-testing/feedback/${fbId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test',
        'x-user-role': 'super_admin',
        'x-user-id': 'default-super-admin',
      },
      body: JSON.stringify({ status: 'fixed_in_release', resolved_in_version: '1.0.5' }),
    });
    assert.strictEqual(patchRes.status, 200);

    // Update app_update_control & ensure cache invalidated immediately
    const updateCfg = await fetch(`${baseUrl}/api/super-admin/config/app-update-control`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test',
        'x-user-role': 'super_admin',
        'x-user-id': 'default-super-admin',
      },
      body: JSON.stringify({ release_stage: 'production', latest_version: '1.0.6', rollout_fraction: 0.5 }),
    });
    assert.strictEqual(updateCfg.status, 200);

    const publicCfg = await fetch(`${baseUrl}/api/v1/config/app_update_control`);
    const publicJson = await publicCfg.json();
    assert.strictEqual(publicJson.data.release_stage, 'production');
    assert.strictEqual(publicJson.data.latest_version, '1.0.6');
  });

  it('5. googlePlayClient builds staged rollout payloads and always deletes uncommitted edits on error', async () => {
    const staged = buildTrackReleasePayload({
      track: 'production',
      versionCodes: ['11'],
      releaseName: '1.0.5',
      rolloutFraction: 0.2,
    });
    assert.strictEqual(staged.track, 'production');
    assert.strictEqual(staged.releases[0].status, 'inProgress');
    assert.strictEqual(staged.releases[0].userFraction, 0.2);

    const full = buildTrackReleasePayload({
      track: 'alpha',
      versionCodes: ['11'],
      releaseName: '1.0.5',
      rolloutFraction: 1.0,
    });
    assert.strictEqual(full.releases[0].status, 'completed');
    assert.strictEqual(full.releases[0].userFraction, undefined);

    let deletedId = '';
    await assert.rejects(
      () =>
        withPlayEdit(
          {
            packageName: 'com.lmsyemen.expo',
            token: 'fake-token',
            autoCommit: true,
            transport: {
              createEdit: async () => 'edit-abc',
              deleteEdit: async (_pkg, editId) => {
                deletedId = editId;
              },
              commitEdit: async () => ({ id: 'committed' }),
            },
          },
          async () => {
            throw new Error('simulated failure mid-edit');
          }
        ),
      /simulated failure mid-edit/
    );
    assert.strictEqual(deletedId, 'edit-abc');
  });
});
