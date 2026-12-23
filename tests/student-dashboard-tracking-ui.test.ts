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
  __LMS_IS_CONNECTED__: true,
};

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { setFeatureEnabled } from '../src/features/core/featureManager';
import { StudentTrackingSummaryCard } from '../src/features/student-tracking/components/StudentTrackingSummaryCard';
import { ProgressTracker } from '../src/components/ProgressTracker';

describe('Student Dashboard & ProgressTracker Tracking UI', () => {
  beforeEach(() => {
    (globalThis as any).window.localStorage.clear();
    setFeatureEnabled('student-tracking', true);
  });

  it('1. StudentTrackingSummaryCard renders online/offline sessions, minutes, CourseViewer2 assets, and sync button', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(StudentTrackingSummaryCard, {
          variant: 'detailed',
          summaryOverride: {
            todayMinutes: 35,
            weeklyMinutes: 190,
            onlineSessionsCount: 5,
            offlineSessionsCount: 2,
            onlineMinutes: 140,
            offlineMinutes: 50,
            courseviewerAssetsCount: 6,
            lastActiveAt: '2026-12-07T02:00:00.000Z',
            lastConnectivityMode: 'online',
          },
          pendingSyncCountOverride: 2,
        })
      )
    );

    assert.ok(html.includes('35'), 'Should display todayMinutes');
    assert.ok(html.includes('متصل بالإنترنت'), 'Should display online breakdown');
    assert.ok(html.includes('بدون إنترنت'), 'Should display offline breakdown');
    assert.ok(html.includes('CourseViewer2'), 'Should display CourseViewer2 asset count');
    assert.ok(html.includes('مزامنة'), 'Should display pending sync button');
  });

  it('2. StudentTrackingSummaryCard respects Feature Manager when student-tracking is disabled', () => {
    setFeatureEnabled('student-tracking', false);

    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(StudentTrackingSummaryCard, {
          variant: 'compact',
        })
      )
    );

    assert.strictEqual(html.includes('وقت المذاكرة اليوم'), false);
  });

  it('3. StudentTrackingSummaryCard renders courseProgress course and unit percentages when present', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(StudentTrackingSummaryCard, {
          variant: 'detailed',
          summaryOverride: {
            todayMinutes: 25,
            weeklyMinutes: 80,
            onlineSessionsCount: 3,
            offlineSessionsCount: 1,
            onlineMinutes: 60,
            offlineMinutes: 20,
            courseviewerAssetsCount: 4,
            lastActiveAt: '2026-12-22T08:00:00.000Z',
            courseProgress: [
              {
                courseSlug: 'bio10p1',
                courseTitle: 'الأحياء - الأول الثانوي',
                totalUnits: 2,
                completedUnits: 1,
                totalLessons: 6,
                completedLessons: 3,
                verifiedCompletedLessons: 2,
                inProgressLessons: 1,
                progressPercent: 50,
                studyMinutes: 80,
                onlineMinutes: 60,
                offlineMinutes: 20,
                sessionsCount: 4,
                averageScore: 88,
                offlineAssetsCount: 2,
                lastActiveAt: '2026-12-22T08:00:00.000Z',
                units: [
                  {
                    unitCode: 'u1',
                    unitTitle: 'تركيب الخلية',
                    orderIndex: 1,
                    totalLessons: 3,
                    completedLessons: 3,
                    verifiedCompletedLessons: 2,
                    inProgressLessons: 0,
                    progressPercent: 100,
                    studyMinutes: 50,
                    onlineMinutes: 40,
                    offlineMinutes: 10,
                    sessionsCount: 3,
                    averageScore: 92,
                    offlineAssetsCount: 1,
                    lastActiveAt: '2026-12-22T08:00:00.000Z',
                  },
                ],
              },
            ],
          },
        })
      )
    );

    assert.ok(html.includes('التقدم حسب المادة والوحدة'));
    assert.ok(html.includes('الأحياء - الأول الثانوي'));
    assert.ok(html.includes('تركيب الخلية'));
    assert.ok(html.includes('100%'));
  });

  it('4. ProgressTracker renders grouped Course -> Unit -> Percentage cards', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ProgressTracker, {
          initialCourses: [
            {
              courseId: 'c-bio-10',
              courseSlug: 'bio10p1',
              courseTitle: 'الأحياء - الأول الثانوي',
              totalUnits: 2,
              completedUnits: 1,
              totalLessons: 4,
              completedLessons: 3,
              verifiedCompletedLessons: 3,
              inProgressLessons: 0,
              progressPercent: 75,
              studyMinutes: 45,
              onlineMinutes: 30,
              offlineMinutes: 15,
              sessionsCount: 4,
              averageScore: 90,
              offlineAssetsCount: 2,
              lastActiveAt: '2026-12-22T08:00:00.000Z',
              units: [
                {
                  unitId: 'u-1',
                  unitCode: 'u1',
                  unitTitle: 'الوحدة الأولى: الخلية',
                  orderIndex: 1,
                  totalLessons: 2,
                  completedLessons: 2,
                  verifiedCompletedLessons: 2,
                  inProgressLessons: 0,
                  progressPercent: 100,
                  studyMinutes: 30,
                  onlineMinutes: 20,
                  offlineMinutes: 10,
                  sessionsCount: 3,
                  averageScore: 95,
                  offlineAssetsCount: 1,
                  lastActiveAt: '2026-12-22T08:00:00.000Z',
                },
                {
                  unitId: 'u-2',
                  unitCode: 'u2',
                  unitTitle: 'الوحدة الثانية: الأنسجة',
                  orderIndex: 2,
                  totalLessons: 2,
                  completedLessons: 1,
                  verifiedCompletedLessons: 1,
                  inProgressLessons: 0,
                  progressPercent: 50,
                  studyMinutes: 15,
                  onlineMinutes: 10,
                  offlineMinutes: 5,
                  sessionsCount: 1,
                  averageScore: 85,
                  offlineAssetsCount: 1,
                  lastActiveAt: '2026-12-22T07:00:00.000Z',
                },
              ],
            },
          ],
        })
      )
    );

    assert.ok(html.includes('الأحياء - الأول الثانوي'));
    assert.ok(html.includes('75%'));
    assert.ok(html.includes('الوحدة الأولى: الخلية'));
    assert.ok(html.includes('100%'));
    assert.ok(html.includes('الوحدة الثانية: الأنسجة'));
    assert.ok(html.includes('50%'));
  });
});
