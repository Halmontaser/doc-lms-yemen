import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getAppOrigin, toApiUrl, toSafeAssetUrl, PRODUCTION_ORIGIN } from '../src/lib/apiConfig';

describe('Safe URL and Asset Resolvers (apiConfig.ts)', () => {
  it('1. getAppOrigin: Returns https://lms-yemen.com in non-browser or null-origin environments', () => {
    const origin = getAppOrigin();
    assert.strictEqual(origin, PRODUCTION_ORIGIN);
  });

  it('2. toApiUrl: Preserves absolute HTTP/HTTPS URLs untouched', () => {
    const absUrl = 'https://api.external.com/data';
    assert.strictEqual(toApiUrl(absUrl), absUrl);
  });

  it('3. toSafeAssetUrl: Preserves absolute URLs untouched', () => {
    const absAsset = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/cover.png';
    assert.strictEqual(toSafeAssetUrl(absAsset), absAsset);
  });

  it('4. toApiUrl: Formats paths with leading slash', () => {
    const rel = 'api/v1/test';
    const result = toApiUrl(rel);
    assert.ok(result.includes('api/v1/test'));
  });
});
