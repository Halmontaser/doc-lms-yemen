process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { app } from '../api/index';
import {
  normalizeLoginIdentifier,
  buildPhoneLookupVariants,
  resolveCandidateEmailsForLogin,
  signInWithIdentifier,
  createParentStudentAccount,
} from '../api/_lib/student_auth_helper';
import { mapStructureLesson, SLIM_STRUCTURE_MODULES_SELECT } from '../src/lib/courseStructureMapper';
import { getSyncCachedCourseStructure, setSyncMemoryCourseStructure, clearCourseStructureCache } from '../src/lib/courseStorageCache';

describe('Parent-Generated Student Auth & CourseOverview Performance Fixes', () => {
  let apiServer: http.Server;
  let apiBaseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      apiServer = app.listen(0, () => {
        const address = apiServer.address() as any;
        apiBaseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await clearCourseStructureCache();
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
  });

  it('1. normalizeLoginIdentifier converts Arabic/Persian digits and dashes cleanly', () => {
    assert.strictEqual(normalizeLoginIdentifier(' ٠٣٩٣٨٣٣ '), '0393833');
    assert.strictEqual(normalizeLoginIdentifier('STU–BF9C—١٢٧١'), 'STU-BF9C-1271');
    assert.strictEqual(normalizeLoginIdentifier('۷۸۵۵۹۳۷۳۸'), '785593738');
  });

  it('2. buildPhoneLookupVariants expands Yemeni prefix variants cleanly', () => {
    const v1 = buildPhoneLookupVariants('773053961');
    assert.ok(v1.includes('773053961'));
    assert.ok(v1.includes('967773053961'));
    assert.ok(v1.includes('0773053961'));

    const v2 = buildPhoneLookupVariants('00967773053961');
    assert.ok(v2.includes('773053961'));
  });

  it('3. resolveCandidateEmailsForLogin & signInWithIdentifier resolve custom_id (STU-...) and legacy 6-digit/numeric student usernames', async () => {
    const confirmedUpdates: Array<{ id: string; payload: any }> = [];
    const mockProfiles = [
      { id: 'stu-legacy-6digit', custom_id: 'STU-BF9C-1271', username: '393833', role: 'student', phone: '' },
      { id: 'stu-numeric-9digit', custom_id: 'STU-BF9C-1067', username: '785593738', role: 'student', phone: '785593738' },
    ];
    const mockUsers: Record<string, any> = {
      'stu-legacy-6digit': { id: 'stu-legacy-6digit', email: '393833@nexus-internal.com', email_confirmed_at: null },
      'stu-numeric-9digit': { id: 'stu-numeric-9digit', email: '785593738@nexus-internal.com', email_confirmed_at: '2026-12-01T00:00:00Z' },
    };

    const mockAdminClient = {
      from: (table: string) => {
        assert.strictEqual(table, 'profiles');
        const state: { op?: string; col?: string; val?: any } = {};
        const builder: any = {
          select: () => builder,
          ilike: (col: string, val: string) => {
            state.op = 'ilike';
            state.col = col;
            state.val = val;
            return builder;
          },
          in: (col: string, val: string[]) => {
            state.op = 'in';
            state.col = col;
            state.val = val;
            return builder;
          },
          limit: async () => {
            const rows = mockProfiles.filter((p: any) => {
              const target = String(p[state.col!] || '');
              if (state.op === 'ilike') {
                return target.toLowerCase() === String(state.val || '').toLowerCase();
              }
              if (state.op === 'in') {
                return Array.isArray(state.val) && state.val.includes(target);
              }
              return false;
            });
            return { data: rows, error: null };
          },
        };
        return builder;
      },
      auth: {
        admin: {
          getUserById: async (id: string) => ({ data: { user: mockUsers[id] || null }, error: null }),
          updateUserById: async (id: string, payload: any) => {
            confirmedUpdates.push({ id, payload });
            return { data: { user: mockUsers[id] }, error: null };
          },
        },
      },
    };

    // Student types STU-BF9C-1271 (or with Arabic digits) even though auth email is 393833@nexus-internal.com
    const resolvedStu = await resolveCandidateEmailsForLogin(mockAdminClient, 'STU-BF9C-١٢٧١');
    assert.ok(resolvedStu.emails.includes('393833@nexus-internal.com'));
    assert.strictEqual(resolvedStu.displayIdentifier, 'STU-BF9C-1271');
    assert.strictEqual(confirmedUpdates.length, 1);
    assert.strictEqual(confirmedUpdates[0].payload.email_confirm, true);

    // signInWithIdentifier tries authoritative resolved email before fallbacks
    const mockAuthClient = {
      auth: {
        signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
          if (email === '785593738@nexus-internal.com' && password === 'secret123') {
            return {
              data: {
                session: { access_token: 'tok-ok', refresh_token: 'ref-ok' },
                user: { id: 'stu-numeric-9digit', email },
              },
              error: null,
            };
          }
          return { data: null, error: { message: 'Invalid login credentials' } };
        },
      },
    };

    const signedIn = await signInWithIdentifier({
      adminClient: mockAdminClient,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon',
      identifier: '785593738',
      password: 'secret123',
      authClient: mockAuthClient,
    });
    assert.ok(signedIn);
    assert.strictEqual(signedIn.session.access_token, 'tok-ok');

    const rejected = await signInWithIdentifier({
      adminClient: mockAdminClient,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon',
      identifier: '785593738',
      password: 'wrong-password',
      authClient: mockAuthClient,
    });
    assert.strictEqual(rejected, null);
  });

  it('4. POST /api/auth/login validates missing credentials cleanly without error leak', async () => {
    const res = await fetch(`${apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '', password: '' }),
    });
    assert.strictEqual(res.status, 400);
  });

  it('5. createParentStudentAccount propagates updateUserById failures instead of silently leaving pending email', async () => {
    const fakeAdmin: any = {
      from: (table: string) => {
        const b: any = {
          select: () => b,
          eq: () => b,
          limit: () => b,
          maybeSingle: async () => {
            if (table === 'memberships') return { data: { tenant_id: '11111111-1111-4111-8111-111111111111' }, error: null };
            if (table === 'profiles') return { data: { custom_id: 'STU-1111-1001', username: null }, error: null };
            return { data: null, error: null };
          },
          upsert: async () => ({ error: null }),
          update: () => ({ eq: async () => ({ error: null }) }),
        };
        return b;
      },
      auth: {
        admin: {
          createUser: async () => ({ data: { user: { id: '22222222-2222-4222-8222-222222222222' } }, error: null }),
          updateUserById: async () => ({ data: null, error: new Error('Auth email update conflict') }),
        },
      },
    };

    await assert.rejects(
      () =>
        createParentStudentAccount(
          fakeAdmin,
          { id: 'parent-1', role: 'parent', user_metadata: { role: 'parent' } },
          { fullName: 'سالم محمد علي', password: 'pass1234', grade: '10' }
        ),
      /Auth email update conflict/
    );
  });

  it('6. mapStructureLesson handles slim PostgREST aliases and getSyncCachedCourseStructure hits 0ms memory cache', () => {
    assert.ok(SLIM_STRUCTURE_MODULES_SELECT.includes('start_page:metadata->>start_page'));
    assert.ok(!SLIM_STRUCTURE_MODULES_SELECT.includes('lessons(id, module_id, title, slug, order_index, metadata)'));

    const mappedSlim = mapStructureLesson(
      {
        id: 'les-1',
        slug: 'phy10_u1_u1l2',
        title: 'الحركة المنتظمة',
        start_page: '12',
        end_page: '18',
        order_index: 1,
        html_file_enabled: 'false',
        lesson_html: 'ignored.html',
      },
      { respectHtmlFlag: true }
    );
    assert.strictEqual(mappedSlim.lesson_code, 'u1l2');
    assert.strictEqual(mappedSlim.start_page, 12);
    assert.strictEqual(mappedSlim.end_page, 18);
    assert.strictEqual(mappedSlim.html_url, '');

    const mockStructure: any = {
      id: 'c-1',
      title: 'الفيزياء',
      subject: 'الفيزياء',
      subject_code: 'phy10',
      slug: 'phy10',
      metadata: {},
      sub_courses: [],
      units: [],
      raw_subcourses: [],
    };
    setSyncMemoryCourseStructure('phy10', mockStructure, 2026);
    const syncHit = getSyncCachedCourseStructure('PHY10', 2026);
    assert.ok(syncHit);
    assert.strictEqual(syncHit.title, 'الفيزياء');
  });

  it('7. CourseViewerV2, CourseOverview, AppContext, and AuthPage enforce verified performance & auth invariants', () => {
    const viewerSrc = fs.readFileSync(path.resolve('src/components/CourseViewerV2.tsx'), 'utf-8');
    assert.ok(viewerSrc.includes('getSyncCachedCourseStructure'), 'CourseViewerV2 must resolve cached structure synchronously');
    assert.ok(viewerSrc.includes('if (!isLessonViewActive || !currentLessonSummary?.id)'), 'CourseViewerV2 must not eagerly fetch lesson data while viewing CourseOverview');

    const overviewSrc = fs.readFileSync(path.resolve('src/components/CourseOverview.tsx'), 'utf-8');
    assert.ok(overviewSrc.includes('const dailyCourseQuota = useMemo'), 'CourseOverview must hoist dailyCourseQuota out of per-lesson loops');
    assert.ok(overviewSrc.includes('const expandedOfflineStatusMap = useMemo'), 'CourseOverview must precompute expanded offline statuses in a single memoized pass');
    assert.ok(overviewSrc.includes('deepTutorModal.isOpen ? buildCourseDeepTutorContexts'), 'CourseOverview must defer DeepTutor context construction until opened');

    const appCtxSrc = fs.readFileSync(path.resolve('src/context/AppContext.tsx'), 'utf-8');
    assert.ok(appCtxSrc.includes('lessonVisitedPrefixCounts'), 'AppContext getLessonMastery must use O(1) indexed prefix Map');

    const authPageSrc = fs.readFileSync(path.resolve('src/pages/AuthPage.tsx'), 'utf-8');
    assert.ok(authPageSrc.includes("toApiUrl('/api/auth/login')"), 'AuthPage must use unified /api/auth/login identifier endpoint');
  });
});
