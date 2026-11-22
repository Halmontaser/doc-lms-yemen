import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  isUnitDownloaded,
  verifyUnitOfflineIntegrity,
  OFFLINE_MEDIA_CACHE_NAME
} from '../src/services/unitOfflineManager';

describe('Yemen Low-Bandwidth Unit Offline Sync Suite', () => {
  it('1. Offline Cache Name constant is verified', () => {
    assert.strictEqual(OFFLINE_MEDIA_CACHE_NAME, 'lms-unit-media-cache-v1');
  });

  it('2. isUnitDownloaded returns boolean without throwing in non-browser environment', () => {
    const downloaded = isUnitDownloaded('biology-10', 'unit-1');
    assert.strictEqual(typeof downloaded, 'boolean');
    assert.strictEqual(downloaded, false);
  });

  it('3. verifyUnitOfflineIntegrity executes cleanly and checks cached state', async () => {
    const integrity = await verifyUnitOfflineIntegrity('physics-11', 'unit-mechanics');

    assert.strictEqual(typeof integrity.isCached, 'boolean');
    assert.strictEqual(typeof integrity.hasKey, 'boolean');
    assert.strictEqual(typeof integrity.hasLicense, 'boolean');
    assert.strictEqual(typeof integrity.cachedAssetsCount, 'number');
    assert.strictEqual(typeof integrity.healthy, 'boolean');
  });
});
