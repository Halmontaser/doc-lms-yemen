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

// Generate URL for HTML (Worker-compatible)
export function generateHtmlUrl(data: any, _baseHtmlUrl: string): string {
  // 1. Explicit lesson_html path (local file)
  if (data.lesson_html) {
    if (data.lesson_html.startsWith('http://') || data.lesson_html.startsWith('https://')) {
      return data.lesson_html;
    }
    // Local path like C:\Users\har\Desktop\dataof\subcourses\adab10\adab10_u1l1.html
    const segments = data.lesson_html.split(/[/\\]/).filter(Boolean);
    const subIdx = segments.indexOf('subcourses');
    if (subIdx !== -1 && subIdx + 1 < segments.length) {
      return `/api/html/${segments.slice(subIdx + 1).join('/')}`;
    }
    if (segments.length >= 2) {
      return `/api/html/${segments.slice(-2).join('/')}`;
    }
    return `/api/html/${data.lesson_html}`;
  }

  // 2. htmlfolder-based paths — try lesson-level, fallback to unit-level on server
  if (data.htmlfolder && data.lesson_code) {
    return `/api/html/${data.htmlfolder}/${data.htmlfolder}_${data.lesson_code}.html`;
  }

  // 3. Worker-style: use subject/unit/lesson identifiers
  if (data.subject_code && data.unit_code && data.lesson_code) {
    return `/api/html-by-id?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(data.unit_code)}&lesson=${encodeURIComponent(data.lesson_code)}`;
  }

  return "";
}

// Comprehensive multi-scenario URL generator for Virtual Classrooms
export function generateClassroomUrl(classroomItem: any, data: any, _baseClassroomUrl: string): string {
  // Scenario 1: Object contains an explicit `zip_url` field (e.g., https://pub-cbd581fe2d9b4424a5d3855a7a5d13a2.r2.dev/classrooms/bio/grade12/u1l1.maic.zip)
  if (classroomItem && typeof classroomItem === 'object' && classroomItem.zip_url) {
    return classroomItem.zip_url;
  }

  const rawUrl = typeof classroomItem === 'string' ? classroomItem : classroomItem?.url;

  // Scenario 2: Direct HTTP/HTTPS link (ending with .zip, .maic.zip or containing query parameters)
  if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))) {
    if (rawUrl.includes('.zip') || rawUrl.includes('.maic.zip')) {
      return rawUrl;
    }
  }

  // Scenario 3: `open.maic.chat/classroom/{id}` format → convert to classroom ID endpoint
  if (rawUrl && (rawUrl.includes('open.maic.chat/classroom/') || rawUrl.includes('/classroom/'))) {
    const classIdFromUrl = rawUrl.split('/classroom/').pop()?.split('?')[0]?.split('#')[0];
    if (classIdFromUrl) {
      return `/api/classrooms/${classIdFromUrl}/classroom.zip`;
    }
  }

  // Scenario 4: Explicit `classroom_id` string or ID inside classroomItem object
  const classId = typeof classroomItem === 'string'
    ? classroomItem
    : (classroomItem?.classroom_id || classroomItem?.id);

  if (classId && !classId.startsWith('http')) {
    return `/api/classrooms/${classId}/classroom.zip`;
  }

  // Scenario 5: Construct default Cloudflare R2 Bucket URL from lesson coordinates
  const r2BucketBase = import.meta.env.VITE_R2_CLASSROOM_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
  if (data?.subject_code && data?.unit_code && data?.lesson_code) {
    return `${r2BucketBase}/${data.subject_code}/${data.unit_code}/${data.lesson_code}/classroom.zip`;
  }

  return rawUrl || "";
}
