import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Linking, BackHandler, Platform } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../services/config';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { isAllowedExternalUrl, isTrustedInAppOrigin, isWhatsAppUrl, shouldRouteOutOfWebView } from '../lib/externalUrlGuard';

export interface LivePlatformBridgeEvents {
  onRouteChange?: (pathname: string) => void;
  onUserProfile?: (profile: { userId?: string; nameAr?: string; email?: string; role?: 'student' | 'teacher' | 'parent' }) => void;
  onPointsChange?: (points: number) => void;
  onNotificationCount?: (count: number) => void;
  onImmersiveChange?: (immersive: boolean) => void;
  onOfflineAction?: (actionType: string, data: any) => void;
  onAuthSync?: (payload: { accessToken?: string; refreshToken?: string; user?: any }) => void;
  onAuthClear?: () => void;
  onOpenNativeCourses?: () => void;
}

export interface LivePlatformHandle {
  navigate: (path: string) => void;
  reload: () => void;
  goBack: () => boolean;
  injectAuthToken: (accessToken: string, refreshToken?: string) => void;
}

const INJECTED_BOOTSTRAP = `
(function() {
  if (window.__LMS_V2_BRIDGE_READY__) return;
  window.__LMS_V2_BRIDGE_READY__ = true;
  window.__LMS_NATIVE_CONTAINER__ = true;
  window.__LMS_NATIVE_PLATFORM__ = ${JSON.stringify(Platform.OS)};
  window.__LMS_NATIVE_APP_ID__ = ${JSON.stringify(APP_CONFIG.packageId)};
  window.__LMS_NATIVE_APP_VERSION__ = ${JSON.stringify(APP_CONFIG.version)};

  function post(type, payload) {
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload }));
      }
    } catch (e) {}
  }

  function reportRoute() {
    var full = (window.location.pathname || '/') + (window.location.search || '');
    post('NAVIGATION_STATE_CHANGE', { pathname: full, href: window.location.href });
  }

  var origPush = history.pushState;
  history.pushState = function() {
    var r = origPush.apply(this, arguments);
    setTimeout(reportRoute, 40);
    return r;
  };
  var origReplace = history.replaceState;
  history.replaceState = function() {
    var r = origReplace.apply(this, arguments);
    setTimeout(reportRoute, 40);
    return r;
  };
  window.addEventListener('popstate', reportRoute);
  window.addEventListener('hashchange', reportRoute);
  setTimeout(reportRoute, 400);

  // Sync user profile & points from localStorage if already logged in
  function syncSupabaseToken() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        if (k.indexOf('sb-') === 0 && k.indexOf('-auth-token') !== -1) {
          var raw = localStorage.getItem(k);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.access_token) {
              post('SYNC_AUTH_SESSION', {
                accessToken: parsed.access_token,
                refreshToken: parsed.refresh_token,
                user: parsed.user || null
              });
              if (parsed.user) {
                var meta = parsed.user.user_metadata || {};
                post('USER_PROFILE', {
                  userId: parsed.user.id,
                  nameAr: meta.full_name || meta.name_ar || meta.name || parsed.user.email || '',
                  email: parsed.user.email || '',
                  role: meta.role || 'student'
                });
              }
            }
          }
          break;
        }
      }
    } catch (e) {}
  }
  setTimeout(syncSupabaseToken, 900);
})();
true;
`;

function openExternalSafe(rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!isAllowedExternalUrl(trimmed)) return;
  Linking.canOpenURL(trimmed)
    .catch(() => false)
    .then((supported) => {
      if (supported || isWhatsAppUrl(trimmed)) {
        Linking.openURL(trimmed).catch(() => {});
      }
    });
}

function normalizeRole(raw: any): 'student' | 'teacher' | 'parent' {
  const r = String(raw || 'student').toLowerCase();
  if (r.includes('teacher') || r.includes('instructor')) return 'teacher';
  if (r.includes('parent') || r.includes('guardian')) return 'parent';
  return 'student';
}

export const LivePlatformView = forwardRef<LivePlatformHandle, LivePlatformBridgeEvents & { initialPath?: string }>(
  (
    {
      initialPath = '/',
      onRouteChange,
      onUserProfile,
      onPointsChange,
      onNotificationCount,
      onImmersiveChange,
      onOfflineAction,
      onAuthSync,
      onAuthClear,
      onOpenNativeCourses,
    },
    ref
  ) => {
    const webRef = useRef<WebView | null>(null);
    const canGoBackRef = useRef(false);
    const crashCountRef = useRef(0);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState(0.15);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [renderKey, setRenderKey] = useState(0);

    const startUri = `${APP_CONFIG.apiBaseUrl}${initialPath.startsWith('/') ? initialPath : `/${initialPath}`}`;

    const navigate = useCallback((path: string) => {
      const cleanPath = path.startsWith('/') ? path : `/${path}`;
      const targetUrl = `${APP_CONFIG.apiBaseUrl}${cleanPath}`;
      setErrorMsg(null);
      const js = `
        (function() {
          try {
            if (typeof window.__LMS_NAVIGATE__ === 'function') {
              window.__LMS_NAVIGATE__(${JSON.stringify(cleanPath)});
            } else {
              window.location.href = ${JSON.stringify(targetUrl)};
            }
          } catch (e) {
            window.location.href = ${JSON.stringify(targetUrl)};
          }
        })();
        true;
      `;
      webRef.current?.injectJavaScript(js);
    }, []);

    const reload = useCallback(() => {
      setErrorMsg(null);
      setLoading(true);
      webRef.current?.reload();
    }, []);

    const goBack = useCallback(() => {
      if (canGoBackRef.current && webRef.current) {
        webRef.current.goBack();
        return true;
      }
      return false;
    }, []);

    const injectAuthToken = useCallback((accessToken: string, refreshToken?: string) => {
      if (!accessToken) return;
      const js = `
        (function() {
          try {
            window.__LMS_NATIVE_ACCESS_TOKEN__ = ${JSON.stringify(accessToken)};
            window.__LMS_NATIVE_REFRESH_TOKEN__ = ${JSON.stringify(refreshToken || '')};
          } catch (e) {}
        })();
        true;
      `;
      webRef.current?.injectJavaScript(js);
    }, []);

    useImperativeHandle(ref, () => ({ navigate, reload, goBack, injectAuthToken }), [navigate, reload, goBack, injectAuthToken]);

    useEffect(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (canGoBackRef.current && webRef.current) {
          webRef.current.goBack();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, []);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        const originUrl = event.nativeEvent?.url || '';
        if (originUrl && !isTrustedInAppOrigin(originUrl)) return;

        let msg: { type?: string; payload?: any };
        try {
          msg = JSON.parse(event.nativeEvent.data);
        } catch {
          return;
        }

        const { type, payload } = msg;
        switch (type) {
          case 'NAVIGATION_STATE_CHANGE':
            if (payload?.pathname) onRouteChange?.(String(payload.pathname));
            break;
          case 'USER_PROFILE':
            if (payload) {
              onUserProfile?.({
                userId: payload.userId || payload.id,
                nameAr: payload.nameAr || payload.full_name || payload.name,
                email: payload.email,
                role: normalizeRole(payload.role),
              });
            }
            break;
          case 'POINTS_CHANGE':
            if (typeof payload?.points === 'number') onPointsChange?.(payload.points);
            else if (typeof payload === 'number') onPointsChange?.(payload);
            break;
          case 'NOTIFICATION_COUNT':
            if (typeof payload?.count === 'number') onNotificationCount?.(payload.count);
            break;
          case 'HAPTIC_FEEDBACK':
            if (payload?.style === 'success') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            } else if (payload?.style === 'warning') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            } else {
              Haptics.selectionAsync().catch(() => {});
            }
            break;
          case 'SET_IMMERSIVE_MODE':
            onImmersiveChange?.(Boolean(payload?.enabled ?? payload?.immersive));
            break;
          case 'HEADER_VISIBILITY':
            onImmersiveChange?.(payload?.visible === false);
            break;
          case 'QUEUE_OFFLINE_ACTION':
            if (payload?.actionType) onOfflineAction?.(String(payload.actionType), payload.data);
            break;
          case 'SYNC_AUTH_SESSION':
            if (payload?.accessToken) onAuthSync?.(payload);
            break;
          case 'CLEAR_AUTH_SESSION':
            onAuthClear?.();
            break;
          case 'OPEN_EXTERNAL_URL':
            if (payload?.url) openExternalSafe(String(payload.url));
            break;
          default:
            break;
        }
      },
      [onRouteChange, onUserProfile, onPointsChange, onNotificationCount, onImmersiveChange, onOfflineAction, onAuthSync, onAuthClear]
    );

    const handleShouldStartLoad = useCallback((req: ShouldStartLoadRequest) => {
      const action = shouldRouteOutOfWebView(req.url, req.isTopFrame !== false);
      if (action === 'allow') return true;
      if (action === 'external') openExternalSafe(req.url);
      return false;
    }, []);

    const handleNavChange = useCallback(
      (nav: WebViewNavigation) => {
        canGoBackRef.current = nav.canGoBack;
        if (nav.url && isTrustedInAppOrigin(nav.url)) {
          try {
            const parsed = new URL(nav.url);
            onRouteChange?.(parsed.pathname + parsed.search);
          } catch {}
        }
      },
      [onRouteChange]
    );

    if (errorMsg) {
      return (
        <View style={styles.errorWrap}>
          <View style={styles.errorCard}>
            <View style={styles.errorIcon}>
              <Ionicons name="cloud-offline-outline" size={32} color={colors.gold} />
            </View>
            <Text style={styles.errorTitle}>تعذر الاتصال بالمنصة</Text>
            <Text style={styles.errorDesc}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setErrorMsg(null);
                setLoading(true);
                setRenderKey((k) => k + 1);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh" size={18} color={colors.navyDeep} />
              <Text style={styles.retryText}>إعادة المحاولة</Text>
            </TouchableOpacity>
            {onOpenNativeCourses ? (
              <TouchableOpacity style={styles.offlineBtn} onPress={onOpenNativeCourses} activeOpacity={0.8}>
                <Ionicons name="library-outline" size={17} color={colors.sky} />
                <Text style={styles.offlineText}>تصفح المناهج المحفوظة</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        {loading && progress < 1 ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(Math.max(12, progress * 100))}%` }]} />
          </View>
        ) : null}

        <WebView
          key={renderKey}
          ref={webRef}
          source={{ uri: startUri }}
          style={styles.webview}
          userAgent={`Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36 LMSYemenApp/V2/${APP_CONFIG.version}`}
          injectedJavaScriptBeforeContentLoaded={INJECTED_BOOTSTRAP}
          onMessage={handleMessage}
          onNavigationStateChange={handleNavChange}
          onShouldStartLoadWithRequest={handleShouldStartLoad}
          onLoadStart={() => setLoading(true)}
          onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
          onLoadEnd={() => {
            setLoading(false);
            setProgress(1);
          }}
          onError={({ nativeEvent }) => {
            setLoading(false);
            setErrorMsg(nativeEvent.description || 'تحقق من اتصال الإنترنت ثم أعد المحاولة.');
          }}
          onHttpError={({ nativeEvent }) => {
            if (nativeEvent.statusCode >= 500) {
              setErrorMsg(`الخادم يواجه مشكلة مؤقتة (${nativeEvent.statusCode}).`);
            }
          }}
          onRenderProcessGone={() => {
            crashCountRef.current += 1;
            if (crashCountRef.current <= 2) {
              setRenderKey((k) => k + 1);
            } else {
              setErrorMsg('توقف محرك العرض مؤقتاً بسبب الذاكرة — اضغط إعادة المحاولة.');
            }
            return true;
          }}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="compatibility"
          setSupportMultipleWindows={false}
          pullToRefreshEnabled
          overScrollMode="content"
          cacheEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.sky} />
              <Text style={styles.loadingText}>جاري تحميل المنصة المباشرة...</Text>
            </View>
          )}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.navyDeep, position: 'relative' },
  webview: { flex: 1, backgroundColor: colors.navyDeep },
  progressTrack: {
    height: 3,
    backgroundColor: colors.navyAbyss,
    width: '100%',
    zIndex: 20,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.sky,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.navyDeep,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: colors.textSoft,
    fontSize: font.sizes.body,
    fontWeight: '700',
  },
  errorWrap: {
    flex: 1,
    backgroundColor: colors.navyDeep,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.hero,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.card,
  },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', textAlign: 'center' },
  errorDesc: { color: colors.textDim, fontSize: font.sizes.small, lineHeight: 21, textAlign: 'center', marginTop: 6 },
  retryBtn: {
    minHeight: touch.min + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 22,
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
  retryText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  offlineBtn: {
    minHeight: touch.min + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: 10,
    alignSelf: 'stretch',
  },
  offlineText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
});
