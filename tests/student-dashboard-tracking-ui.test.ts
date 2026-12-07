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
});
