process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { app } from '../api/index';
import { registerSubscriptionAndParentRoutes } from '../api/_lib/subscriptions_and_parent_router';

describe('Platform GIF Loader, Parent 6-Digit Accounts, Password Control & Real Progress Tracking', () => {
  let apiServer: http.Server;
  let apiBaseUrl: string;
  let parentRouterServer: http.Server;
  let parentRouterBaseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      apiServer = app.listen(0, () => {
        const address = apiServer.address() as any;
        apiBaseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });

    // Standalone router harness with deterministic in-memory DB mock for analytics & WhatsApp report
    const todayIso = new Date().toISOString().slice(0, 10);
    const mockDb = {
      parent_student: [
        {
          id: 'link-empty',
          parent_id: 'parent-mock-1',
          student_id: 'student-new-empty',
          daily_goal_minutes: 45,
          daily_goal_lessons: 2,
          whatsapp_phone: '770000001',
        },
        {
          id: 'link-active',
          parent_id: 'parent-mock-1',
          student_id: 'student-active-1',
          daily_goal_minutes: 60,
          daily_goal_lessons: 3,
          whatsapp_phone: '770000002',
        },
      ],
      profiles: [
        {
          id: 'student-new-empty',
          full_name: 'طالب جديد',
          username: 'STU-BF9C-1270',
          custom_id: 'STU-BF9C-1270',
          avatar_url: null,
          grade: '10',
          phone: '770000001',
          role: 'student',
          parent_id: null,
        },
        {
          id: 'student-active-1',
          full_name: 'طالبة متفوقة',
          username: '915204',
          custom_id: 'STU-BF9C-1271',
          avatar_url: null,
          grade: '12',
          phone: '770000002',
          role: 'student',
          parent_id: 'parent-mock-1',
        },
      ] as any[],
      user_stats: [
        { user_id: 'student-active-1', gems: 75, total_xp: 320, current_streak: 3 },
      ],
      subscriptions: [
        { user_id: 'student-active-1', plan_name: 'باقة التميز', end_date: '2027-01-01', status: 'active' },
      ],
      activity_progress: [
        { user_id: 'student-active-1', lesson_id: 'les-1', score: 92, completed_at: `${todayIso}T09:00:00Z`, status: 'completed' },
        { user_id: 'student-active-1', lesson_id: 'les-2', score: 80, completed_at: '2026-01-01T10:00:00Z', status: 'completed' },
      ],
      user_progress: [
        { user_id: 'student-active-1', lesson_id: 'les-1', status: 'completed', updated_at: `${todayIso}T09:00:00Z` },
        { user_id: 'student-active-1', lesson_id: 'les-2', status: 'completed', updated_at: '2026-01-01T10:00:00Z' },
        { user_id: 'student-active-1', lesson_id: 'les-3', status: 'completed', updated_at: `${todayIso}T11:00:00Z` },
      ],
      enrollments: [
        {
          user_id: 'student-active-1',
          course_id: 'course-phy-12',
          courses: { id: 'course-phy-12', title: 'الفيزياء للصف الثالث الثانوي', slug: 'phy12', status: 'active' },
        },
      ],
      modules: [
        {
          course_id: 'course-phy-12',
          lessons: [{ id: 'les-1' }, { id: 'les-2' }, { id: 'les-3' }, { id: 'les-4' }],
        },
      ],
    };

    const createBuilder = (table: string) => {
      const filters: Record<string, any> = {};
      const inFilters: Record<string, any[]> = {};
      const runRows = () => {
        const rows = (mockDb as any)[table] || [];
        return rows.filter((row: any) => {
          for (const [k, v] of Object.entries(filters)) {
            if (row[k] !== v) return false;
          }
          for (const [k, list] of Object.entries(inFilters)) {
            if (!list.includes(row[k])) return false;
          }
          return true;
        });
      };
      const b: any = {
        select: () => b,
        eq: (k: string, v: any) => { filters[k] = v; return b; },
        in: (k: string, arr: any[]) => { inFilters[k] = arr; return b; },
        order: () => b,
        limit: () => b,
        maybeSingle: async () => ({ data: runRows()[0] || null, error: null }),
        single: async () => ({ data: runRows()[0] || null, error: null }),
        then: (resolve: any) => resolve({ data: runRows(), error: null }),
      };
      return b;
    };

    const subApp = express();
    subApp.use(express.json());
    registerSubscriptionAndParentRoutes(
      subApp,
      () => ({ from: (t: string) => createBuilder(t) }),
      (req: any, _res: any, next: any) => {
        req.user = { id: req.headers['x-user-id'] || 'parent-mock-1', role: 'parent' };
        next();
      }
    );

    await new Promise<void>((resolve) => {
      parentRouterServer = subApp.listen(0, () => {
        const address = parentRouterServer.address() as any;
        parentRouterBaseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await Promise.all([
      new Promise<void>((resolve) => apiServer.close(() => resolve())),
      new Promise<void>((resolve) => parentRouterServer.close(() => resolve())),
    ]);
  });

  it('1. POST /api/students enforces parent authorization and validates name/password without requiring a 6-digit accountCode', async () => {
    // Non-parent role rejected
    const forbiddenRes = await fetch(`${apiBaseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'student-caller-1',
        'x-user-role': 'student',
      },
      body: JSON.stringify({
        fullName: 'طالب تجريبي',
        password: 'password123',
      }),
    });
    assert.strictEqual(forbiddenRes.status, 403);

    // Missing/short fullName rejected with 400
    const badNameRes = await fetch(`${apiBaseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'parent-caller-1',
        'x-user-role': 'parent',
      },
      body: JSON.stringify({
        fullName: 'أ',
        password: 'password123',
      }),
    });
    assert.strictEqual(badNameRes.status, 400);

    // Short password rejected with 400
    const shortPwdRes = await fetch(`${apiBaseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'parent-caller-1',
        'x-user-role': 'parent',
      },
      body: JSON.stringify({
        fullName: 'أحمد علي',
        password: '123',
      }),
    });
    assert.strictEqual(shortPwdRes.status, 400);
  });

  it('2. POST /api/parent/reset-child-password validates caller role, student UUID, and minimum password length', async () => {
    const nonParentRes = await fetch(`${apiBaseUrl}/api/parent/reset-child-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'teacher-1',
        'x-user-role': 'teacher',
      },
      body: JSON.stringify({
        studentId: '11111111-1111-4111-8111-111111111111',
        newPassword: 'newpassword123',
      }),
    });
    assert.strictEqual(nonParentRes.status, 403);

    const badUuidRes = await fetch(`${apiBaseUrl}/api/parent/reset-child-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'parent-1',
        'x-user-role': 'parent',
      },
      body: JSON.stringify({
        studentId: 'not-a-uuid',
        newPassword: 'newpassword123',
      }),
    });
    assert.strictEqual(badUuidRes.status, 400);

    const shortPwdRes = await fetch(`${apiBaseUrl}/api/parent/reset-child-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': 'parent-1',
        'x-user-role': 'parent',
      },
      body: JSON.stringify({
        studentId: '11111111-1111-4111-8111-111111111111',
        newPassword: '123',
      }),
    });
    assert.strictEqual(shortPwdRes.status, 400);
  });

  it('2b. DELETE /api/parent/children/:studentId enforces parent role and valid student UUID', async () => {
    const nonParentRes = await fetch(`${apiBaseUrl}/api/parent/children/11111111-1111-4111-8111-111111111111`, {
      method: 'DELETE',
      headers: {
        'Authorization': 'Bearer test',
        'x-user-id': 'student-1',
        'x-user-role': 'student',
      },
    });
    assert.strictEqual(nonParentRes.status, 403);

    const badUuidRes = await fetch(`${apiBaseUrl}/api/parent/children/not-a-uuid`, {
      method: 'DELETE',
      headers: {
        'Authorization': 'Bearer test',
        'x-user-id': 'parent-1',
        'x-user-role': 'parent',
      },
    });
    assert.strictEqual(badUuidRes.status, 400);

    const selfDeleteRes = await fetch(`${apiBaseUrl}/api/parent/delete-child`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test',
        'x-user-id': '11111111-1111-4111-8111-111111111111',
        'x-user-role': 'parent',
      },
      body: JSON.stringify({
        studentId: '11111111-1111-4111-8111-111111111111',
      }),
    });
    assert.strictEqual(selfDeleteRes.status, 400);
  });

  it('3. GET /api/parent/children-detailed-analytics returns true zero progress for new students and real DB calculations for active students', async () => {
    const res = await fetch(`${parentRouterBaseUrl}/api/parent/children-detailed-analytics`, {
      headers: { 'x-user-id': 'parent-mock-1' },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.children.length, 2);

    const emptyChild = json.children.find((c: any) => c.id === 'student-new-empty');
    assert.ok(emptyChild);
    assert.strictEqual(emptyChild.accountCode, 'STU-BF9C-1270');
    assert.strictEqual(emptyChild.username, 'STU-BF9C-1270');
    assert.strictEqual(emptyChild.totalCompleted, 0);
    assert.strictEqual(emptyChild.todayLessonsCompleted, 0);
    assert.strictEqual(emptyChild.avgScore, 0);
    assert.strictEqual(emptyChild.gemsBalance, 0);
    assert.strictEqual(emptyChild.totalXp, 0);
    assert.strictEqual(emptyChild.streak, 0);
    assert.deepStrictEqual(emptyChild.subjectMastery, []);

    const activeChild = json.children.find((c: any) => c.id === 'student-active-1');
    assert.ok(activeChild);
    assert.strictEqual(activeChild.accountCode, 'STU-BF9C-1271');
    assert.strictEqual(activeChild.totalCompleted, 3);
    assert.strictEqual(activeChild.todayLessonsCompleted, 2);
    assert.strictEqual(activeChild.avgScore, 86); // Math.round((92 + 80) / 2)
    assert.strictEqual(activeChild.gemsBalance, 75);
    assert.strictEqual(activeChild.totalXp, 320);
    assert.strictEqual(activeChild.streak, 3);
    assert.strictEqual(activeChild.subjectMastery.length, 1);
    assert.strictEqual(activeChild.subjectMastery[0].subject, 'الفيزياء للصف الثالث الثانوي');
    assert.strictEqual(activeChild.subjectMastery[0].completedLessons, 3);
    assert.strictEqual(activeChild.subjectMastery[0].totalLessons, 4);
    assert.strictEqual(activeChild.subjectMastery[0].percent, 75);
  });

  it('4. POST /api/parent/generate-whatsapp-report preserves real 0 metrics without substituting fake values', async () => {
    const res = await fetch(`${parentRouterBaseUrl}/api/parent/generate-whatsapp-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'سالم علي',
        grade: '10',
        avgScore: 0,
        totalCompleted: 0,
        streak: 0,
        gems: 0,
      }),
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(json.reportText.includes('*0%*'));
    assert.ok(json.reportText.includes('*0 درساً ونشاطاً*'));
    assert.ok(!json.reportText.includes('*90%*'));
    assert.ok(!json.reportText.includes('*200 نقطة*'));
  });

  it('5. Platform UI uses GifLoader across courses, lessons, classrooms, routes, and parent dashboard', () => {
    const gifLoaderSrc = fs.readFileSync(path.resolve('src/components/GifLoader.tsx'), 'utf-8');
    assert.ok(gifLoaderSrc.includes("toSafeAssetUrl('/splash-anim.gif')"));

    const filesExpectingGifLoader = [
      'src/App.tsx',
      'src/pages/CourseListV2.tsx',
      'src/pages/Dashboard.tsx',
      'src/components/CourseViewer.tsx',
      'src/components/CourseViewerV2.tsx',
      'src/components/CourseOverview.tsx',
      'src/components/ModuleViewer.tsx',
      'src/components/LessonActivityViewer.tsx',
      'src/components/renderers/ClassroomViewer.tsx',
      'src/components/renderers/HtmlViewer.tsx',
      'src/components/renderers/SimulationViewer.tsx',
      'src/modules/local-players/LocalClassroomPlayer.tsx',
      'src/modules/local-players/LocalPrintedPagesPlayer.tsx',
      'src/components/ParentDashboard.tsx',
    ];

    for (const relPath of filesExpectingGifLoader) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf-8');
      assert.ok(content.includes('<GifLoader'), `${relPath} must render <GifLoader />`);
    }

    const parentDashSrc = fs.readFileSync(path.resolve('src/components/ParentDashboard.tsx'), 'utf-8');
    assert.ok(!parentDashSrc.includes('if (!user || !activeTenant) return;'), 'Parent student creation must not block on null activeTenant');
    assert.ok(parentDashSrc.includes("toApiUrl('/api/students')"), 'ParentDashboard must use toApiUrl for /api/students');
    assert.ok(parentDashSrc.includes("toApiUrl('/api/parent/reset-child-password')"), 'ParentDashboard must use toApiUrl for password reset');
    assert.ok(!parentDashSrc.includes('apiMatch.gemsBalance || 150'), 'ParentDashboard must not fall back to fake gems');
    assert.ok(!parentDashSrc.includes('apiMatch.totalXp || 450'), 'ParentDashboard must not fall back to fake XP');
    assert.ok(!parentDashSrc.includes('pattern="\\d{6}"'), 'ParentDashboard add student modal must not require a 6-digit student number');
    assert.ok(!parentDashSrc.includes('generateSixDigitStudentCode'), 'ParentDashboard must not generate 6-digit student numbers');
    assert.ok(parentDashSrc.includes('/api/parent/children/'), 'ParentDashboard must expose child account deletion endpoint');

    const analyticsSrc = fs.readFileSync(path.resolve('src/components/ParentChildAnalytics.tsx'), 'utf-8');
    assert.ok(analyticsSrc.includes('avgScore = 0'), 'ParentChildAnalytics must default avgScore to 0');
    assert.ok(analyticsSrc.includes('subjectMastery = []'), 'ParentChildAnalytics must default subjectMastery to empty array');

    assert.ok(fs.existsSync(path.resolve('.agents/skills/classroom-processor-tester/SKILL.md')), 'Classroom processor & tester skill must exist');
  });
});
