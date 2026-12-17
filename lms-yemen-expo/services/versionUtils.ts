/**
 * Version & Semver Helpers for LMS Yemen Expo Native Shell
 * Single source of truth anchored to lms-yemen-expo/app.json.
 */
import appManifest from '../app.json';

export const APP_VERSION_NAME: string = appManifest?.expo?.version || '1.0.16';
export const APP_VERSION_CODE: number = appManifest?.expo?.android?.versionCode ?? 22;

/**
 * Parse a "major.minor.patch" semver string (optional leading "v") cleanly.
 */
export function parseSemver(raw: string): [number, number, number] | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  if (!/^\d+(\.\d+){1,2}$/.test(normalized)) return null;
  const parts = normalized.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

/**
 * Return true strictly when remoteVersion > currentVersion according to SemVer.
 * Never prompts updates on equal versions, downgrades, or malformed strings.
 */
export function isNewerSemver(currentVersion: string, remoteVersion: string): boolean {
  const current = parseSemver(currentVersion);
  const remote = parseSemver(remoteVersion);
  if (!current || !remote) return false;

  for (let i = 0; i < 3; i++) {
    if (remote[i] > current[i]) return true;
    if (remote[i] < current[i]) return false;
  }
  return false;
}
