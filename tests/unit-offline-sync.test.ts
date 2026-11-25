import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  isUnitDownloaded,
  verifyUnitOfflineIntegrity,
  extractClassroomMediaUrls,
  isForeignResource,
  OFFLINE_MEDIA_CACHE_NAME,
  COURSEVIEWER_DB_NAME,
  COURSEVIEWER_MEDIA_CACHE_NAME,
  deletePagesOnly,
  checkPagesStatus,
  checkIsClassroomDownloaded,
  getLessonOfflineStatus
} from '../src/services/unitOfflineManager';
import {
  buildCvLessonKey,
  buildCvUnitKey,
  buildCvPageImageKey,
  normalizeCvMediaKey
} from '../src/lib/courseviewerStorage';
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

  it('10. CourseViewer DB and Cache constants match API_GUIDE specification', () => {
    assert.strictEqual(COURSEVIEWER_DB_NAME, 'CourseViewerLocalDB');
    assert.strictEqual(COURSEVIEWER_MEDIA_CACHE_NAME, 'courseviewer-media-v1');
  });

  it('11. buildCvLessonKey and buildCvUnitKey produce canonical CourseViewer LocalDB keys', () => {
    const lessonKey = buildCvLessonKey('adb10p1', 'unit_1', 'lesson_2', '1v_nRmh_wh');
    assert.strictEqual(lessonKey, 'adb10p1/u1/l2/1v_nRmh_wh');

    const unitKey = buildCvUnitKey('adb10p1', 'chapter_3');
    assert.strictEqual(unitKey, 'adb10p1/u3');
  });

  it('12. buildCvPageImageKey produces strictly 900px WebP page key per API_GUIDE', () => {
    const pageKey = buildCvPageImageKey('adb10p1', 'u1', 'l1', 12);
    assert.strictEqual(pageKey, 'pages/adb10p1/u1/l1/page-12-w900.webp');
  });

  it('13. normalizeCvMediaKey strips leading slashes and query parameters', () => {
    const normalized = normalizeCvMediaKey('/api/courses/classrooms/audio.mp3?token=xyz');
    assert.strictEqual(normalized, 'api/courses/classrooms/audio.mp3');
  });

  it('14. checkPagesStatus and checkIsClassroomDownloaded execute safely in Node environment', async () => {
    const status = await checkPagesStatus('bio10p1', 'u1', 'l1', 1, 5);
    assert.strictEqual(status.totalPages, 5);
    assert.strictEqual(typeof status.isFullyCached, 'boolean');

    const isClassroomCached = await checkIsClassroomDownloaded('bio10p1', 'u1', 'l1', 'c1');
    assert.strictEqual(typeof isClassroomCached, 'boolean');
    assert.strictEqual(isClassroomCached, false);
  });

  it('15. getLessonOfflineStatus returns comprehensive status object with boolean flags', () => {
    const offlineStatus = getLessonOfflineStatus('adb10p1', 'u1', 'l1', 1, 10);
    assert.strictEqual(typeof offlineStatus.isDownloaded, 'boolean');
    assert.strictEqual(typeof offlineStatus.hasClassroom, 'boolean');
    assert.strictEqual(typeof offlineStatus.hasPages, 'boolean');
    assert.strictEqual(typeof offlineStatus.isUnitDownloaded, 'boolean');
  });

  it('16. generateCloudflareClassroomUrl preserves clean routing and offline compatibility', () => {
    const url = generateCloudflareClassroomUrl('scene_abc', {
      subject_code: 'adb10p1',
      unit_code: 'u1',
      lesson_code: 'l1'
    });
    assert.ok(url.includes('subject=adb10p1'));
    assert.ok(url.includes('unit=u1'));
    assert.ok(url.includes('lesson=l1'));
    assert.ok(url.includes('id=scene_abc'));
  });
});
