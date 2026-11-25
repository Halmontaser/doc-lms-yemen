import type { CourseData } from '../components/CourseCard';
import { generateImageUrl, R2_IMAGES_BASE } from '../lib/utils';
import { isCourseInTerm } from '../pages/CourseListV2';
import { fetchCourseStructure } from './courseApi';
import { isMobileApp, syncGradeCoursesToNative } from '../lib/mobileBridge';
import { toSafeAssetUrl } from '../lib/apiConfig';
import { isForeignResource } from './unitOfflineManager';

const CACHE_NAME = 'lms-active-grade-cache-v1';
const BASE_IMAGE_URL = R2_IMAGES_BASE;

/**
 * Dynamically cache images, structures, and assets strictly related to the active grade and term.
 * Runs during browser idle time (requestIdleCallback) to prevent any UI blocking.
 * Aligns caching directly with Cloudflare R2 structure for 0ms offline availability.
 */
export async function cacheRelatedGradeAssets(
  courses: CourseData[],
  selectedGrade: string,
  selectedTerm: string,
  academicYear?: number | null
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  if (!courses || courses.length === 0) return;

  const schedule = (window.requestIdleCallback as any) || ((cb: () => void) => setTimeout(cb, 1500));

  schedule(async () => {
    try {
      const cache = await caches.open(CACHE_NAME);

      // Pre-cache courses_data.csv in courses-csv-cache if available
      try {
        const csvCache = await caches.open('courses-csv-cache');
        const csvPath = toSafeAssetUrl('/courses_data.csv');
        const csvMatch = await csvCache.match(csvPath);
        if (!csvMatch) {
          const csvRes = await fetch(csvPath).catch(() => null);
          if (csvRes && csvRes.ok) {
            await csvCache.put(csvPath, csvRes);
          }
        }
      } catch (_csvErr) {}

      // Filter only courses belonging to the user's active grade and term (including term 0 and 3)
      const relatedCourses = courses.filter(course => {
        if (selectedGrade !== 'all' && course.grade && course.grade !== parseInt(selectedGrade, 10)) {
          return false;
        }
        return isCourseInTerm(course, selectedTerm);
      });

      const imageUrlsToCache: string[] = [];

      for (const c of relatedCourses) {
        if (c.cover_image_url) {
          const imgUrl = generateImageUrl(c.cover_image_url, BASE_IMAGE_URL, { ...c, ...(c.cover_image_context || {}) });
          if (imgUrl && !imgUrl.startsWith('/placeholder')) {
            imageUrlsToCache.push(imgUrl);
          }
        }
        if (c.subject_code) {
          imageUrlsToCache.push(toSafeAssetUrl(`/thumbnails/${c.subject_code}.webp`));
        }
      }

      // Download and cache CourseStructureData for each course in the grade and collect unit/lesson icons
      for (const c of relatedCourses) {
        try {
          const slug = c.slug || c.id || c.subject_code || c.filename?.replace(/\.json$/i, '');
          if (slug) {
            const structure = await fetchCourseStructure(slug, academicYear ?? undefined);
            if (structure?.units) {
              for (const u of structure.units) {
                if (u.icon && typeof u.icon === 'string' && !isForeignResource(u.icon)) {
                  imageUrlsToCache.push(toSafeAssetUrl(u.icon));
                }
                if (Array.isArray(u.lessons)) {
                  for (const l of u.lessons) {
                    if (l.icon && typeof l.icon === 'string' && !isForeignResource(l.icon)) {
                      imageUrlsToCache.push(toSafeAssetUrl(l.icon));
                    }
                  }
                }
              }
            }
          }
        } catch (_structErr) {
          // Non-blocking background caching
        }
      }

      // Cache all unique cover, thumbnail, unit, and lesson images gracefully with controlled concurrency (4)
      const uniqueUrls = [...new Set(imageUrlsToCache)];
      const CONCURRENCY = 4;
      for (let i = 0; i < uniqueUrls.length; i += CONCURRENCY) {
        const batch = uniqueUrls.slice(i, i + CONCURRENCY);
        await Promise.allSettled(
          batch.map(async url => {
            try {
              const existing = await cache.match(url);
              if (!existing) {
                const res = await fetch(url, { mode: 'no-cors' });
                if (res.ok || res.type === 'opaque') {
                  await cache.put(url, res);
                }
              }
            } catch {
              // Gracefully continue
            }
          })
        );
      }

      // Sync with native mobile container if running in Android Expo WebView
      if (isMobileApp()) {
        const coursesSummary = relatedCourses.map(c => ({
          slug: c.slug || c.id || c.subject_code || c.filename?.replace(/\.json$/i, ''),
          title: c.title || c.subject || '',
          subject: c.subject || c.title || '',
          subjectCode: c.subject_code || '',
          grade: c.grade || 0,
          term: c.part || 0,
          icon: c.subject_code ? `/thumbnails/${c.subject_code}.webp` : c.cover_image_url,
        }));

        syncGradeCoursesToNative(selectedGrade, coursesSummary);
      }
    } catch (err) {
      console.warn('Grade curriculum & asset cache notification:', err);
    }
  });
}
