import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'node:http';
import { createFeatureGate } from '../api/_lib/feature_controller_router';
import {
  buildCourseUnitProgressTree,
  registerStudentTrackingRoutes,
  resolveSessionUuid,
} from '../api/_lib/student_tracking_router';
import { registerOfflineSyncRoutes } from '../api/_lib/offline_sync_router';

function createMockSupabase() {
  const tables: Record<string, any[]> = {
    student_study_sessions: [],
    xapi_statements: [],
    student_courseviewer_assets: [],
    parent_student: [{ parent_id: 'parent-1', student_id: 'student-1' }],
    profiles: [
      { id: 'student-1', full_name: 'أحمد علي', parent_id: 'parent-1', role: 'student' },
      { id: 'student-other', full_name: 'طالب آخر', parent_id: null, role: 'student' },
      { id: 'parent-1', full_name: 'ولي الأمر', role: 'parent' },
    ],
    user_progress: [],
    learning_events: [],
    user_stats: [],
  };
  let featureStateOverride: Record<string, any> | null = null;
  const rpcCalls: Array<{ fn: string; args: any }> = [];

  const makeBuilder = (tableName: string) => {
    let filters: Array<(row: any) => boolean> = [];
    let limitVal: number | null = null;
    let sortKey: string | null = null;
    let sortAsc = true;

    const applyQuery = () => {
      let rows = (tables[tableName] || []).filter((r) => filters.every((fn) => fn(r)));
      if (sortKey) {
        rows = [...rows].sort((a, b) => {
          const av = String(a[sortKey!] || '');
          const bv = String(b[sortKey!] || '');
          return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (limitVal !== null) rows = rows.slice(0, limitVal);
      return rows;
    };

    const builder: any = {
      select: () => builder,
      eq: (col: string, val: any) => {
        filters.push((r) => r[col] === val);
        return builder;
      },
      in: (col: string, vals: any[]) => {
        filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      gte: (col: string, val: any) => {
        filters.push((r) => String(r[col] || '') >= String(val));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        sortKey = col;
        sortAsc = opts?.ascending !== false;
        return builder;
      },
      limit: (n: number) => {
        limitVal = n;
        return builder;
      },
      maybeSingle: async () => ({ data: applyQuery()[0] || null, error: null }),
      single: async () => ({ data: applyQuery()[0] || null, error: null }),
      then: (resolve: any) => resolve({ data: applyQuery(), error: null }),
      insert: async (payload: any) => {
        const rows = Array.isArray(payload) ? payload : [payload];
        const inserted: any[] = [];
        for (const r of rows) {
          if (tableName === 'xapi_statements' && r.client_statement_id) {
            const dup = tables.xapi_statements.find((x) => x.client_statement_id === r.client_statement_id);
            if (dup) return { data: null, error: { code: '23505', message: 'duplicate client_statement_id' } };
          }
          if (tableName === 'student_study_sessions' && r.client_session_id) {
            const dup = tables.student_study_sessions.find((x) => x.client_session_id === r.client_session_id);
            if (dup) return { data: null, error: { code: '23505', message: 'duplicate client_session_id' } };
          }
          const row = { id: r.id || `${tableName}_${tables[tableName].length + 1}`, created_at: new Date().toISOString(), ...r };
          tables[tableName].push(row);
          inserted.push(row);
        }
        return { data: inserted, error: null };
      },
      upsert: (payload: any, opts?: { onConflict?: string }) => {
        const rows = Array.isArray(payload) ? payload : [payload];
        const conflictCols = (opts?.onConflict || '').split(',').map((s) => s.trim()).filter(Boolean);
        const upserted: any[] = [];
        for (const r of rows) {
          const existingIdx = conflictCols.length > 0
            ? tables[tableName].findIndex((row) => conflictCols.every((c) => row[c] === r[c]))
            : -1;
          if (existingIdx >= 0) {
            tables[tableName][existingIdx] = { ...tables[tableName][existingIdx], ...r };
            upserted.push(tables[tableName][existingIdx]);
          } else {
            const row = { id: r.id || `${tableName}_${tables[tableName].length + 1}`, created_at: new Date().toISOString(), ...r };
            tables[tableName].push(row);
            upserted.push(row);
          }
        }
        const chain: any = {
          select: () => chain,
          maybeSingle: async () => ({ data: upserted[0] || null, error: null }),
          single: async () => ({ data: upserted[0] || null, error: null }),
          then: (resolve: any) => resolve({ data: upserted, error: null }),
        };
        return chain;
      },
    };
    return builder;
  };

  return {
    tables,
    rpcCalls,
    setFeatureOverride: (ov: Record<string, any> | null) => {
      featureStateOverride = ov;
    },
    client: {
      from: (name: string) => makeBuilder(name),
      rpc: async (fn: string, args?: any) => {
        rpcCalls.push({ fn, args });
        if (fn === 'resolve_user_features') {
          return {
            data: featureStateOverride || {
              'student-tracking': {
                state: 'enabled',
                source: 'global',
                name_ar: 'تتبع نشاط وجلسات الطالب',
                name_en: 'Student Activity & Session Tracking',
                category: 'analytics',
                is_core: true,
              },
            },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    },
  };
}

describe('Student Tracking Backend API & Feature Gate', () => {
  let server: http.Server;
  let baseUrl: string;
  let mockDb: ReturnType<typeof createMockSupabase>;
  let gate: ReturnType<typeof createFeatureGate>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    mockDb = createMockSupabase();
    gate = createFeatureGate(() => mockDb.client);
    const app = express();
    app.use(express.json());

    const auth = (req: any, _res: any, next: any) => {
      const uid = String(req.headers['x-user-id'] || 'student-1');
      const role = String(req.headers['x-user-role'] || 'student');
      req.user = { id: uid, role, user_metadata: { role } };
      next();
    };

    registerStudentTrackingRoutes(app, () => mockDb.client, auth, gate);
    registerOfflineSyncRoutes(app, () => mockDb.client, { featureMiddleware: gate.require('student-tracking') });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('1. POST /api/tracking/sync ingests offline sessions, xAPI statements, and CourseViewer2 assets idempotently', async () => {
    const payload = {
      sessions: [
        {
          clientSessionId: 'sess_offline_1',
          courseSlug: 'bio10p1',
          unitCode: 'u1',
          lessonCode: 'l1',
          activityType: 'classrooms',
          connectivityMode: 'offline',
          assetSource: 'courseviewer2_localdb',
          platform: 'web',
          status: 'completed',
          durationSeconds: 300,
          activeSeconds: 240,
          progressPercent: 100,
          startedAt: '2026-12-07T01:00:00.000Z',
          lastHeartbeatAt: '2026-12-07T01:05:00.000Z',
          endedAt: '2026-12-07T01:05:00.000Z',
          queuedOffline: true,
        },
      ],
      statements: [
        {
          clientStatementId: 'xapi_offline_1',
          sessionId: 'sess_offline_1',
          verb: 'completed',
          verbIri: 'http://adlnet.gov/expapi/verbs/completed',
          activityId: 'bio10p1/u1/l1/classrooms',
          objectIri: 'https://lms-yemen.com/xapi/activities/bio10p1/u1/l1/classrooms',
          activityType: 'classrooms',
          courseSlug: 'bio10p1',
          unitCode: 'u1',
          lessonCode: 'l1',
          connectivityMode: 'offline',
          assetSource: 'courseviewer2_localdb',
          durationSeconds: 240,
          completion: true,
          occurredAt: '2026-12-07T01:05:00.000Z',
        },
      ],
      assets: [
        {
          courseSlug: 'bio10p1',
          unitCode: 'u1',
          lessonCode: 'l1',
          classroomId: '1v_nRmh_wh',
          title: 'الخلية',
          hasClassroom: true,
          hasPages: true,
          hasHtml: false,
          pagesCount: 6,
          sizeBytes: 102400,
          isComplete: true,
          lastVerifiedAt: '2026-12-07T01:00:00.000Z',
        },
      ],
    };

    const res1 = await fetch(`${baseUrl}/api/tracking/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'student-1' },
      body: JSON.stringify(payload),
    });
    assert.strictEqual(res1.status, 200);
    const json1 = await res1.json();
    assert.strictEqual(json1.success, true);
    assert.strictEqual(json1.syncedSessions, 1);
    assert.strictEqual(json1.syncedStatements, 1);
    assert.strictEqual(json1.syncedAssets, 1);

    assert.strictEqual(mockDb.tables.student_study_sessions[0].connectivity_mode, 'offline');
    assert.strictEqual(mockDb.tables.student_study_sessions[0].asset_source, 'courseviewer2_localdb');
    assert.strictEqual(mockDb.tables.xapi_statements[0].connectivity_mode, 'offline');

    // Replay same batch -> idempotent, zero duplicate rows
    const res2 = await fetch(`${baseUrl}/api/tracking/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'student-1' },
      body: JSON.stringify(payload),
    });
    assert.strictEqual(res2.status, 200);
    const json2 = await res2.json();
    assert.strictEqual(mockDb.tables.xapi_statements.length, 1);
    assert.strictEqual(json2.duplicateCount >= 1, true);
  });

  it('2. POST /api/v1/sync/offline_event enforces auth/IDOR on XAPI_STATEMENT & STUDY_SESSION with 409 idempotency', async () => {
    const id = `evt_sync_${Date.now()}`;

    const unauth = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': `${id}_unauth` },
      body: JSON.stringify({
        id: `${id}_unauth`,
        actionType: 'XAPI_STATEMENT',
        payload: { studentId: 'student-1', verb: 'experienced', activityId: 'chem10/u1/l1/printed' },
      }),
    });
    assert.strictEqual(unauth.status, 401);

    const idor = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': `${id}_idor`, 'x-user-id': 'student-1' },
      body: JSON.stringify({
        id: `${id}_idor`,
        actionType: 'XAPI_STATEMENT',
        payload: { studentId: 'student-2', verb: 'experienced', activityId: 'chem10/u1/l1/printed' },
      }),
    });
    assert.strictEqual(idor.status, 403);

    const res1 = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': id, 'x-user-id': 'student-1' },
      body: JSON.stringify({
        id,
        actionType: 'XAPI_STATEMENT',
        payload: {
          studentId: 'student-1',
          clientStatementId: id,
          verb: 'experienced',
          activityId: 'chem10/u1/l1/printed',
          activityType: 'printed',
          assetSource: 'courseviewer2_localdb',
        },
        clientTimestamp: Date.now(),
      }),
    });
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(mockDb.tables.xapi_statements.length, 1);
    assert.strictEqual(mockDb.tables.xapi_statements[0].connectivity_mode, 'offline');

    const res2 = await fetch(`${baseUrl}/api/v1/sync/offline_event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': id, 'x-user-id': 'student-1' },
      body: JSON.stringify({ id, actionType: 'XAPI_STATEMENT', payload: { studentId: 'student-1' } }),
    });
    assert.strictEqual(res2.status, 409);
  });

  it('3. Feature Gate blocks /api/tracking/session when student-tracking is overridden to locked', async () => {
    mockDb.setFeatureOverride({
      'student-tracking': {
        state: 'locked',
        source: 'override',
        name_ar: 'تتبع نشاط وجلسات الطالب',
        name_en: 'Student Activity & Session Tracking',
        category: 'analytics',
        is_core: true,
      },
    });
    gate.invalidate();

    const res = await fetch(`${baseUrl}/api/tracking/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'student-1' },
      body: JSON.stringify({ clientSessionId: 's_locked', connectivityMode: 'online' }),
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.code, 'FEATURE_LOCKED');
  });

  it('4. GET /api/parent/child-tracking/:studentId enforces parent-child link and returns online/offline metrics', async () => {
    mockDb.tables.student_study_sessions.push(
      {
        id: 's1',
        client_session_id: 'cs1',
        user_id: 'student-1',
        connectivity_mode: 'online',
        asset_source: 'online_r2',
        active_seconds: 180,
        status: 'completed',
        started_at: new Date().toISOString(),
      },
      {
        id: 's2',
        client_session_id: 'cs2',
        user_id: 'student-1',
        connectivity_mode: 'offline',
        asset_source: 'courseviewer2_localdb',
        active_seconds: 120,
        status: 'completed',
        started_at: new Date().toISOString(),
      }
    );

    const forbidden = await fetch(`${baseUrl}/api/parent/child-tracking/student-other`, {
      headers: { 'x-user-id': 'parent-1', 'x-user-role': 'parent' },
    });
    assert.strictEqual(forbidden.status, 403);

    const allowed = await fetch(`${baseUrl}/api/parent/child-tracking/student-1`, {
      headers: { 'x-user-id': 'parent-1', 'x-user-role': 'parent' },
    });
    assert.strictEqual(allowed.status, 200);
    const data = await allowed.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.summary.onlineSessionsCount, 1);
    assert.strictEqual(data.summary.offlineSessionsCount, 1);
    assert.strictEqual(data.summary.todayMinutes, 5);
    assert.strictEqual(data.summary.weeklySeries.length, 7);
    assert.ok(data.summary.assetsBreakdown);
  });

  it('5. POST /api/tracking/sync reconciles XP via track_learning_event once per non-duplicate completion/pass statement', async () => {
    const syncPayload = {
      sessions: [],
      statements: [
        {
          clientStatementId: 'stmt-xp-1',
          verb: 'passed',
          activityId: 'phy10p1/u1/l1/test',
          score: 90,
          maxScore: 100,
          success: true,
          connectivityMode: 'offline',
          assetSource: 'courseviewer2_localdb',
        },
      ],
      assets: [
        {
          courseSlug: 'phy10p1',
          unitCode: 'u1',
          lessonCode: 'l1',
          classroomId: 'cls-1',
          hasClassroom: true,
          hasPages: true,
          pagesCount: 4,
          sizeBytes: 1024,
          isComplete: true,
        },
      ],
    };

    const first = await fetch(`${baseUrl}/api/tracking/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'student-1' },
      body: JSON.stringify(syncPayload),
    });
    assert.strictEqual(first.status, 200);
    const firstJson = await first.json();
    assert.strictEqual(firstJson.syncedStatements, 1);
    assert.strictEqual(firstJson.reconciledXpEvents, 1);

    const replay = await fetch(`${baseUrl}/api/tracking/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'student-1' },
      body: JSON.stringify(syncPayload),
    });
    const replayJson = await replay.json();
    assert.strictEqual(replayJson.duplicateCount, 1);
    assert.strictEqual(replayJson.reconciledXpEvents, 0);

    const xpCalls = mockDb.rpcCalls.filter((c) => c.fn === 'track_learning_event');
    assert.strictEqual(xpCalls.length, 1);
    assert.strictEqual(xpCalls[0].args.p_xp_delta, undefined);
    assert.strictEqual(xpCalls[0].args.p_metadata?.xp_hint, 20);
    assert.strictEqual(xpCalls[0].args.p_event_type, 'quiz_passed');
  });

  it('6. resolveSessionUuid handles client sess_... IDs safely without UUID cast errors', async () => {
    const directUuid = '11111111-1111-1111-1111-111111111111';
    assert.strictEqual(await resolveSessionUuid(mockDb.client, directUuid), directUuid);
    assert.strictEqual(await resolveSessionUuid(mockDb.client, 'sess_nonexistent'), null);

    mockDb.tables.student_study_sessions.push({
      id: directUuid,
      client_session_id: 'sess_linked_1',
    });
    assert.strictEqual(await resolveSessionUuid(mockDb.client, 'sess_linked_1'), directUuid);
  });

  it('7. buildCourseUnitProgressTree groups by Course -> Unit -> Percentage with dedup, score normalization, and tenant isolation', () => {
    const c1 = '11111111-1111-1111-1111-111111111111';
    const c2 = '22222222-2222-2222-2222-222222222222';
    const cPrivateOther = '33333333-3333-3333-3333-333333333333';

    const { courseProgress } = buildCourseUnitProgressTree({
      allowedCourseIds: new Set([c1, c2]),
      courses: [
        { id: c1, slug: 'ar10p1', title: 'اللغة العربية - ج1', is_global: true },
        { id: c2, slug: 'ar10p2', title: 'اللغة العربية - ج2', is_global: true },
        { id: cPrivateOther, slug: 'secret-school', title: 'Secret Tenant Course', is_global: false },
      ],
      modules: [
        {
          id: 'mod-1',
          course_id: c1,
          title: 'الوحدة الأولى: النحو',
          slug: 'ar10p1_u1',
          order_index: 1,
          lessons: [
            { id: 'les-1', module_id: 'mod-1', title: 'المبتدأ', slug: 'ar10p1_u1_l1', order_index: 1 },
            { id: 'les-2', module_id: 'mod-1', title: 'الخبر', slug: 'ar10p1_u1_l2', order_index: 2 },
          ],
        },
        {
          id: 'mod-2',
          course_id: c2,
          title: 'الوحدة الأولى: الأدب',
          slug: 'ar10p2_u1',
          order_index: 1,
          lessons: [
            { id: 'les-3', module_id: 'mod-2', title: 'الشعر الجاهلي', slug: 'ar10p2_u1_l1', order_index: 1 },
          ],
        },
        {
          id: 'mod-secret',
          course_id: cPrivateOther,
          title: 'Hidden Module',
          slug: 'secret_u1',
          order_index: 1,
          lessons: [{ id: 'les-secret', module_id: 'mod-secret', title: 'Hidden', slug: 'l1', order_index: 1 }],
        },
      ],
      userProgress: [
        { lesson_id: 'les-1', status: 'completed', score: 80, updated_at: '2026-12-20T10:00:00.000Z' },
      ],
      sessions: [
        // Same lesson (les-1) also completed in session -> must NOT double-count beyond 1/2 (50%)
        {
          course_slug: 'ar10p1',
          unit_code: 'u1',
          lesson_code: 'l1',
          lesson_id: 'les-1',
          connectivity_mode: 'online',
          active_seconds: 300,
          status: 'completed',
          started_at: '2026-12-20T10:00:00.000Z',
        },
        // Subcourse 2 unit u1 must stay separate from subcourse 1 unit u1
        {
          course_slug: 'ar10p2',
          unit_code: 'u1',
          lesson_code: 'l1',
          connectivity_mode: 'offline',
          active_seconds: 180,
          status: 'completed',
          started_at: '2026-12-21T10:00:00.000Z',
        },
        // Unowned private course slug should NOT leak Secret Tenant Course title
        {
          course_slug: 'secret-school',
          unit_code: 'u1',
          lesson_code: 'l1',
          connectivity_mode: 'online',
          active_seconds: 60,
          status: 'active',
          started_at: '2026-12-21T11:00:00.000Z',
        },
      ],
      statements: [
        {
          course_slug: 'ar10p1',
          unit_code: 'u1',
          lesson_code: 'l1',
          verb: 'completed',
          completion: true,
          score: 18,
          max_score: 20, // 90%
          occurred_at: '2026-12-20T10:05:00.000Z',
        },
      ],
      assets: [
        { course_slug: 'ar10p2', unit_code: 'u1', lesson_code: 'l1', is_complete: true },
      ],
    });

    const ar1 = courseProgress.find((c) => c.courseSlug === 'ar10p1');
    const ar2 = courseProgress.find((c) => c.courseSlug === 'ar10p2');
    const secret = courseProgress.find((c) => c.courseSlug === 'secret-school');

    assert.ok(ar1 && ar2);
    assert.strictEqual(ar1.courseTitle, 'اللغة العربية - ج1');
    assert.strictEqual(ar1.totalLessons, 2);
    assert.strictEqual(ar1.completedLessons, 1);
    assert.strictEqual(ar1.progressPercent, 50);
    assert.strictEqual(ar1.units.length, 1);
    assert.strictEqual(ar1.units[0].unitTitle, 'الوحدة الأولى: النحو');
    assert.strictEqual(ar1.units[0].progressPercent, 50);
    assert.strictEqual(ar1.units[0].averageScore, 90);
    assert.strictEqual(ar1.onlineMinutes, 5);

    assert.strictEqual(ar2.courseTitle, 'اللغة العربية - ج2');
    assert.strictEqual(ar2.completedLessons, 1);
    assert.strictEqual(ar2.progressPercent, 100);
    assert.strictEqual(ar2.completedUnits, 1);
    assert.strictEqual(ar2.offlineMinutes, 3);
    assert.strictEqual(ar2.offlineAssetsCount, 1);

    // Private unowned course must fall back to raw slug and NOT reveal 'Secret Tenant Course'
    assert.ok(secret);
    assert.strictEqual(secret.courseTitle, 'secret-school');
    assert.notStrictEqual(secret.courseTitle, 'Secret Tenant Course');
  });

  it('8. GET /api/tracking/summary returns courseProgress grouped by course and unit alongside legacy keys', async () => {
    mockDb.tables.student_study_sessions.push({
      id: 'sess-sum-1',
      client_session_id: 'cs-sum-1',
      user_id: 'student-1',
      course_slug: 'bio10p1',
      unit_code: 'u1',
      lesson_code: 'l1',
      connectivity_mode: 'online',
      asset_source: 'online_r2',
      active_seconds: 240,
      status: 'completed',
      started_at: new Date().toISOString(),
      metadata: { subject_name: 'الأحياء', unit_name: 'الخلية' },
    });

    const res = await fetch(`${baseUrl}/api/tracking/summary`, {
      headers: { 'x-user-id': 'student-1' },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(typeof json.summary.todayMinutes, 'number');
    assert.ok(Array.isArray(json.courseProgress));
    assert.strictEqual(json.courseProgress.length, 1);
    assert.strictEqual(json.courseProgress[0].courseTitle, 'الأحياء');
    assert.strictEqual(json.courseProgress[0].units[0].unitTitle, 'الخلية');
    assert.strictEqual(json.courseProgress[0].units[0].progressPercent, 100);
  });
});
