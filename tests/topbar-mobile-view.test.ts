import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Mobile Topbar: Dashboard.tsx hides secondary elements on mobile while keeping notifications', () => {
  const dashboardPath = path.resolve(process.cwd(), 'src/pages/Dashboard.tsx');
  const content = fs.readFileSync(dashboardPath, 'utf8');

  // Verify NotificationSystem is present in header
  assert.ok(content.includes('<NotificationSystem />'), 'NotificationSystem must be present in topbar');

  // Verify school tenant switcher is hidden on mobile screens
  assert.ok(
    content.includes('relative hidden md:block') || content.includes('relative hidden sm:block'),
    'Tenant switcher must be hidden on mobile viewports'
  );

  // Verify Points widget is hidden on mobile
  assert.ok(
    content.includes('<div className="hidden sm:block">\n              <PointsHeaderWidget />') ||
    content.includes('hidden sm:block') && content.includes('<PointsHeaderWidget />'),
    'Points widget must be hidden on mobile viewports'
  );

  // Verify download button is hidden on mobile
  assert.ok(
    content.includes('hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-xl') &&
    content.includes('title="تحميل تطبيق الهاتف (iOS & Android)"'),
    'App download button must be hidden on mobile'
  );

  // Verify theme mode toggle button is hidden on mobile
  assert.ok(
    content.includes('hidden sm:flex w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl') &&
    content.includes('title={themeMode === \'dark\' ? \'التبديل إلى الوضع النهاري\' : \'التبديل إلى الوضع الليلي الفاخر\'}'),
    'Direct theme toggle button must be hidden on mobile'
  );

  // Verify theme toggle is accessible in user dropdown
  assert.ok(
    content.includes('{themeMode === \'dark\' ? \'الوضع النهاري\' : \'الوضع الليلي\'}'),
    'Theme toggle must be available inside user dropdown for mobile accessibility'
  );
});

test('Mobile Topbar: TeacherDashboard.tsx keeps notification bell and avatar on mobile while hiding clutter', () => {
  const teacherDashPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const content = fs.readFileSync(teacherDashPath, 'utf8');

  // Verify mobile header exists
  assert.ok(content.includes('md:hidden sticky top-0 z-40'), 'Mobile header must exist');

  // Verify NotificationSystem is in mobile header
  assert.ok(content.includes('<NotificationSystem />'), 'NotificationSystem must be present');

  // Verify secondary menus are hidden on mobile
  assert.ok(
    content.includes('hidden sm:flex items-center gap-1.5'),
    'Secondary menus in mobile header must be hidden on mobile (< 640px)'
  );

  // Verify responsive title
  assert.ok(
    content.includes('text-xs sm:text-sm text-slate-900 dark:text-white truncate') &&
    content.includes('max-w-[90px] sm:max-w-none'),
    'Mobile header must have responsive typography and truncation'
  );
});
