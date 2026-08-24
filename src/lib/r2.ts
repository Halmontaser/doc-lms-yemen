import { supabase } from '../lib/supabase';

export interface R2UploadResult {
  success: boolean;
  key?: string;
  publicUrl?: string;
  error?: string;
}

export const R2Client = {
  /**
   * Uploads a file directly to Cloudflare R2
   */
  async uploadFile(file: File): Promise<R2UploadResult> {
    try {
      // 1. Get pre-signed URL from our backend
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const res = await fetch('/api/r2/upload-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type
        })
      });

      const urlData = await res.json();
      
      if (!urlData.success) {
        throw new Error(urlData.error || "Failed to get upload URL");
      }

      // 2. Upload file directly to R2 using the pre-signed URL
      const uploadRes = await fetch(urlData.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type,
        },
        body: file
      });

      if (!uploadRes.ok) {
        throw new Error(`Upload failed: ${uploadRes.statusText}`);
      }

      return {
        success: true,
        key: urlData.key,
        publicUrl: urlData.publicUrl
      };
    } catch (err: any) {
      console.error('R2 Upload Error:', err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Gets a pre-signed download URL for a private R2 object, 
   * or public URL if domain is configured.
   */
  async getDownloadUrl(key: string): Promise<string | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const res = await fetch(`/api/r2/download-url?key=${encodeURIComponent(key)}`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      const urlData = await res.json();
      if (!urlData.success) {
        console.error("Failed to get download URL:", urlData.error);
        return null;
      }
      
      return urlData.url;
    } catch (err) {
      console.error('R2 getDownloadUrl error:', err);
      return null;
    }
  }
};

export const getStaticBaseUrl = () => {
  const r2Url = (
    (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_R2_PUBLIC_URL : null) || 
    (typeof process !== 'undefined' ? process.env.VITE_R2_PUBLIC_URL : null) ||
    (typeof window !== 'undefined' ? (window as any).VITE_R2_PUBLIC_URL : null) || 
    ''
  );
  if (r2Url && r2Url.trim() !== '' && r2Url !== 'undefined') {
    return r2Url.endsWith('/') ? r2Url.slice(0, -1) : r2Url;
  }
  return '';
};

export const resolveUrl = (url: string | undefined): string => {
  if (!url) return '';
  
  // Normalize slashes
  let normalized = url.replace(/\\/g, '/').trim();
  
  // Clean local desktop paths like C:/Users/har/Desktop/dataof/subcourses/
  normalized = normalized.replace(/^.*?[\\\/]Desktop[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
  normalized = normalized.replace(/^.*?[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
  normalized = normalized.replace(/^\/?dataof\/subcourses\//i, '');
  normalized = normalized.replace(/^\/?subcourses\//i, '');

  // If it's an absolute external URL, return as is
  if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
    return normalized;
  }

  // Replace multiple slashes with a single one (except for the protocol which we handled above)
  normalized = normalized.replace(/\/+/g, '/');
  if (!normalized.startsWith('/')) {
    normalized = '/' + normalized;
  }

  // Auto-fix old /lessons/ paths to /courses/
  if (normalized.includes('/lessons/')) {
    normalized = normalized.replace('/lessons/', '/courses/');
  }

  const baseUrl = getStaticBaseUrl();
  const isRemote = !!(baseUrl && (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')));

  if (isRemote) {
    // Stripping prefixes for remote storage (R2 bucket root)
    // The goal is to reach {baseUrl}/{course_slug}/{file.html}
    let cleanPath = normalized;
    if (cleanPath.startsWith('/courses/')) {
      cleanPath = cleanPath.substring('/courses/'.length);
    } else if (cleanPath.startsWith('courses/')) {
      cleanPath = cleanPath.substring('courses/'.length);
    } else if (cleanPath.startsWith('/static-courses/')) {
      cleanPath = cleanPath.substring('/static-courses/'.length);
    } else if (cleanPath.startsWith('static-courses/')) {
      cleanPath = cleanPath.substring('static-courses/'.length);
    } else if (cleanPath.startsWith('/')) {
      cleanPath = cleanPath.substring(1);
    }
    
    return `${baseUrl}/${cleanPath}`;
  } else {
    // Local resolution: support both /courses/ and /static-courses/
    if (normalized.startsWith('/courses/') || normalized.startsWith('/static-courses/')) {
      return normalized;
    }
    if (normalized.startsWith('courses/') || normalized.startsWith('static-courses/')) {
      return '/' + normalized;
    }
    
    // Default local course path is /courses/...
    const pathWithLeadingSlash = normalized.startsWith('/') ? normalized : '/' + normalized;
    return `/courses${pathWithLeadingSlash}`;
  }
};

/**
 * Wraps a URL (or resolves it first) with the backend proxy /api/proxy?url=...
 * if it targets Cloudflare R2 or external origins to prevent CORS issues.
 */
export const proxyR2Url = (url: string | undefined): string => {
  if (!url) return '';
  const resolved = resolveUrl(url);
  if (!resolved) return '';
  if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
    if (resolved.includes('r2.dev') || resolved.includes('cloudflarestorage.com')) {
      return `/api/proxy?url=${encodeURIComponent(resolved)}`;
    }
  }
  return resolved;
};

/**
 * Resolves a Supabase path or key directly against the Cloudflare R2 bucket
 * without using local /courses or /static-courses directory.
 */
export const resolveR2DirectUrl = (pathOrUrl: string | undefined): string => {
  if (!pathOrUrl) return '';
  let clean = pathOrUrl.replace(/\\/g, '/').trim();

  // If already absolute HTTP(S) URL, return directly
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }

  // Strip leading local desktop paths, courses/, static-courses/, dataof/subcourses/ or / if present
  clean = clean.replace(/^.*?[\\\/]Desktop[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
  clean = clean.replace(/^.*?[\\\/]dataof[\\\/]subcourses[\\\/]/i, '');
  clean = clean.replace(/^\/?(courses\/|static-courses\/|dataof\/subcourses\/|subcourses\/)?/, '');

  const baseUrl = getStaticBaseUrl() || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
  return `${baseUrl}/${clean}`;
};

