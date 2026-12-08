import { NativeModules, Platform } from 'react-native';

export type NativeOrientationMode = 'landscape' | 'portrait' | 'unspecified';

/**
 * Forces native screen orientation (and optional sticky immersive system bars) on Android
 * via WebViewCheckerModule without recreating MainActivity or reloading the WebView.
 */
export async function setNativeScreenOrientation(
  mode: NativeOrientationMode,
  immersive = false
): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    const checker = NativeModules?.WebViewChecker;
    if (!checker || typeof checker.setOrientation !== 'function') {
      return false;
    }
    const ok = await checker.setOrientation(mode, Boolean(immersive));
    return Boolean(ok);
  } catch {
    return false;
  }
}
