/**
 * Isomorphic 4-Month Promotional Launch Grace Period Policy
 * Single source of truth shared by Frontend (subscriptionService, useFeatureAccess)
 * and Backend (api/_lib/feature_controller_router, api/_lib/deeptutor_router).
 */

export const PLATFORM_LAUNCH_DATE = new Date('2026-09-01T00:00:00Z');
export const PROMOTIONAL_GRACE_MONTHS = 4;
export const GRACE_PERIOD_EXPIRY_MS =
  PLATFORM_LAUNCH_DATE.getTime() + PROMOTIONAL_GRACE_MONTHS * 30 * 24 * 60 * 60 * 1000;
export const GRACE_PERIOD_EXPIRY = new Date(GRACE_PERIOD_EXPIRY_MS);

function readEnvFlag(name: string): string | undefined {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    const val = (import.meta as any).env[name];
    if (val !== undefined) return String(val);
  }
  if (typeof process !== 'undefined' && process.env) {
    const val = process.env[name];
    if (val !== undefined) return String(val);
  }
  return undefined;
}

/**
 * Checks whether the current timestamp falls inside the promotional grace window
 * (or is explicitly forced on/off by environment flags).
 */
export function isWithinGracePeriod(
  nowMs: number = Date.now(),
  envOverride?: string
): boolean {
  const override =
    envOverride ??
    readEnvFlag('VITE_ENFORCE_SUBSCRIPTION') ??
    readEnvFlag('CONTENT_REQUIRE_ENTITLEMENT');

  if (override === 'true') return false;
  if (override === 'false') return true;

  return nowMs <= GRACE_PERIOD_EXPIRY_MS;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

/**
 * Computes whether subscription/point paywalls are currently enforced
 * across browser and Node environments, respecting local admin/test toggles when available.
 */
export function isGracePeriodActive(nowMs: number = Date.now()): boolean {
  const ls = getSafeStorage();
  if (ls) {
    try {
      const manual = ls.getItem('lms_subscription_enforced');
      if (manual !== null) return manual !== 'true';

      const cachedPolicyStr = ls.getItem('lms_admin_points_policy');
      if (cachedPolicyStr) {
        const policy = JSON.parse(cachedPolicyStr);
        if (policy?.emergencyFreeAccess) return true;
        if (policy?.isGracePeriodEnabled === false) return false;
      }
    } catch {
      // Ignore storage read errors in restricted environments
    }
  }

  return isWithinGracePeriod(nowMs);
}

export function getGracePeriodStatus(
  nowMs: number = Date.now(),
  enforced?: boolean
): {
  isGracePeriod: boolean;
  remainingDays: number;
  expiryDate: Date;
} {
  const diffMs = GRACE_PERIOD_EXPIRY_MS - nowMs;
  const remainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  return {
    isGracePeriod: enforced !== undefined ? !enforced : isGracePeriodActive(nowMs),
    remainingDays,
    expiryDate: GRACE_PERIOD_EXPIRY,
  };
}
