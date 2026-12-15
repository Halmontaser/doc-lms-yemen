/**
 * Web-Mobile Coordination Bridge
 * Enables fluent bidirectional communication between LMS Yemen Web PWA
 * and the Expo / React Native Android Container.
 */

export interface BridgeMessage {
  type: string;
  payload?: any;
}

type NativeMessageHandler = (payload: any) => void;
const messageHandlers: Map<string, Set<NativeMessageHandler>> = new Map();

/**
 * Returns true if the web app is running inside the Expo React Native WebView container.
 */
export function isMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as any).ReactNativeWebView ||
    window.navigator?.userAgent?.includes('LMSYemenApp')
  );
}

/**
 * Detects the native mobile platform when running inside the Expo container.
 */
export function getMobilePlatform(): 'android' | 'ios' | 'web' {
  if (!isMobileApp() || typeof window === 'undefined') return 'web';
  const injected = (window as any).__LMS_NATIVE_PLATFORM__;
  if (injected === 'android' || injected === 'ios') return injected;
  const ua = (window.navigator?.userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  return 'android';
}

/**
 * Sends a message from the Web PWA to the native React Native shell.
 */
export function postMessageToNative(message: BridgeMessage): boolean {
  if (typeof window === 'undefined') return false;
  const rnWebView = (window as any).ReactNativeWebView;
  if (rnWebView && typeof rnWebView.postMessage === 'function') {
    try {
      rnWebView.postMessage(JSON.stringify(message));
      return true;
    } catch (e) {
      console.warn('[MobileBridge] Error posting message to native:', e);
      return false;
    }
  }
  return false;
}

/**
 * Notifies the native shell that the active route has changed.
 */
export function notifyRouteChanged(pathname: string) {
  postMessageToNative({
    type: 'NAVIGATION_STATE_CHANGE',
    payload: { pathname, timestamp: Date.now() }
  });
}

/**
 * Synchronizes the visual theme (dark / light) with the native Android status bar.
 */
export function notifyThemeChanged(theme: 'dark' | 'light') {
  postMessageToNative({
    type: 'THEME_CHANGE',
    payload: { theme, backgroundColor: theme === 'dark' ? '#0a1628' : '#ffffff' }
  });
}

/**
 * Notifies the native shell of unread notification badge count.
 */
export function notifyUnreadCount(count: number) {
  postMessageToNative({
    type: 'NOTIFICATION_COUNT',
    payload: { count }
  });
}

/**
 * Requests native haptic feedback (impact, success, warning).
 */
export function triggerNativeHaptic(style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' = 'light') {
  postMessageToNative({
    type: 'HAPTIC_FEEDBACK',
    payload: { style }
  });
}

/**
 * Enqueues an offline action (quiz submission, lesson progress) to the native sync queue.
 */
export function queueNativeOfflineAction(
  actionType:
    | 'QUIZ_SUBMISSION'
    | 'LESSON_PROGRESS'
    | 'UNIT_COMPLETION'
    | 'POINTS_AWARD'
    | 'XAPI_STATEMENT'
    | 'STUDY_SESSION',
  data: any
): boolean {
  return postMessageToNative({
    type: 'QUEUE_OFFLINE_ACTION',
    payload: { actionType, data }
  });
}

/**
 * Requests the native container to open the Native Offline Storage Management Sheet.
 */
export function openNativeOfflineManager(): boolean {
  return postMessageToNative({
    type: 'OPEN_OFFLINE_MANAGER'
  });
}

/**
 * Synchronizes the active user role and points balance with the native header & bottom tab bar.
 */
export function syncUserProfileToNative(role: 'student' | 'teacher' | 'parent', points: number = 0): boolean {
  return postMessageToNative({
    type: 'USER_PROFILE',
    payload: { role, points }
  });
}

/**
 * Reports ongoing unit/lesson download progress to the native container.
 */
export function reportDownloadProgressToNative(
  unitName: string,
  percent: number,
  meta?: {
    courseSlug?: string;
    unitCode?: string;
    lessonCode?: string;
    status?: 'downloading' | 'paused_or_interrupted' | 'completed' | 'error';
    error?: string;
  }
): boolean {
  return postMessageToNative({
    type: 'DOWNLOAD_UNIT_PROGRESS',
    payload: { unitName, percent, ...(meta || {}) }
  });
}

/**
 * Reports a completed unit download so the native offline storage registers it.
 */
export function reportDownloadCompleteToNative(unitMetadata: any): boolean {
  return postMessageToNative({
    type: 'DOWNLOAD_UNIT_COMPLETE',
    payload: unitMetadata
  });
}

/**
 * Notifies the native container when a single lesson offline cache is deleted from WebView.
 */
export function reportLessonDeletedToNative(
  courseSlug: string,
  unitCode: string,
  lessonCode: string
): boolean {
  return postMessageToNative({
    type: 'DELETE_LESSON_OFFLINE',
    payload: { courseSlug, unitCode, lessonCode }
  });
}

/**
 * Synchronizes the list of offline-cached grade courses with the native container.
 */
export function syncGradeCoursesToNative(grade: string, coursesSummary: any[]): boolean {
  return postMessageToNative({
    type: 'SYNC_GRADE_COURSES',
    payload: { grade, courses: coursesSummary }
  });
}

/**
 * Notifies the native shell whether the active view is immersive (course viewer, lesson, quiz, exam),
 * allowing the native container to smoothly hide bottom navigation tabs and grant full-screen space.
 */
export function notifyImmersiveMode(isImmersive: boolean): boolean {
  return postMessageToNative({
    type: 'SET_IMMERSIVE_MODE',
    payload: { isImmersive }
  });
}

/**
 * Notifies the native shell of the open web modal/dialog/sheet stack depth.
 */
export function notifyModalStateToNative(openCount: number): boolean {
  const safeCount = Number.isFinite(openCount) ? Math.max(0, Math.floor(openCount)) : 0;
  return postMessageToNative({
    type: 'MODAL_STATE',
    payload: { openCount: safeCount }
  });
}

/**
 * Notifies the native shell whether a course lesson view is currently active on mobile.
 */
export function notifyCourseLessonViewToNative(active: boolean): boolean {
  return postMessageToNative({
    type: 'COURSE_LESSON_VIEW',
    payload: { active: Boolean(active) }
  });
}

export type ScreenOrientationLockMode = 'landscape' | 'portrait' | 'unspecified';

/**
 * Requests the native Expo Android shell to lock or release physical screen orientation
 * and toggle sticky immersive system bars without reloading the WebView.
 */
export function requestNativeOrientation(
  mode: ScreenOrientationLockMode,
  immersive = false
): boolean {
  return postMessageToNative({
    type: 'SET_SCREEN_ORIENTATION',
    payload: { mode, immersive },
  });
}

/**
 * Enters landscape ClassPlayer mode cleanly across native Android Expo WebView
 * and mobile web browsers (best-effort Screen Orientation API fallback).
 */
export async function enterNativeLandscapeClassPlayer(meta?: {
  subject?: string;
  unit?: string;
  lesson?: string;
  classroomId?: string;
}): Promise<boolean> {
  notifyImmersiveMode(true);
  const postedNative = postMessageToNative({
    type: 'SET_SCREEN_ORIENTATION',
    payload: {
      mode: 'landscape',
      immersive: true,
      context: meta || null,
    },
  });
  if (postedNative) return true;

  if (typeof window !== 'undefined') {
    const orientationApi = (window.screen as any)?.orientation;
    if (orientationApi && typeof orientationApi.lock === 'function') {
      try {
        await orientationApi.lock('landscape');
        return true;
      } catch {
        // Mobile browsers often require a prior user fullscreen gesture; non-fatal.
      }
    }
  }
  return false;
}

/**
 * Restores default device orientation and clears native immersive ClassPlayer bars.
 */
export async function exitNativeLandscapeClassPlayer(): Promise<void> {
  requestNativeOrientation('unspecified', false);
  if (typeof window !== 'undefined') {
    const orientationApi = (window.screen as any)?.orientation;
    if (orientationApi && typeof orientationApi.unlock === 'function') {
      try {
        orientationApi.unlock();
      } catch {}
    }
  }
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {}
  }
}

/**
 * Validates that an external URL uses an allowed safe scheme.
 */
export function isSafeExternalUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  return /^(https?:\/\/|whatsapp:|tg:|mailto:|tel:|sms:)/i.test(trimmed);
}

/**
 * Opens an external URL reliably across Desktop, Mobile Browsers, and Expo React Native WebView.
 */
export function openExternalUrl(url: string): void {
  if (typeof window === 'undefined' || !isSafeExternalUrl(url)) return;
  const safeUrl = url.trim();
  if (isMobileApp() && postMessageToNative({ type: 'OPEN_EXTERNAL_URL', payload: { url: safeUrl } })) {
    return;
  }
  const opened = window.open(safeUrl, '_blank', 'noopener,noreferrer');
  if (!opened) {
    if (typeof document !== 'undefined' && document.body) {
      const a = document.createElement('a');
      a.href = safeUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }
}

/**
 * Opens WhatsApp with a pre-filled message (and optional phone number) reliably on mobile & desktop.
 */
export function openWhatsAppShare(message: string, phone?: string | null): void {
  const digits = String(phone || '').replace(/[^\d]/g, '').replace(/^00+/, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  const url = `${base}?text=${encodeURIComponent(message)}`;
  openExternalUrl(url);
}

/**
 * Synchronizes active Supabase session tokens to native SecureStore backup.
 * Never transmits plaintext passwords.
 */
export function syncAuthSessionToNative(payload: {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  email?: string;
}): boolean {
  if (!payload.accessToken || !payload.refreshToken) return false;
  return postMessageToNative({
    type: 'SYNC_AUTH_SESSION',
    payload,
  });
}

/**
 * Clears backed-up Supabase session tokens in native SecureStore on explicit sign-out.
 */
export function clearNativeAuthSession(): boolean {
  return postMessageToNative({
    type: 'CLEAR_AUTH_SESSION',
  });
}

/**
 * Saves non-secret account summary in native AsyncStorage for 1-tap re-login / autofill.
 */
export function syncRememberedAccountToNative(account: {
  identifier: string;
  fullName?: string | null;
  role?: string | null;
  grade?: string | null;
  lastProvider?: string;
}): boolean {
  if (!account.identifier) return false;
  return postMessageToNative({
    type: 'SYNC_REMEMBERED_ACCOUNT',
    payload: account,
  });
}

/**
 * Removes a remembered account summary from native AsyncStorage.
 */
export function removeRememberedAccountFromNative(identifier: string): boolean {
  if (!identifier) return false;
  return postMessageToNative({
    type: 'REMOVE_REMEMBERED_ACCOUNT',
    payload: { identifier },
  });
}

/**
 * Requests native container to send backed-up session tokens & remembered accounts.
 */
export function requestNativeAuthRestore(): boolean {
  return postMessageToNative({
    type: 'REQUEST_NATIVE_AUTH_RESTORE',
  });
}

/**
 * Hands the typed identifier + password to the native SecureStore vault so the
 * child can sign in again by tapping their saved name (password never shown).
 * Respects the native "remember password" setting; native ignores it when off.
 */
export function saveCredentialToNative(payload: {
  identifier: string;
  password: string;
}): boolean {
  if (!payload?.identifier || !payload?.password) return false;
  return postMessageToNative({
    type: 'SAVE_CREDENTIAL',
    payload,
  });
}

/** Asks the native vault for the stored password of a saved account (mobile only). */
export function requestCredentialFromNative(identifier: string): boolean {
  if (!identifier) return false;
  return postMessageToNative({
    type: 'REQUEST_CREDENTIAL',
    payload: { identifier },
  });
}

/** Wipes all remembered passwords from the native vault. */
export function clearNativeCredentials(): boolean {
  return postMessageToNative({ type: 'CLEAR_CREDENTIALS' });
}

/**
 * Triggers native Android Google Sign-In (with Chrome Custom Tabs PKCE fallback).
 */
export function requestNativeGoogleSignIn(): boolean {
  return postMessageToNative({
    type: 'NATIVE_GOOGLE_SIGN_IN',
  });
}

/**
 * Opens Google OAuth URL in Chrome Custom Tabs when Play Services is unavailable.
 */
export function startNativeGoogleCustomTab(oauthUrl: string): boolean {
  if (!oauthUrl) return false;
  return postMessageToNative({
    type: 'START_GOOGLE_CUSTOM_TAB',
    payload: { url: oauthUrl },
  });
}

/**
 * Requests the native Expo container to print standalone A4 HTML via expo-print.
 */
export function requestNativePrint(html: string, title?: string): boolean {
  if (typeof html !== 'string' || !html.trim()) return false;
  return postMessageToNative({
    type: 'PRINT_HTML',
    payload: { html, title },
  });
}

/**
 * Registers a listener for messages sent from native shell to web.
 */
export function onNativeMessage(type: string, handler: NativeMessageHandler): () => void {
  if (!messageHandlers.has(type)) {
    messageHandlers.set(type, new Set());
  }
  messageHandlers.get(type)!.add(handler);

  return () => {
    messageHandlers.get(type)?.delete(handler);
  };
}

// Global listener for window 'message' events dispatched from native
if (typeof window !== 'undefined') {
  window.addEventListener('message', (event) => {
    try {
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      if (data && data.type && messageHandlers.has(data.type)) {
        messageHandlers.get(data.type)!.forEach(handler => handler(data.payload));
      }
    } catch {}
  });
}
