import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  isUnitDownloaded,
  verifyUnitOfflineIntegrity,
  extractClassroomMediaUrls,
  isForeignResource,
  OFFLINE_MEDIA_CACHE_NAME
} from '../src/services/unitOfflineManager';
import {
  generatePageImageUrl,
  generateImageUrl,
  generateCloudflareClassroomUrl,
  cleanUnitCode,
  cleanLessonCode
} from '../src/lib/utils';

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

  it('4. extractClassroomMediaUrls extracts audio voiceovers, dialogue narration, and slide diagrams', () => {
    const mockClassdata = {
      audio_url: 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/intro.mp3',
      voiceover: 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/voice1.m4a',
      steps: [
        { voiceover_url: 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/step1.mp3', diagram_url: 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/diagrams/cell.webp' }
      ],
      dialogue: [
        { narration: 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/narrate1.mp3', image_url: 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/slides/slide1.webp' }
      ]
    };

    const mediaUrls = extractClassroomMediaUrls(mockClassdata);
    assert.ok(Array.isArray(mediaUrls));
    assert.strictEqual(mediaUrls.length, 6);
    assert.ok(mediaUrls.includes('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/intro.mp3'));
    assert.ok(mediaUrls.includes('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/voice1.m4a'));
    assert.ok(mediaUrls.includes('https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/audio/step1.mp3'));
    assert.ok(mediaUrls.includes('https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/diagrams/cell.webp'));
    assert.ok(mediaUrls.includes('https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/slides/slide1.webp'));
  });

  it('5. isForeignResource excludes foreign streaming simulators and allows Cloudflare R2', () => {
    assert.strictEqual(isForeignResource('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
    assert.strictEqual(isForeignResource('https://phet.colorado.edu/sims/html/my-sim/latest/my-sim_ar.html'), true);
    assert.strictEqual(isForeignResource('https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/bio10/u1/l1/page-1-w900.webp'), false);
    assert.strictEqual(isForeignResource('https://courseviewer.lms-yemen.com/classroom?subject=bio10'), false);
  });

  it('6. generatePageImageUrl strictly defaults to single medium candidate w900 for mobile', () => {
    const pageUrl = generatePageImageUrl('bio10', 'u1', 'l1', 5);
    assert.ok(pageUrl.includes('page-5-w900.webp'), 'Default width must be medium w900');
    assert.ok(pageUrl.startsWith('https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/bio10/u1/l1/'));
  });

  it('7. cleanUnitCode and cleanLessonCode normalize variations to canonical u{N} and l{M}', () => {
    assert.strictEqual(cleanUnitCode('unit_2'), 'u2');
    assert.strictEqual(cleanUnitCode('ch3'), 'u3');
    assert.strictEqual(cleanUnitCode('chapter_1'), 'u1');
    assert.strictEqual(cleanLessonCode('lesson_4'), 'l4');
    assert.strictEqual(cleanLessonCode('l5'), 'l5');
  });

  it('8. generateImageUrl strips legacy open.maic.chat and routes directly to Cloudflare R2', () => {
    const legacyUrl = 'http://open.maic.chat/assets/images/diagram1.png';
    const cfUrl = generateImageUrl(legacyUrl, 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev', {
      subject_code: 'bio10',
      unit_code: 'u1',
      lesson_code: 'l1'
    });

    assert.ok(!cfUrl.includes('open.maic.chat'), 'Must not reference open.maic.chat');
    assert.strictEqual(
      cfUrl,
      'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/bio10/u1/l1/diagram1.png'
    );
  });

  it('9. generateCloudflareClassroomUrl extracts classroom ID from open.maic.chat links without external check', () => {
    const classroomItem = {
      url: 'http://open.maic.chat/classroom/ibxjmB1p3D',
      title: 'حصة افتراضية'
    };
    const cfUrl = generateCloudflareClassroomUrl(classroomItem, {
      subject_code: 'chem10',
      unit_code: 'u2',
      lesson_code: 'l3'
    });

    assert.ok(cfUrl.startsWith('https://courseviewer.lms-yemen.com/classroom?'));
    assert.ok(cfUrl.includes('id=ibxjmB1p3D'));
    assert.ok(!cfUrl.includes('open.maic.chat'));
  });
});
