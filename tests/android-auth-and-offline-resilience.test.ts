import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

describe('Android Auth & Offline Blinking Prevention Tests', () => {
  it('1. Static Audit: Zero rogue window.location.href navigations in AuthPage and Dashboards', () => {
    const authPageSrc = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');
    const dashboardSrc = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');
    const deleteModalSrc = fs.readFileSync('src/components/Privacy/DeleteAccountModal.tsx', 'utf8');
    const bookingModalSrc = fs.readFileSync('src/components/TeachersDirectory/TeacherBookingModal.tsx', 'utf8');
    const acceptInviteSrc = fs.readFileSync('src/pages/AcceptInvite.tsx', 'utf8');

    // Ensure none of these files assign window.location.href
    assert.strictEqual(
      /window\.location\.href\s*=\s*['"`\/]/.test(authPageSrc),
      false,
      'AuthPage.tsx must not use window.location.href assignments'
    );
    assert.strictEqual(
      /window\.location\.href\s*=\s*['"`\/]/.test(dashboardSrc),
      false,
      'Dashboard.tsx must not use window.location.href assignments'
    );
    assert.strictEqual(
      /window\.location\.href\s*=\s*['"`\/]/.test(deleteModalSrc),
      false,
      'DeleteAccountModal.tsx must not use window.location.href assignments'
    );
    assert.strictEqual(
      /window\.location\.href\s*=\s*['"`\/]/.test(bookingModalSrc),
      false,
      'TeacherBookingModal.tsx must not use window.location.href assignments'
    );
    assert.strictEqual(
      /window\.location\.href\s*=\s*['"`\/]/.test(acceptInviteSrc),
      false,
      'AcceptInvite.tsx must not use window.location.href assignments'
    );

    // Ensure navigate is used instead
    assert.ok(authPageSrc.includes('useNavigate'), 'AuthPage must import useNavigate');
    assert.ok(authPageSrc.includes('navigate(target, { replace: true })'), 'AuthPage must use navigate with replace');
  });

  it('2. HashRouter Query Parameter Extraction: Parses query strings from location.hash seamlessly', () => {
    function parseQueryParams(location: { search: string; hash: string }): URLSearchParams {
      let search = location.search;
      if (!search && location.hash.includes('?')) {
        search = '?' + location.hash.split('?')[1];
      }
      return new URLSearchParams(search);
    }

    // Standard BrowserRouter
    const browserLoc = { search: '?mode=signup&redirect=%2Fcourses-v2&ref=TEACH123', hash: '' };
    const browserParams = parseQueryParams(browserLoc);
    assert.strictEqual(browserParams.get('mode'), 'signup');
    assert.strictEqual(browserParams.get('redirect'), '/courses-v2');
    assert.strictEqual(browserParams.get('ref'), 'TEACH123');

    // Android HashRouter (#/auth?mode=signup...)
    const hashLoc = { search: '', hash: '#/auth?mode=signup&redirect=%2Fteacher-dashboard&ref=SUP999' };
    const hashParams = parseQueryParams(hashLoc);
    assert.strictEqual(hashParams.get('mode'), 'signup');
    assert.strictEqual(hashParams.get('redirect'), '/teacher-dashboard');
    assert.strictEqual(hashParams.get('ref'), 'SUP999');

    // Empty parameters
    const emptyLoc = { search: '', hash: '#/auth' };
    const emptyParams = parseQueryParams(emptyLoc);
    assert.strictEqual(emptyParams.get('mode'), null);
    assert.strictEqual(emptyParams.get('redirect'), null);
  });

  it('3. Android Container Guard: Native onShouldStartLoadWithRequest blocks and routes rogue file:/// paths', () => {
    const nativeAppSrc = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');

    // Verify presence of asset whitelist & rogue interception
    assert.ok(
      nativeAppSrc.includes("url.startsWith('file:///android_asset/web/')"),
      'Must allow official Android asset paths'
    );
    assert.ok(
      nativeAppSrc.includes("url.replace(/^file:\\/\\/\\/?/, '/')"),
      'Must extract intended route from rogue file URL'
    );
    assert.ok(
      nativeAppSrc.includes('window.__LMS_NAVIGATE__') && nativeAppSrc.includes('window.location.hash'),
      'Must inject SPA navigation for intercepted routes'
    );
    assert.ok(
      nativeAppSrc.includes('LOCAL_ASSET_URI'),
      'handleRetry must reset to LOCAL_ASSET_URI if corrupted'
    );
  });

  it('4. Offline Auth Resilience: AuthContext exports caching utilities and handles offline state', () => {
    const authContextSrc = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');

    assert.ok(authContextSrc.includes('CACHED_PROFILE_KEY'), 'Must declare CACHED_PROFILE_KEY');
    assert.ok(authContextSrc.includes('CACHED_USER_KEY'), 'Must declare CACHED_USER_KEY');
    assert.ok(authContextSrc.includes('getCachedAuthState'), 'Must define getCachedAuthState');
    assert.ok(authContextSrc.includes('saveCachedAuthState'), 'Must define saveCachedAuthState');
    assert.ok(authContextSrc.includes('clearCachedAuthState'), 'Must define clearCachedAuthState');

    // Verify offline network guard
    assert.ok(authContextSrc.includes('navigator.onLine'), 'Must check navigator.onLine during auth drops');
    assert.ok(authContextSrc.includes('maintaining cached user session'), 'Must log maintenance of cached session');
  });

  it('5. Google Login Origin Guard: Does not pass "null" origin under file:// protocol', () => {
    const authPageSrc = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');

    assert.ok(
      authPageSrc.includes("const isFile = typeof window !== 'undefined' && window.location.protocol === 'file:'"),
      'Must check for file: protocol in Google Login'
    );
    assert.ok(
      authPageSrc.includes("isFile ? 'https://lms-yemen.com' : window.location.origin"),
      'Must default to https://lms-yemen.com under file: protocol'
    );
  });

  it('6. Guest Session Blinking Prevention: Real General UUID and Synchronous Init', () => {
    const authContextSrc = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');
    const authPageSrc = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');

    // General tenant UUID must match real database general tenant
    assert.ok(
      authContextSrc.includes("GENERAL_TENANT_ID = 'bf9c76f6-0d37-41ba-8a55-731270ad1af7'"),
      'GENERAL_TENANT_ID must match the real PostgreSQL General Tenant UUID'
    );
    assert.ok(
      authContextSrc.includes('createSyntheticGuestTenant'),
      'Must export createSyntheticGuestTenant'
    );
    assert.ok(
      authContextSrc.includes('getStoredGuestSession'),
      'Must define getStoredGuestSession for synchronous guest initialization'
    );
    // Ensure no unverified preemptive wiping of guest session
    assert.strictEqual(
      authContextSrc.includes("localStorage.removeItem(GUEST_SESSION_KEY);\n        return false;"),
      false,
      'Must not wipe guest session based on unverified regex on mount'
    );
    // Ensure AuthPage handleGuestEntry does not redirect back to /auth
    assert.ok(
      authPageSrc.includes("!redirectPath.startsWith('/auth')"),
      'AuthPage handleGuestEntry must never redirect back to /auth'
    );
  });
});
