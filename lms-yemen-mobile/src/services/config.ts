export const APP_CONFIG = {
  nameAr: 'المدرسة الذكية V2',
  packageId: 'com.lmsyemen.mobile',
  scheme: 'com.lmsyemen.mobile',
  parallelExpoPackageId: 'com.lmsyemen.expo',
  version: '0.3.0',
  buildNumber: 3,
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://lms-yemen.com').replace(/\/+$/, ''),
  requestTimeoutMs: 12000,
} as const;

export function toApiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${APP_CONFIG.apiBaseUrl}${clean}`;
}
