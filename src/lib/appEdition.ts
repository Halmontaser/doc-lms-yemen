import { isMobileApp } from './mobileBridge';

export type AppEdition = 'full' | 'mobile_client';

export const ALLOWED_MOBILE_ROLES = ['student', 'parent', 'teacher'] as const;
export type AllowedMobileRole = typeof ALLOWED_MOBILE_ROLES[number];

export const EXCLUDED_ADMIN_ROLES = ['super_admin', 'supervisor', 'school_admin'] as const;
export type ExcludedAdminRole = typeof EXCLUDED_ADMIN_ROLES[number];

export const isMobileBuild: boolean = Boolean(
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  (import.meta.env.VITE_APP_EDITION === 'mobile_client' || import.meta.env.VITE_EXCLUDE_ADMIN_DASHBOARDS === 'true')
);

/**
 * Checks whether the current runtime or build environment is running in mobile client edition.
 * True if:
 * 1. Explicit build flag VITE_APP_EDITION is set to 'mobile_client', OR
 * 2. VITE_EXCLUDE_ADMIN_DASHBOARDS is set to 'true', OR
 * 3. The app is running inside the React Native / Expo Mobile container (isMobileApp() is true).
 */
export function isMobileClientEdition(): boolean {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    if (import.meta.env.VITE_APP_EDITION === 'mobile_client') return true;
    if (import.meta.env.VITE_EXCLUDE_ADMIN_DASHBOARDS === 'true') return true;
  }
  return isMobileApp();
}

/**
 * Validates whether a specific role is permitted in the mobile client edition.
 * Only 'student', 'parent', and 'teacher' are permitted.
 */
export function isRoleAllowedOnMobile(role?: string | null): boolean {
  if (!role) return false;
  return ALLOWED_MOBILE_ROLES.includes(role as AllowedMobileRole);
}

/**
 * Checks whether a route pathname corresponds to an excluded administrative portal.
 */
export function isExcludedAdminRoute(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  return (
    normalized.startsWith('/super-admin') ||
    normalized.startsWith('/admin') ||
    normalized.startsWith('/moe-inspection') ||
    normalized.startsWith('/supervision') ||
    normalized.startsWith('/school-admin') ||
    normalized.startsWith('/school-management') ||
    normalized.startsWith('/school-settings') ||
    normalized.startsWith('/global-user-management')
  );
}

/**
 * Checks whether a route pathname corresponds to a route that must be excluded on mobile.
 * In particular, the legacy `/courses` route is excluded on mobile in favor of `/courses-v2`.
 * Crucially, `/courses-v2` is NEVER excluded and remains the primary student courses portal.
 */
export function isExcludedMobileRoute(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  return normalized === '/courses' || normalized === '/courses/' || (normalized.startsWith('/courses/') && !normalized.startsWith('/courses-v2'));
}


/**
 * Safely resolves the active role for mobile edition.
 * If user has super_admin, supervisor, or school_admin credentials,
 * they are gracefully defaulted to 'teacher' (if teacher profile exists) or 'student'
 * so they can experience and test the app without administrative bloat.
 */
export function sanitizeRoleForEdition(activeRole?: string | null, isTeacherProfile: boolean = false): string {
  if (!isMobileClientEdition()) {
    return activeRole || 'student';
  }

  // Mobile edition strictly permits only: teacher, parent, student
  if (activeRole === 'teacher' || (isTeacherProfile && activeRole !== 'parent')) {
    return 'teacher';
  }
  if (activeRole === 'parent') {
    return 'parent';
  }
  return 'student';
}
