import { Linking, NativeModules, Platform } from 'react-native';

export const MIN_REQUIRED_WEBVIEW_MAJOR = 105;
export const WEBVIEW_PLAY_MARKET_URL = 'market://details?id=com.google.android.webview';
export const WEBVIEW_PLAY_WEB_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.webview';

export interface AndroidWebViewHealth {
  packageName: string;
  versionName: string;
  majorVersion: number;
  minRequiredMajor: number;
  needsUpdate: boolean;
  androidApiLevel: number;
}

export async function checkAndroidWebViewHealth(): Promise<AndroidWebViewHealth> {
  const defaultResult: AndroidWebViewHealth = {
    packageName: Platform.OS === 'android' ? 'unknown' : 'ios-webkit',
    versionName: '',
    majorVersion: 0,
    minRequiredMajor: MIN_REQUIRED_WEBVIEW_MAJOR,
    needsUpdate: false,
    androidApiLevel: typeof Platform.Version === 'number' ? Platform.Version : 0,
  };

  if (Platform.OS !== 'android') {
    return defaultResult;
  }

  try {
    const checker = NativeModules?.WebViewChecker;
    if (!checker || typeof checker.getWebViewInfo !== 'function') {
      return defaultResult;
    }

    const info = await checker.getWebViewInfo();
    const major = Number(info?.majorVersion || 0);
    const minRequired = Number(info?.minRequiredMajor || MIN_REQUIRED_WEBVIEW_MAJOR);
    return {
      packageName: String(info?.packageName || 'unknown'),
      versionName: String(info?.versionName || ''),
      majorVersion: Number.isFinite(major) ? major : 0,
      minRequiredMajor: Number.isFinite(minRequired) ? minRequired : MIN_REQUIRED_WEBVIEW_MAJOR,
      needsUpdate: Boolean(info?.needsUpdate) || (major > 0 && major < minRequired),
      androidApiLevel: Number(info?.androidApiLevel || 0),
    };
  } catch {
    return defaultResult;
  }
}

export async function openWebViewPlayStoreUpdate(): Promise<void> {
  try {
    const supported = await Linking.canOpenURL(WEBVIEW_PLAY_MARKET_URL);
    if (supported) {
      await Linking.openURL(WEBVIEW_PLAY_MARKET_URL);
      return;
    }
  } catch {}
  await Linking.openURL(WEBVIEW_PLAY_WEB_URL).catch(() => {});
}
