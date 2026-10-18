/**
 * Client gateway to the Content Protection & Offline Licensing backend.
 * All calls require a Supabase session (Authorization: Bearer <access_token>).
 */
import { supabase } from '../lib/supabase';
import { getOrCreateDeviceId, getDeviceFingerprint, getDeviceLabel } from '../lib/deviceFingerprint';
import { getDevicePublicKeyJwk } from '../lib/contentCrypto';

export interface DownloadLicense {
  id: string;
  unit_code: string;
  module_id: string | null;
  course_id: string | null;
  academic_year: number | null;
  content_key_kid: string;
  epk_jwk: any;
  wrapped_key: string;
  wrap_iv: string;
  wrap_info: string;
  status: string;
  issued_at: string;
  expires_at: string | null;
}

export interface LicenseResponse {
  success: boolean;
  license: DownloadLicense;
  reissued?: boolean;
  quota?: { week_start: string; max: number; consumed: number };
  grace?: boolean;
}

export class QuotaExceededError extends Error {
  weekStart: string;
  max: number;
  constructor(message: string, weekStart: string, max: number) {
    super(message);
    this.name = 'QuotaExceededError';
    this.weekStart = weekStart;
    this.max = max;
  }
}

export class ProtectionApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ProtectionApiError';
    this.status = status;
    this.code = code;
  }
}

export function contentProtectionEnabled(): boolean {
  try {
    const mode = (window as any).__CONTENT_SIGNING_MODE__ || 'off';
    return mode === 'shadow' || mode === 'enforce';
  } catch {
    return false;
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new ProtectionApiError(401, 'unauthenticated', 'يتطلب تسجيل الدخول');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function postJson<T>(url: string, body?: any): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(url, { method: 'POST', headers, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429 && json?.error === 'weekly_quota_exceeded') {
      throw new QuotaExceededError(json?.message || 'تم بلوغ حد التنزيل الأسبوعي', json?.week_start, json?.max || 1);
    }
    throw new ProtectionApiError(res.status, json?.error || 'request_failed', json?.message || 'تعذر إتمام الطلب');
  }
  return json as T;
}

let deviceRegistered = false;

/** Ensure this device is registered with its ECDH public key. */
export async function registerDevice(): Promise<string> {
  const deviceId = getOrCreateDeviceId();
  const publicKeyJwk = await getDevicePublicKeyJwk();
  await postJson('/api/content/device/register', {
    device_id: deviceId,
    public_key_jwk: publicKeyJwk,
    platform: 'web',
    label: getDeviceLabel(),
    fingerprint_hash: getDeviceFingerprint(),
    app_version: '1.0.0',
  });
  deviceRegistered = true;
  return deviceId;
}

export async function ensureDeviceRegistered(): Promise<string> {
  if (deviceRegistered) return getOrCreateDeviceId();
  return registerDevice();
}

let cachedToken: { token: string; expiresAt: number } | null = null;

/** Short-lived JWT for iframe viewers (printed pages / html / classroom). */
export async function getContentAccessToken(subjectCodes?: string[]): Promise<string | null> {
  if (!contentProtectionEnabled()) return null;
  if (cachedToken && cachedToken.expiresAt > Date.now() / 1000 + 60) {
    return cachedToken.token;
  }
  const json = await postJson<{ token: string; expiresAt: number }>('/api/content/access-token', {
    subject_codes: subjectCodes,
    device_id: getOrCreateDeviceId(),
  });
  cachedToken = json;
  return json.token;
}

/** Presign R2 object keys (short TTL). Returns a map key → signed URL. */
export async function getSignedUrls(keys: string[]): Promise<Record<string, string>> {
  const json = await postJson<{ urls: Record<string, string> }>('/api/content/sign', { keys });
  return json.urls;
}

/** Request a unit download license (enforces the weekly quota server-side). */
export async function requestDownloadLicense(args: {
  module_id?: string | null;
  unit_code: string;
  course_id?: string | null;
  academic_year?: number | null;
}): Promise<LicenseResponse> {
  const deviceId = await ensureDeviceRegistered();
  return postJson<LicenseResponse>('/api/units/download-license', { ...args, device_id: deviceId });
}

export async function revalidateLicense(licenseId: string): Promise<{ success: boolean; valid: boolean; expiresAt?: string }> {
  return postJson(`/api/units/license/${encodeURIComponent(licenseId)}/revalidate`, { device_id: getOrCreateDeviceId() });
}

export async function revokeLicense(licenseId: string): Promise<{ success: boolean }> {
  return postJson(`/api/units/license/${encodeURIComponent(licenseId)}/revoke`, {});
}

export async function myLicenses(): Promise<DownloadLicense[]> {
  const headers = await authHeaders();
  const res = await fetch('/api/units/my-licenses', { headers });
  if (!res.ok) throw new ProtectionApiError(res.status, 'my_licenses_failed', 'تعذر جلب التنزيلات');
  const json = await res.json();
  return json.licenses || [];
}
