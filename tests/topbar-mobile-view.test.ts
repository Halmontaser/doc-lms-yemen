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

test('Unified Architecture: TeacherDashboard.tsx removes redundant tab header and embeds PublicTeacherProfile', () => {
  const teacherDashPath = path.resolve(process.cwd(), 'src/components/TeacherDashboard.tsx');
  const content = fs.readFileSync(teacherDashPath, 'utf8');

  // Verify internal navTabs / role="tablist" header is removed to keep navigation in the sidebar
  assert.ok(!content.includes('<nav \n        role="tablist"'), 'Internal top tabs header must be removed from TeacherDashboard');
  assert.ok(!content.includes('const navTabs = ['), 'navTabs array must be removed to avoid redundant header tabs');

  // Verify PublicTeacherProfile is embedded for profile tab
  assert.ok(content.includes('<PublicTeacherProfile'), 'PublicTeacherProfile must be embedded in TeacherDashboard');
  assert.ok(content.includes('initialProfile={teacherProfile}'), 'PublicTeacherProfile must receive teacherProfile');
});

test('Click-Outside Dismissal: PointsHeaderWidget and NotificationSystem include pointerdown and Escape listeners', () => {
  const pointsPath = path.resolve(process.cwd(), 'src/components/Points/PointsHeaderWidget.tsx');
  const pointsContent = fs.readFileSync(pointsPath, 'utf8');

  assert.ok(pointsContent.includes('popoverRef.current') && pointsContent.includes('triggerRef.current'), 'PointsHeaderWidget must use popoverRef and triggerRef');
  assert.ok(pointsContent.includes('document.addEventListener(\'mousedown\', handlePointerDown)'), 'PointsHeaderWidget must listen to mousedown');
  assert.ok(pointsContent.includes('e.key === \'Escape\''), 'PointsHeaderWidget must handle Escape key');

  const notifPath = path.resolve(process.cwd(), 'src/components/NotificationSystem.tsx');
  const notifContent = fs.readFileSync(notifPath, 'utf8');

  assert.ok(notifContent.includes('popoverRef.current') && notifContent.includes('triggerRef.current'), 'NotificationSystem must use popoverRef and triggerRef');
  assert.ok(notifContent.includes('document.addEventListener(\'mousedown\', handlePointerDown)'), 'NotificationSystem must listen to mousedown');
  assert.ok(notifContent.includes('e.key === \'Escape\''), 'NotificationSystem must handle Escape key');
});

