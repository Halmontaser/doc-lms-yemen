/**
 * Device identity — an opaque, locally-persisted device id plus a coarse
 * fingerprint used only server-side (hashed) for anomaly detection.
 */

const DEVICE_ID_KEY = 'lms_device_id';

export function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function getDeviceFingerprint(): string {
  if (typeof navigator === 'undefined') return 'server';
  const nav = navigator as any;
  try {
    return [
      nav.userAgent || '',
      nav.language || '',
      screen?.width || 0,
      screen?.height || 0,
      screen?.colorDepth || 0,
      nav.platform || '',
      nav.deviceMemory || 0,
      new Date().getTimezoneOffset(),
    ].join('|');
  } catch {
    return nav.userAgent || 'unknown';
  }
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'server';
  const nav = navigator as any;
  const os = nav.userAgentData?.platform || nav.platform || 'unknown';
  const browser = (nav.userAgent || '').split(')')[0]?.replace('Mozilla/5.0 (', '') || 'browser';
  return `${os} / ${browser}`;
}
