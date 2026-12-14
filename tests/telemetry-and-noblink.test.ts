import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { validateEnvelopeHeader, registerSentryTunnelRoutes } from '../api/_lib/sentry_tunnel_router';
import { registerTelemetryRoutes } from '../api/_lib/telemetry_router';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Task 1 — Telemetry persistence, Sentry binary tunnel & Teacher zero-blinking architecture', () => {
  it('validates Sentry DSNs with trailing slashes', () => {
    const res = validateEnvelopeHeader(
      JSON.stringify({ dsn: 'https://ee8a3ce310f5398ef1af4ecab1d1d1d8@o4512450208399360.ingest.de.sentry.io/4512450438496336/' })
    );
    assert.equal(res.isValid, true);
    assert.equal(res.projectId, '4512450438496336');
  });

  it('preserves binary bytes in sentry_tunnel_router instead of full UTF-8 conversion', () => {
    const src = readRepoFile('api/_lib/sentry_tunnel_router.ts');
    assert.match(src, /subarray\s*\(\s*0\s*,/, 'Expected binary-safe Buffer.subarray header slicing');
    assert.doesNotMatch(src, /req\.body\.toString\(['"]utf-8['"]\)\s*:/, 'Should not convert full Buffer payload to UTF-8 string');
    assert.match(src, /limit:\s*['"]5mb['"]/, 'Expected 5mb raw body limit for replay envelopes');
  });

  it('tracks persistErrors and registers GET /api/v1/telemetry/events', async () => {
    const app = express();
    app.use(express.json());

    const inserted: any[] = [];
    const mockSupabase = {
      from: (table: string) => ({
        upsert: async (rows: any[]) => {
          assert.equal(table, 'mobile_telemetry_events');
          inserted.push(...rows);
          return { data: rows, error: null };
        },
        select: () => ({
          order: () => ({
            limit: async () => ({
              data: inserted,
              error: null,
            }),
          }),
        }),
      }),
    };

    registerTelemetryRoutes(app, () => mockSupabase);

    // Inspect registered routes on express router
    const routes: string[] = [];
    const stack = (app as any)._router?.stack || (app as any).router?.stack || [];
    for (const layer of stack) {
      if (layer.route?.path) {
        const paths = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
        for (const p of paths) routes.push(p);
      }
    }
    assert.ok(routes.includes('/api/v1/telemetry/events'), 'Expected GET /api/v1/telemetry/events route');

    const src = readRepoFile('api/_lib/telemetry_router.ts');
    assert.match(src, /persistErrors/, 'Expected telemetry_router to track persistErrors');
  });

  it('mounts initServerSentry, registerSentryTunnelRoutes, and registerTelemetryRoutes in server.ts', () => {
    const serverSrc = readRepoFile('server.ts');
    assert.match(serverSrc, /initServerSentry/);
    assert.match(serverSrc, /registerSentryTunnelRoutes\s*\(\s*app\s*\)/);
    assert.match(serverSrc, /registerTelemetryRoutes\s*\(/);
    assert.ok(
      serverSrc.indexOf('registerSentryTunnelRoutes') < serverSrc.indexOf('app.use(express.json())'),
      'Sentry tunnel route must mount before express.json()'
    );
  });

  it('memoizes AuthContext provider value and avoids token-refresh object churn', () => {
    const authSrc = readRepoFile('src/context/AuthContext.tsx');
    assert.match(authSrc, /useMemo(?:<[^>]+>)?\s*\(/, 'AuthContext provider value must be memoized with useMemo');
  });

  it('eliminates TeacherDashboard double load, full-tree unmount on silent refresh, and tab unmount', () => {
    const teacherSrc = readRepoFile('src/components/TeacherDashboard.tsx');
    assert.match(teacherSrc, /loadAllTeacherData\s*=\s*async\s*\(\s*silent\s*=\s*false/, 'loadAllTeacherData must accept silent mode');
    assert.doesNotMatch(
      teacherSrc,
      /loadAllTeacherData\s*\(\s*\)\s*;[\s\S]{0,160}subscribeToBookingOrders[\s\S]{0,250}\[user,\s*teacherProfile\?\.id\]/,
      'loadAllTeacherData must not run in the same useEffect depending on teacherProfile?.id'
    );
    assert.match(teacherSrc, /visitedViews|mountedViews/, 'Visited teacher tabs should remain mounted to prevent unmount blink');
  });

  it('prevents Dashboard sticky layout gap, unifies quiz/lesson/session modes, and stabilizes Tutoring & ClassCourses', () => {
    const dashboardSrc = readRepoFile('src/pages/Dashboard.tsx');
    assert.doesNotMatch(dashboardSrc, /setIsLoadingStats/, 'Dead isLoadingStats state should be removed');
    assert.match(dashboardSrc, /tab=lesson-planner/, 'isStudioOrExamMode should recognize tab=lesson-planner');
    assert.match(dashboardSrc, /tab=sessions/, 'isStudioOrExamMode should recognize tab=sessions');

    const publicProfileSrc = readRepoFile('src/components/TeacherDashboard/PublicTeacherProfile.tsx');
    assert.match(publicProfileSrc, /\[slug,\s*initialProfile\?\.id,\s*user\?\.id\]/, 'Depend on initialProfile?.id rather than object identity');

    const tutoringSrc = readRepoFile('src/components/TeacherDashboard/TeacherTutoringTab.tsx');
    assert.match(tutoringSrc, /loadAllTutoringData\s*=\s*useCallback\(\s*async\s*\(\s*silent\s*=\s*false/, 'Tutoring tab needs silent refresh');

    const classSrc = readRepoFile('src/components/TeacherDashboard/ClassCoursesTab.tsx');
    assert.match(classSrc, /const loadData = async\s*\(\s*silent\s*=\s*false/, 'ClassCoursesTab needs silent loadData');
  });
});
