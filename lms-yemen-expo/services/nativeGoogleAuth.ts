import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import {
  GoogleSignin,
  statusCodes,
  isSuccessResponse,
  isCancelledResponse,
  isErrorWithCode,
} from '@react-native-google-signin/google-signin';
import appManifest from '../app.json';

WebBrowser.maybeCompleteAuthSession();

export const AUTH_CALLBACK_URL = 'com.lmsyemen.expo://auth-callback';

export type NativeGoogleSignInOutcome =
  | { status: 'success'; idToken: string; email?: string; name?: string | null }
  | { status: 'cancelled' }
  | { status: 'fallback_custom_tab'; reason: string }
  | { status: 'error'; message: string };

export type CustomTabAuthOutcome =
  | { status: 'success'; code?: string; accessToken?: string; refreshToken?: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

function getGoogleWebClientId(): string {
  const envId =
    typeof process !== 'undefined' && process.env
      ? process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || ''
      : '';
  const extraId = (appManifest as any)?.expo?.extra?.googleWebClientId || '';
  return String(envId || extraId || '').trim();
}

let configuredClientId: string | null = null;

function ensureConfigured(webClientId: string) {
  if (configuredClientId === webClientId) return;
  GoogleSignin.configure({
    webClientId,
    offlineAccess: false,
    scopes: ['profile', 'email'],
  });
  configuredClientId = webClientId;
}

/**
 * Performs native Android Google Sign-In using Google Play Services and returns
 * a Google ID token for Supabase `signInWithIdToken`.
 * Automatically falls back to Chrome Custom Tabs PKCE if Web Client ID is unset,
 * Play Services is unavailable, or Android OAuth SHA-1 registration is pending.
 */
export async function signInWithGoogleNative(): Promise<NativeGoogleSignInOutcome> {
  if (Platform.OS !== 'android') {
    return { status: 'fallback_custom_tab', reason: 'non_android_platform' };
  }

  const webClientId = getGoogleWebClientId();
  if (!webClientId) {
    return { status: 'fallback_custom_tab', reason: 'missing_web_client_id' };
  }

  try {
    ensureConfigured(webClientId);
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (isCancelledResponse(response)) {
      return { status: 'cancelled' };
    }

    if (isSuccessResponse(response)) {
      const idToken = response.data?.idToken;
      if (!idToken) {
        return { status: 'fallback_custom_tab', reason: 'missing_id_token' };
      }
      return {
        status: 'success',
        idToken,
        email: response.data?.user?.email,
        name: response.data?.user?.name,
      };
    }

    return { status: 'cancelled' };
  } catch (err: any) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        return { status: 'cancelled' };
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        return { status: 'error', message: 'عملية تسجيل الدخول عبر Google قيد التنفيذ بالفعل.' };
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { status: 'fallback_custom_tab', reason: 'play_services_unavailable' };
      }
      // DEVELOPER_ERROR (code '10'): e.g. Android OAuth Client / SHA-1 not yet configured in Google Cloud
      if (String(err.code) === '10' || String(err.message || '').includes('DEVELOPER_ERROR')) {
        return { status: 'fallback_custom_tab', reason: 'developer_error_sha1_pending' };
      }
    }

    const msg = String(err?.message || '');
    if (msg.includes('DEVELOPER_ERROR') || msg.includes('10:')) {
      return { status: 'fallback_custom_tab', reason: 'developer_error_sha1_pending' };
    }
    return {
      status: 'fallback_custom_tab',
      reason: msg || 'native_google_signin_unavailable',
    };
  }
}

export function extractAuthParamsFromCallbackUrl(rawUrl: string): {
  code?: string;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
} {
  try {
    const [baseAndQuery, hashRaw = ''] = rawUrl.split('#');
    const queryRaw = baseAndQuery.includes('?') ? baseAndQuery.split('?').slice(1).join('?') : '';
    const query = new URLSearchParams(queryRaw);
    const hash = new URLSearchParams(hashRaw);

    return {
      code: query.get('code') || hash.get('code') || undefined,
      accessToken: hash.get('access_token') || query.get('access_token') || undefined,
      refreshToken: hash.get('refresh_token') || query.get('refresh_token') || undefined,
      error: query.get('error_description') || query.get('error') || hash.get('error_description') || undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Fallback Google OAuth flow using Chrome Custom Tabs (Play-policy compliant, never embedded WebView).
 */
export async function openGoogleCustomTabAuth(oauthUrl: string): Promise<CustomTabAuthOutcome> {
  if (!oauthUrl || !oauthUrl.startsWith('https://')) {
    return { status: 'error', message: 'رابط المصادقة غير صالح.' };
  }

  try {
    const result = await WebBrowser.openAuthSessionAsync(oauthUrl, AUTH_CALLBACK_URL);
    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { status: 'cancelled' };
    }

    if (result.type === 'success' && result.url) {
      const params = extractAuthParamsFromCallbackUrl(result.url);
      if (params.error) {
        return { status: 'error', message: params.error };
      }
      if (params.code || (params.accessToken && params.refreshToken)) {
        return {
          status: 'success',
          code: params.code,
          accessToken: params.accessToken,
          refreshToken: params.refreshToken,
        };
      }
    }

    return { status: 'error', message: 'لم يتم استلام رمز الدخول من Google.' };
  } catch (err: any) {
    return { status: 'error', message: err?.message || 'تعذر فتح متصفح تسجيل الدخول الآمن.' };
  }
}

export async function signOutGoogleNative(): Promise<void> {
  try {
    const webClientId = getGoogleWebClientId();
    if (!webClientId || Platform.OS !== 'android') return;
    ensureConfigured(webClientId);
    if (GoogleSignin.hasPreviousSignIn()) {
      await GoogleSignin.signOut();
    }
  } catch {}
}
