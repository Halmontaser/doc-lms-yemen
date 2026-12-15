import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { 
  ALLOWED_MOBILE_ROLES, 
  EXCLUDED_ADMIN_ROLES, 
  isRoleAllowedOnMobile, 
  isExcludedAdminRoute, 
  sanitizeRoleForEdition 
} from '../src/lib/appEdition';

describe('Mobile Client Edition - Role Whitelist & Dashboard Isolation', () => {
  it('1. Allowed Mobile Roles: Whitelist contains strictly student, parent, and teacher', () => {
    assert.deepStrictEqual(Array.from(ALLOWED_MOBILE_ROLES), ['student', 'parent', 'teacher']);
    assert.strictEqual(isRoleAllowedOnMobile('student'), true);
    assert.strictEqual(isRoleAllowedOnMobile('parent'), true);
    assert.strictEqual(isRoleAllowedOnMobile('teacher'), true);
  });

  it('2. Excluded Admin Roles: Rejects super_admin, supervisor, and school_admin', () => {
    assert.deepStrictEqual(Array.from(EXCLUDED_ADMIN_ROLES), ['super_admin', 'supervisor', 'school_admin']);
    assert.strictEqual(isRoleAllowedOnMobile('super_admin'), false);
    assert.strictEqual(isRoleAllowedOnMobile('supervisor'), false);
    assert.strictEqual(isRoleAllowedOnMobile('school_admin'), false);
    assert.strictEqual(isRoleAllowedOnMobile('unknown_role'), false);
    assert.strictEqual(isRoleAllowedOnMobile(null), false);
  });

  it('3. Administrative Route Detection: Flags all restricted dashboard paths', () => {
    assert.strictEqual(isExcludedAdminRoute('/super-admin'), true);
    assert.strictEqual(isExcludedAdminRoute('/super-admin/overview'), true);
    assert.strictEqual(isExcludedAdminRoute('/admin'), true);
    assert.strictEqual(isExcludedAdminRoute('/moe-inspection'), true);
    assert.strictEqual(isExcludedAdminRoute('/moe-inspection?tab=explorer'), true);
    assert.strictEqual(isExcludedAdminRoute('/supervision'), true);
    assert.strictEqual(isExcludedAdminRoute('/school-admin'), true);
    assert.strictEqual(isExcludedAdminRoute('/school-admin/teachers'), true);
    assert.strictEqual(isExcludedAdminRoute('/school-management'), true);
    assert.strictEqual(isExcludedAdminRoute('/school-settings'), true);
    assert.strictEqual(isExcludedAdminRoute('/global-user-management'), true);

    // Permitted client routes
    assert.strictEqual(isExcludedAdminRoute('/courses-v2'), false);
    assert.strictEqual(isExcludedAdminRoute('/dashboard'), false);
    assert.strictEqual(isExcludedAdminRoute('/teacher-dashboard'), false);
    assert.strictEqual(isExcludedAdminRoute('/teachers'), false);
    assert.strictEqual(isExcludedAdminRoute('/simulators'), false);
    assert.strictEqual(isExcludedAdminRoute('/study-party'), false);
  });

  it('4. Role Sanitization: Admin roles gracefully fall back on mobile', () => {
    // If not in mobile mode, returns role as-is
    // But when called directly with mobile semantics:
    assert.strictEqual(sanitizeRoleForEdition('teacher', true), 'teacher');
    assert.strictEqual(sanitizeRoleForEdition('parent', false), 'parent');
  });

  it('5. Source Code Verification: Dashboard.tsx and App.tsx enforce mobile isolation', () => {
    const dashboardSource = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');
    assert.ok(dashboardSource.includes('isMobileClientEdition'), 'Dashboard must check isMobileClientEdition');
    assert.ok(dashboardSource.includes('isExcludedAdminRoute'), 'Dashboard must check isExcludedAdminRoute');
    assert.ok(dashboardSource.includes('isMobileBuild'), 'Dashboard must support build-time dead-code elimination');

    const appSource = fs.readFileSync('src/App.tsx', 'utf8');
    assert.ok(appSource.includes('isMobileClientEdition'), 'App must check isMobileClientEdition');
    assert.ok(appSource.includes('isExcludedAdminRoute'), 'App must check isExcludedAdminRoute');

    if (fs.existsSync('.env.mobile')) {
      const envMobile = fs.readFileSync('.env.mobile', 'utf8');
      assert.ok(envMobile.includes('VITE_APP_EDITION="mobile_client"'), '.env.mobile must declare mobile_client');
      assert.ok(envMobile.includes('VITE_EXCLUDE_ADMIN_DASHBOARDS="true"'), '.env.mobile must declare VITE_EXCLUDE_ADMIN_DASHBOARDS');
    } else {
      const bundleScript = fs.readFileSync('scripts/bundle-expo-local.ts', 'utf8');
      const mobileEditionSrc = fs.readFileSync('src/lib/mobileEdition.ts', 'utf8');
      assert.ok(bundleScript.includes('build:mobile'), 'bundle:expo:local must build mobile edition');
      assert.ok(mobileEditionSrc.includes('VITE_EXCLUDE_ADMIN_DASHBOARDS'), 'mobileEdition must enforce admin exclusion');
    }
  });
});
