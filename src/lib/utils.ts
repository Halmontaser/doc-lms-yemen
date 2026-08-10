import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

// Generate URL for images
export function generateImageUrl(img: any, baseImageUrl: string, data: any): string {
  if (!img) return '/placeholder-image.jpg';
  
  let url = typeof img === 'string' ? img : img.url;
  if (!url) return '/placeholder-image.jpg';
  
  url = url.replace('{width}', '900');
  
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  // Clean any leading/trailing slashes on base and path
  if (url.startsWith('/')) {
    url = url.substring(1);
  }
  
  // Extract just the filename if it contains a path
  if (url.includes('/') || url.includes('\\')) {
    const parts = url.split(/[/\\]/);
    url = parts[parts.length - 1];
  }

  const baseUrl = baseImageUrl.endsWith('/') ? baseImageUrl.slice(0, -1) : baseImageUrl;
  
  // From 7th worker bucket structure: hierarchical uses id format (subjectCode_unitCode)
  if (data.subject_code) {
    const unitId = data.unit_id || (data.unit_code ? `${data.subject_code}_${data.unit_code}` : '');
    const lessonId = data.lesson_id || (data.lesson_code ? `${data.subject_code}_${data.lesson_code}` : '');

    if (unitId && lessonId) {
      return `${baseUrl}/${data.subject_code}/${unitId}/${lessonId}/${url}`;
    } else if (unitId) {
      return `${baseUrl}/${data.subject_code}/${unitId}/${url}`;
    } else {
      return `${baseUrl}/${data.subject_code}/${url}`;
    }
  }
  
  return `${baseUrl}/${url}`;
}

// Generate URL for raw page images from PDF (from 7th worker)
export function generatePageImageUrl(data: any, pageNum: number, width: number, baseImageUrl: string): string {
  const baseUrl = baseImageUrl.endsWith('/') ? baseImageUrl.slice(0, -1) : baseImageUrl;
  const subjectCode = data.subject_code || 'subject';
  
  const unitId = data.unit_id || (data.unit_code ? `${subjectCode}_${data.unit_code}` : 'u1');
  const lessonId = data.lesson_id || (data.lesson_code ? `${subjectCode}_${data.lesson_code}` : 'l1');
  
  return `${baseUrl}/${subjectCode}/${unitId}/${lessonId}/page-${pageNum}-w${width}.webp`;
}

// Generate URL for HTML (Cloudflare R2 Bucket exclusive)
export function generateHtmlUrl(data: any, _baseHtmlUrl: string): string {
  const r2BaseUrl = (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_R2_PUBLIC_URL : null) || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
  const r2Bucket = r2BaseUrl.endsWith('/') ? r2BaseUrl.slice(0, -1) : r2BaseUrl;

  // 1. Explicit lesson_html path or URL
  if (data.lesson_html) {
    let cleanPath = data.lesson_html.replace(/\\/g, '/').trim();
    // Clean local desktop paths like C:/Users/har/Desktop/dataof/subcourses/
    cleanPath = cleanPath.replace(/^.*?[\\\/]Desktop[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
    cleanPath = cleanPath.replace(/^.*?[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
    cleanPath = cleanPath.replace(/^\/?dataof\/subcourses\//i, '');
    cleanPath = cleanPath.replace(/^\/?subcourses\//i, '');

    if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
      return cleanPath;
    }
    cleanPath = cleanPath.replace(/^\/?(static-courses\/)?/, '');
    return `${r2Bucket}/${cleanPath}`;
  }

  // 2. htmlfolder-based paths
  if (data.htmlfolder && data.lesson_code) {
    return `${r2Bucket}/${data.htmlfolder}/${data.htmlfolder}_${data.lesson_code}.html`;
  }

  // 3. Worker-style: use subject/unit/lesson identifiers
  if (data.subject_code && data.unit_code && data.lesson_code) {
    return `${r2Bucket}/${data.subject_code}/${data.subject_code}-${data.unit_code}-${data.lesson_code}.html`;
  }

  // 4. Universal fallback for any lesson: construct URL from subject_code or course slug + lesson_code
  const subject = data.subject_code || data.course_slug || data.subject || 'course';
  const lesson = data.lesson_code || data.id || 'lesson';
  return `${r2Bucket}/${subject}/${subject}-${lesson}.html`;
}

// Comprehensive URL generator for Virtual Classrooms (Cloudflare R2 Bucket exclusive)
export function generateClassroomUrl(classroomItem: any, data: any, _baseClassroomUrl: string): string {
  const r2BucketBase = (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_R2_CLASSROOM_BUCKET_URL : null) || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
  const cleanBase = r2BucketBase.endsWith('/') ? r2BucketBase.slice(0, -1) : r2BucketBase;

  // Scenario 1: Object contains an explicit `zip_url` field
  if (classroomItem && typeof classroomItem === 'object' && classroomItem.zip_url) {
    return classroomItem.zip_url;
  }

  const rawUrl = typeof classroomItem === 'string' ? classroomItem : classroomItem?.url;

  // Scenario 2: Direct HTTP/HTTPS link
  if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))) {
    if (rawUrl.includes('.zip') || rawUrl.includes('.maic.zip')) {
      return rawUrl;
    }
  }

  // Scenario 3: Explicit classroom_id or ID string
  const classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id);

  if (classId && !classId.startsWith('http')) {
    return `${cleanBase}/${classId}/classroom.zip`;
  }

  // Scenario 4: Construct Cloudflare R2 Bucket URL from lesson coordinates
  if (data?.subject_code && data?.unit_code && data?.lesson_code) {
    return `${cleanBase}/${data.subject_code}/${data.unit_code}/${data.lesson_code}/classroom.zip`;
  }

  return rawUrl || "";
}
