const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => (mockStorage[key] !== undefined ? mockStorage[key] : null),
    setItem: (key: string, val: string) => {
      mockStorage[key] = String(val);
    },
    removeItem: (key: string) => {
      delete mockStorage[key];
    },
    clear: () => {
      Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    },
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

import fs from 'node:fs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { setFeatureEnabled } from '../src/features/core/featureManager';
import { ParentChildAnalytics } from '../src/components/ParentChildAnalytics';
import { ParentActivityStream } from '../src/components/ParentActivityStream';

describe('Parent Dashboard Tracking & Online/Offline Sync UI', () => {
  beforeEach(() => {
    (globalThis as any).window.localStorage.clear();
    setFeatureEnabled('student-tracking', true);
  });

  it('1. ParentChildAnalytics renders todayStudyMinutes, dailyGoalMinutes, and online vs offline study breakdown', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ParentChildAnalytics, {
          studentId: 'student-1',
          studentName: 'أحمد علي',
          avgScore: 88,
          streak: 4,
          totalCompleted: 12,
          todayLessonsCompleted: 2,
          dailyGoalLessons: 2,
          todayStudyMinutes: 45,
          dailyGoalMinutes: 60,
          onlineSessionsCount: 4,
          offlineSessionsCount: 3,
          onlineMinutes: 80,
          offlineMinutes: 55,
          courseviewerAssetsCount: 7,
          lastConnectivityMode: 'offline',
          weeklySeries: [
            { date: '2026-12-06', onlineMinutes: 20, offlineMinutes: 15 },
            { date: '2026-12-07', onlineMinutes: 30, offlineMinutes: 25 },
          ],
          courseviewerAssets: [
            { title: 'الخلية النباتية', has_classroom: true, has_pages: true },
          ],
          subjectMastery: [{ subject: 'الأحياء', percent: 85 }],
        })
      )
    );

    assert.ok(html.includes('45'), 'Should display todayStudyMinutes');
    assert.ok(html.includes('60'), 'Should display dailyGoalMinutes');
    assert.ok(html.includes('متصل بالإنترنت'), 'Should display online label');
    assert.ok(html.includes('بدون إنترنت'), 'Should display offline label');
    assert.ok(html.includes('CourseViewer2'), 'Should reference CourseViewer2 offline assets');
    assert.ok(html.includes('النشاط الأسبوعي'), 'Should render 7-day breakdown');
    assert.ok(html.includes('الخلية النباتية'), 'Should render CourseViewer2 asset title');
    assert.ok(html.includes('7'), 'Should display CourseViewer2 downloaded lessons count');
  });

  it('2. ParentActivityStream renders online/offline filter tabs and CourseViewer2 xAPI badges when initialActivities provided', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ParentActivityStream, {
          studentId: 'student-1',
          studentName: 'أحمد علي',
          initialActivities: [
            {
              id: 'x1',
              user_id: 'student-1',
              verb: 'completed',
              activity_id: 'bio10p1/u1/l1/classrooms',
              activity_type: 'classrooms',
              score: null,
              max_score: null,
              success: true,
              completion: true,
              duration: 'PT180S',
              connectivity_mode: 'offline',
              asset_source: 'courseviewer2_localdb',
              occurred_at: '2026-12-07T02:00:00.000Z',
              created_at: '2026-12-07T02:05:00.000Z',
              metadata: { lesson_title: 'الخلية الحيوانية', subject_name: 'الأحياء' },
            },
          ],
        })
      )
    );

    assert.ok(html.includes('بدون إنترنت'), 'Should render offline badge');
    assert.ok(html.includes('مباشر Live'), 'Should render live badge');
    assert.ok(html.includes('CourseViewer2'), 'Should render CourseViewer2 source badge');
    assert.ok(html.includes('متصل'), 'Should render online filter tab');
    assert.ok(html.includes('أوفلاين'), 'Should render offline filter tab');
    assert.ok(html.includes('الخلية الحيوانية'), 'Should render lesson title');
  });

  it('3. Parent queries omit non-existent parent_student.relationship_label, profiles.student_code, and broken PostgREST parent_student-to-profiles embeds', () => {
    const parentRouter = fs.readFileSync('api/_lib/subscriptions_and_parent_router.ts', 'utf8');
    const parentDash = fs.readFileSync('src/components/ParentDashboard.tsx', 'utf8');
    const apiIndex = fs.readFileSync('api/index.ts', 'utf8');
    const schoolAdminRouter = fs.readFileSync('api/_lib/school_admin_router.ts', 'utf8');
    const chatService = fs.readFileSync('src/features/chat/services/chatService.ts', 'utf8');
    const syncRouter = fs.readFileSync('api/_lib/offline_sync_router.ts', 'utf8');

    assert.equal(parentRouter.includes('relationship_label'), false, 'subscriptions_and_parent_router must not select non-existent relationship_label');
    assert.equal(parentDash.includes('relationship_label'), false, 'ParentDashboard must not select non-existent relationship_label');
    assert.equal(parentRouter.includes('student_code'), false, 'subscriptions_and_parent_router must not query non-existent profiles.student_code');
    assert.equal(parentDash.includes('student_code'), false, 'ParentDashboard must not query non-existent profiles.student_code');
    assert.equal(/\.from\(['"]profiles['"]\)[\s\S]{0,250}student_code/.test(apiIndex), false, 'api/index.ts must not query or upsert non-existent profiles.student_code');
    assert.equal(/!parent_student_student_id_fkey/.test(parentRouter), false, 'subscriptions_and_parent_router must not embed profiles via auth.users FK');
    assert.equal(schoolAdminRouter.includes('profiles:student_id'), false, 'school_admin_router must not embed profiles via parent_student.student_id');
    assert.equal(/!parent_student_student_id_fkey/.test(chatService), false, 'chatService must not embed profiles via auth.users FK');
    assert.equal(syncRouter.includes('decision.allowed'), false, 'offline_sync_router must use FeatureDecision.isHidden/isLocked/isEnabled');
    assert.equal(syncRouter.includes('decision.reasonAr'), false, 'offline_sync_router must use decision.feature.nameAr');
  });

  it('4. Parent linking parity (server.ts + api/index.ts), Feature-gated Realtime sync, API mastery reuse, and SetChildGoalsModal reset', () => {
    const serverSrc = fs.readFileSync('server.ts', 'utf8');
    const apiIndex = fs.readFileSync('api/index.ts', 'utf8');
    const parentDash = fs.readFileSync('src/components/ParentDashboard.tsx', 'utf8');
    const goalsModal = fs.readFileSync('src/components/Parent/SetChildGoalsModal.tsx', 'utf8');

    // server.ts link-student must never query profiles.student_code and must accept optional tenantId + studentIdentifier
    assert.equal(
      /\/api\/link-student[\s\S]{0,2200}\.select\([^)]*student_code/.test(serverSrc),
      false,
      'server.ts /api/link-student must not query non-existent profiles.student_code'
    );
    assert.ok(serverSrc.includes('studentIdentifier'), 'server.ts /api/link-student must accept studentIdentifier');
    assert.ok(serverSrc.includes('normalizeLoginIdentifier'), 'server.ts /api/link-student must normalize Arabic/Persian digits');

    // api/index.ts link-student notification insert must use resolvedTenantId
    assert.ok(
      /\/api\/link-student[\s\S]{0,4500}tenant_id:\s*resolvedTenantId[\s\S]{0,400}notifications/.test(apiIndex) ||
        /notifications'\)\.insert\(\{\s*tenant_id:\s*resolvedTenantId/.test(apiIndex),
      'api/index.ts /api/link-student notification insert must use resolvedTenantId'
    );

    // ParentDashboard gates Realtime channel on student-tracking and reuses apiMatch.subjectMastery
    assert.ok(parentDash.includes("useFeature('student-tracking')"), 'ParentDashboard must gate Realtime tracking behind student-tracking Feature Manager');
    assert.ok(parentDash.includes('Array.isArray(apiMatch.subjectMastery)'), 'ParentDashboard must derive coursesProgress from apiMatch.subjectMastery to avoid N+1 waterfalls');

    // SetChildGoalsModal syncs props cleanly when opened or switching studentId
    assert.ok(goalsModal.includes('useEffect'), 'SetChildGoalsModal must sync form state via useEffect on student switch');
  });
});
