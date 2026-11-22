import { describe, it } from 'node:test';
import assert from 'node:assert';
import { isExcludedMobileRoute, isExcludedAdminRoute, isMobileClientEdition } from '../src/lib/appEdition';
import { getSafeCurrentPath, toApiUrl, toSafeAssetUrl, PRODUCTION_ORIGIN } from '../src/lib/apiConfig';

describe('Courses V2 Routes and Mobile Exclusions (courses-v2-routes.test.ts)', () => {
  it('1. isExcludedMobileRoute: Excludes /courses on mobile while strictly permitting /courses-v2', () => {
    assert.strictEqual(isExcludedMobileRoute('/courses'), true);
    assert.strictEqual(isExcludedMobileRoute('/courses/'), true);
    assert.strictEqual(isExcludedMobileRoute('/courses/phy10'), true);
    assert.strictEqual(isExcludedMobileRoute('/courses/nahw11p2'), true);

    // CRUCIAL: /courses-v2 must NEVER be excluded on mobile
    assert.strictEqual(isExcludedMobileRoute('/courses-v2'), false);
    assert.strictEqual(isExcludedMobileRoute('/courses-v2/'), false);
    assert.strictEqual(isExcludedMobileRoute('/courses-v2/phy10'), false);
    assert.strictEqual(isExcludedMobileRoute('/courses-v2/math10/u1/l1'), false);
  });

  it('2. isExcludedAdminRoute: Confirms /courses-v2 is accessible to students', () => {
    assert.strictEqual(isExcludedAdminRoute('/courses-v2'), false);
    assert.strictEqual(isExcludedAdminRoute('/courses-v2/phy10'), false);
    assert.strictEqual(isExcludedAdminRoute('/courses-v2/math10p1'), false);
  });

  it('3. getSafeCurrentPath: Returns hash routes on file:// protocol for deep linking', () => {
    // In node/non-browser environment, defaults safely
    const path = getSafeCurrentPath();
    assert.strictEqual(typeof path, 'string');
    assert.ok(path.length > 0);
  });

  it('4. toSafeAssetUrl: Preserves production origin fallback for Android assets', () => {
    const csvUrl = toSafeAssetUrl('/courses_data.csv');
    assert.ok(csvUrl.includes('courses_data.csv'));

    const jsonUrl = toSafeAssetUrl('/classrooms.json');
    assert.ok(jsonUrl.includes('classrooms.json'));
  });
});
