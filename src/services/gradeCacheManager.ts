import type { CourseData } from '../components/CourseCard';
import { generateImageUrl } from '../lib/utils';
import { isCourseInTerm } from '../pages/CourseListV2';

const CACHE_NAME = 'lms-active-grade-cache-v1';
const BASE_IMAGE_URL = import.meta.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';

/**
 * Dynamically cache images and assets strictly related to the active grade and term.
 * Runs during browser idle time (requestIdleCallback) to prevent any UI blocking.
 */
export async function cacheRelatedGradeAssets(
  courses: CourseData[],
  selectedGrade: string,
  selectedTerm: string
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  if (!courses || courses.length === 0) return;

  const schedule = (window.requestIdleCallback as any) || ((cb: () => void) => setTimeout(cb, 1500));

  schedule(async () => {
    try {
      const cache = await caches.open(CACHE_NAME);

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
          imageUrlsToCache.push(`/thumbnails/${c.subject_code}.webp`);
        }
      }

      // Cache unique images gracefully
      const uniqueUrls = [...new Set(imageUrlsToCache)];
      for (const url of uniqueUrls) {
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
      }
    } catch (err) {
      console.warn('Grade asset cache notification:', err);
    }
  });
}
