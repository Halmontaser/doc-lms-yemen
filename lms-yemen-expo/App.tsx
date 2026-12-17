import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Platform,
  RefreshControl,
  ScrollView,
  ToastAndroid,
  Linking,
  Modal,
  AppState,
  AppStateStatus,
  Image,
  Animated,
  Alert,
} from 'react-native';
import * as Print from 'expo-print';
import {
  StatusBar,
  setStatusBarBackgroundColor,
  setStatusBarHidden,
  setStatusBarStyle,
  setStatusBarTranslucent,
} from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import NetInfo from '@react-native-community/netinfo';
import { NativeHeader } from './components/NativeHeader';
import { NativeBottomTabs, type UserRole, type TabConfig } from './components/NativeBottomTabs';
import { NativeOfflineSheet } from './components/NativeOfflineSheet';
import { NativeMoreSheet } from './components/NativeMoreSheet';
import { NativeDiagnosticsSheet } from './components/NativeDiagnosticsSheet';
import { NativeEmbeddedViewerModal, type EmbeddedViewerPayload } from './components/NativeEmbeddedViewerModal';
import { nativeSyncQueue } from './services/nativeSyncQueue';
import { nativeOfflineStorage } from './services/nativeOfflineStorage';
import { nativeTelemetry } from './services/nativeTelemetry';
import { nativeAuthStorage } from './services/nativeAuthStorage';
import {
  saveCredential,
  getCredential,
  clearAllCredentials,
} from './services/nativeCredentialVault';
import {
  loadWebStorageSnapshot,
  saveWebStorageSnapshot,
  clearWebStorageSnapshot,
  buildRestoreScript,
  COLLECT_STORAGE_SCRIPT,
} from './services/nativeStorageSnapshot';
import {
  extractAuthParamsFromCallbackUrl,
  openGoogleCustomTabAuth,
  signInWithGoogleNative,
  signOutGoogleNative,
} from './services/nativeGoogleAuth';
import {
  AndroidWebViewHealth,
  checkAndroidWebViewHealth,
  openWebViewPlayStoreUpdate,
} from './services/webViewHealth';
import { setNativeScreenOrientation } from './services/nativeOrientation';
import { APP_VERSION_NAME, isNewerSemver } from './services/versionUtils';
import {
  isAllowedExternalUrl,
  isTrustedWebMessageOrigin,
  isWhatsAppExternalUrl,
  shouldRouteOutOfWebView,
} from './externalUrlGuard';

const APP_URL = 'https://lms-yemen.com';
const LOCAL_ASSET_URI = 'file:///android_asset/web/index.html';
const CURRENT_APP_VERSION = APP_VERSION_NAME;

const openExternalUrlSafe = (rawUrl: string) => {
  const trimmed = rawUrl.trim();
  if (!isAllowedExternalUrl(trimmed)) return;

  Linking.canOpenURL(trimmed)
    .catch(() => false)
    .then(supported => {
      if (supported || isWhatsAppExternalUrl(trimmed)) {
        Linking.openURL(trimmed).catch(() => {});
      }
    });
};

const INJECTED_COURSEVIEWER_INTERCEPTOR = `
(function() {
  if (window.__LMS_EMBED_INTERCEPTOR_INITIALIZED__) return;
  window.__LMS_EMBED_INTERCEPTOR_INITIALIZED__ = true;
  window.__LMS_NATIVE_CONTAINER__ = true;
  window.__LMS_NATIVE_PLATFORM__ = ${JSON.stringify(Platform.OS)};

  // Enforce modern mobile /courses-v2 route on Android container
  function enforceModernCoursesRoute() {
    try {
      var hash = window.location.hash || '';
      var pathname = window.location.pathname || '';
      var isLegacyHash = hash === '#/courses' || hash === '#/courses/' || (hash.indexOf('#/courses/') === 0 && hash.indexOf('#/courses-v2') !== 0);
      var isLegacyPath = pathname === '/courses' || pathname === '/courses/' || (pathname.indexOf('/courses/') === 0 && pathname.indexOf('/courses-v2') !== 0);
      if (isLegacyHash || isLegacyPath) {
        if (typeof window.__LMS_NAVIGATE__ === 'function') {
          window.__LMS_NAVIGATE__('/courses-v2');
        } else {
          window.location.hash = '#/courses-v2';
        }
      }
    } catch (e) {}
  }
  enforceModernCoursesRoute();
  window.addEventListener('hashchange', enforceModernCoursesRoute);
  window.addEventListener('popstate', enforceModernCoursesRoute);

  function isYouTubeEmbedUrl(url) {
    if (!url || typeof url !== 'string') return false;
    return url.indexOf('youtube.com/embed/') !== -1 ||
           url.indexOf('youtube-nocookie.com/embed/') !== -1;
  }

  function getViewerTitle(url) {
    if (isYouTubeEmbedUrl(url)) return '\\u0645\\u0634\\u063a\\u0644 \\u0627\\u0644\\u0641\\u064a\\u062f\\u064a\\u0648 \\u0627\\u0644\\u062a\\u0639\\u0644\\u064a\\u0645\\u064a';
    return '\\u0639\\u0631\\u0636 \\u0627\\u0644\\u062f\\u0631\\u0633';
  }

  function getActivityType(url) {
    if (isYouTubeEmbedUrl(url)) return 'youtube';
    return 'generic';
  }

  function dispatchOpenViewer(url, title, activityType) {
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'OPEN_EMBEDDED_VIEWER',
        payload: { url: url, title: title, activityType: activityType }
      }));
    }
  }

  function interceptIframe(iframe) {
    if (!iframe) return;
    var src = iframe.getAttribute('src') || iframe.src;
    if (!isYouTubeEmbedUrl(src)) return;
    if (iframe.__lms_intercepted_src__ === src) return;
    iframe.__lms_intercepted_src__ = src;

    var title = getViewerTitle(src);
    var activityType = getActivityType(src);
    dispatchOpenViewer(src, title, activityType);

    try {
      var container = iframe.parentElement;
      if (container) {
        iframe.style.display = 'none';
        try { iframe.src = 'about:blank'; } catch (e) {}
        var existingCard = container.querySelector('.lms-mobile-embed-card');
        if (existingCard) {
          existingCard.parentNode.removeChild(existingCard);
        }
        var placeholder = document.createElement('div');
        placeholder.className = 'lms-mobile-embed-card';
        placeholder.style.cssText = 'width:100%; min-height:96px; display:flex; align-items:center; justify-content:space-between; gap:0.75rem; background:#0f172a; color:#f8fafc; border-radius:0.875rem; padding:0.875rem 1rem; border:1px solid rgba(255,255,255,0.08); margin:auto; box-sizing:border-box;';
        var btnLabel = activityType === 'youtube' ? '\\u062a\\u0634\\u063a\\u064a\\u0644' : '\\u0641\\u062a\\u062d';
        placeholder.innerHTML = [
          '<span style="font-size:0.875rem; font-weight:bold; color:#e2e8f0;">' + title + '</span>',
          '<button type="button" class="lms-reopen-btn" style="background:#0284c7; color:#ffffff; font-weight:bold; font-size:0.8rem; padding:0.5rem 1rem; border-radius:0.65rem; border:none; cursor:pointer; shrink:0;">' +
            btnLabel +
          '</button>'
        ].join('');
        var btn = placeholder.querySelector('.lms-reopen-btn');
        if (btn) {
          btn.onclick = function(e) {
            e.preventDefault();
            e.stopPropagation();
            dispatchOpenViewer(src, title, activityType);
          };
        }
        container.appendChild(placeholder);
      }
    } catch (e) {}
  }

  function scan() {
    var iframes = document.querySelectorAll('iframe');
    for (var i = 0; i < iframes.length; i++) {
      interceptIframe(iframes[i]);
    }
  }
  scan();
  var observer = new MutationObserver(function(mutations) {
    var shouldScan = false;
    for (var m = 0; m < mutations.length; m++) {
      var mut = mutations[m];
      if (mut.type === 'attributes' && mut.target && mut.target.tagName === 'IFRAME') {
        interceptIframe(mut.target);
      } else if (mut.addedNodes && mut.addedNodes.length > 0) {
        shouldScan = true;
      }
    }
    if (shouldScan) scan();
  });
  observer.observe(document.documentElement || document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src']
  });

  // Wrap window.print so legacy callers inside Android WebView route via expo-print PRINT_HTML
  try {
    var originalWindowPrint = typeof window.print === 'function' ? window.print.bind(window) : null;
    window.print = function() {
      try {
        var rnWebView = window.ReactNativeWebView;
        if (!rnWebView || typeof rnWebView.postMessage !== 'function') {
          if (originalWindowPrint) originalWindowPrint();
          return;
        }

        var printableSelectors = [
          '#moe-printable-quiz-paper',
          '#moe-printable-quiz',
          '#moe-printable-lesson-plan',
          '#moe-printable-plan',
          '#moe-printable-class-roster',
          '#moe-printable-roster',
          '#moe-printable-student-cards',
          '#moe-printable-cards',
          '#moe-printable-vouchers-sheet',
          '#moe-printable-vouchers',
          '#moe-printable-inspection-report',
          '#moe-printable-inspection',
          '#printable-flyer'
        ];

        var activeEl = null;
        var allMoe = document.querySelectorAll('[id^="moe-printable"]');
        for (var k = 0; k < allMoe.length; k++) {
          var cand = allMoe[k];
          try {
            var cs = window.getComputedStyle ? window.getComputedStyle(cand) : null;
            if (cs && cs.display !== 'none' && cs.visibility !== 'hidden') {
              activeEl = cand;
              break;
            }
          } catch (errStyle) {}
        }

        if (!activeEl) {
          for (var s = 0; s < printableSelectors.length; s++) {
            var el = document.querySelector(printableSelectors[s]);
            if (el) {
              activeEl = el;
              break;
            }
          }
        }

        if (!activeEl && allMoe.length > 0) {
          activeEl = allMoe[0];
        }

        if (!activeEl) {
          if (originalWindowPrint) originalWindowPrint();
          return;
        }

        var assetBase = (window.__LMS_ASSET_BASE__ || 'https://lms-yemen.com').replace(/\\/+$/, '');
        var resolveAsset = function(rawUrl) {
          if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
          var trimmed = rawUrl.trim();
          if (!trimmed || trimmed.indexOf('data:') === 0 || trimmed.indexOf('blob:') === 0) return trimmed;
          if (trimmed.indexOf('http://') === 0 || trimmed.indexOf('https://') === 0) return trimmed;
          if (trimmed.indexOf('file:///') === 0) {
            var cleanedFile = trimmed.replace(/^file:\\/\\/\\/(?:android_asset\\/web\\/)?/, '');
            return assetBase + '/' + cleanedFile.replace(/^\\/+/, '');
          }
          var cleaned = trimmed.replace(/^\\.\\//, '').replace(/^\\/+/, '');
          return assetBase + '/' + cleaned;
        };

        var clone = activeEl.cloneNode(true);
        if (clone.classList && typeof clone.classList.remove === 'function') {
          clone.classList.remove('hidden');
        }
        if (clone.style) {
          clone.style.display = 'block';
          clone.style.position = 'static';
        }

        var hiddenNodes = clone.querySelectorAll('.no-print, .print\\\\:hidden');
        for (var h = 0; h < hiddenNodes.length; h++) {
          if (hiddenNodes[h] && hiddenNodes[h].parentNode) {
            hiddenNodes[h].parentNode.removeChild(hiddenNodes[h]);
          }
        }

        var imgs = clone.querySelectorAll('img');
        for (var im = 0; im < imgs.length; im++) {
          var rawSrc = imgs[im].getAttribute('src');
          if (rawSrc) {
            imgs[im].setAttribute('src', resolveAsset(rawSrc));
          }
        }

        var styleChunks = [];
        var styleEls = document.querySelectorAll('style');
        for (var st = 0; st < styleEls.length; st++) {
          if (styleEls[st].textContent) styleChunks.push(styleEls[st].textContent);
        }
        try {
          for (var ss = 0; ss < document.styleSheets.length; ss++) {
            try {
              var rules = document.styleSheets[ss].cssRules;
              if (!rules) continue;
              var rTexts = [];
              for (var r = 0; r < rules.length; r++) {
                rTexts.push(rules[r].cssText);
              }
              if (rTexts.length) styleChunks.push(rTexts.join('\\n'));
            } catch (eSheet) {}
          }
        } catch (eSheets) {}

        var rawTitle = String(document.title || 'وثيقة وزارة التربية والتعليم');
        var safeTitle = rawTitle
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');

        var basePrintCss = '@page { size: A4 portrait; margin: 6mm 8mm; } ' +
          'html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; color: #000 !important; direction: rtl; } ' +
          '.no-print, .print\\\\:hidden { display: none !important; } ' +
          '.hidden.print\\\\:block, [id^="moe-printable"] { display: block !important; position: static !important; width: 100% !important; max-width: 100% !important; } ' +
          '* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }';

        var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />' +
          '<title>' + safeTitle + '</title>' +
          '<style>' + styleChunks.join('\\n') + '</style>' +
          '<style>' + basePrintCss + '</style>' +
          '</head><body dir="rtl">' + clone.outerHTML + '</body></html>';

        rnWebView.postMessage(JSON.stringify({
          type: 'PRINT_HTML',
          payload: { html: html, title: rawTitle }
        }));
      } catch (e) {
        if (originalWindowPrint) originalWindowPrint();
      }
    };
  } catch (e) {}
})();
true;
`;

interface UpdateNotice {
  min_version: string;
  latest_version: string;
  force_update: boolean;
  notice_title?: string;
  notice_message?: string;
  store_url?: string;
  release_stage?: string;
  testing_opt_in_url?: string;
}

function MainApp() {
  const webViewRef = useRef<WebView>(null);

  
  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialLoaded, setHasInitialLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);

  // Dynamic status bar and coordination
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [statusBg, setStatusBg] = useState('#0a1628');
  const [updateInfo, setUpdateInfo] = useState<UpdateNotice | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [webViewHealth, setWebViewHealth] = useState<AndroidWebViewHealth | null>(null);
  const [showWebViewUpdateModal, setShowWebViewUpdateModal] = useState(false);
  const webViewUpdateDismissedRef = useRef(false);

  // Native Components State
  const [userRole, setUserRole] = useState<UserRole>('student');
  const [points, setPoints] = useState<number>(0);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOfflineSheetOpen, setIsOfflineSheetOpen] = useState<boolean>(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
  const [isMoreSheetOpen, setIsMoreSheetOpen] = useState<boolean>(false);
  // Auth page must own the full viewport: on /auth the native bottom tabs used to cover the
  // web submit button, so sign-in looked broken on phones.
  const [isAuthRoute, setIsAuthRoute] = useState<boolean>(false);
  const [storageRestoreScript, setStorageRestoreScript] = useState<string>('');
  const [storageReady, setStorageReady] = useState<boolean>(false);
  const [activeDownload, setActiveDownload] = useState<{ unitName: string; percent: number } | null>(null);
  const [activeTabKey, setActiveTabKey] = useState<string>('home');
  const [embeddedViewer, setEmbeddedViewer] = useState<EmbeddedViewerPayload | null>(null);
  const embeddedViewerRef = useRef<EmbeddedViewerPayload | null>(null);
  embeddedViewerRef.current = embeddedViewer;
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);
  const [isClassPlayerLandscape, setIsClassPlayerLandscape] = useState<boolean>(false);
  const isClassPlayerLandscapeRef = useRef<boolean>(false);
  isClassPlayerLandscapeRef.current = isClassPlayerLandscape;
  const coldStartRef = useRef<number>(Date.now());
  const coldStartRecordedRef = useRef<boolean>(false);
  const [showSplashOverlay, setShowSplashOverlay] = useState<boolean>(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashFadingRef = useRef<boolean>(false);
  const webViewNeedsUpdateRef = useRef<boolean>(false);
  const openWebModalCountRef = useRef<number>(0);
  const isCourseLessonViewRef = useRef<boolean>(false);

  const postMessageToWeb = useCallback((type: string, payload?: any) => {
    try {
      const serialized = JSON.stringify({ type, payload });
      webViewRef.current?.injectJavaScript(`
        try {
          window.postMessage(${JSON.stringify(serialized)}, '*');
        } catch (e) {}
        true;
      `);
    } catch {}
  }, []);

  const pushNativeAuthRestore = useCallback(async () => {
    try {
      const [tokens, rememberedAccounts] = await Promise.all([
        nativeAuthStorage.getSessionTokens(),
        nativeAuthStorage.getRememberedAccounts(),
      ]);
      if (tokens || rememberedAccounts.length > 0) {
        postMessageToWeb('NATIVE_AUTH_RESTORE', {
          accessToken: tokens?.accessToken,
          refreshToken: tokens?.refreshToken,
          expiresAt: tokens?.expiresAt,
          userId: tokens?.userId,
          email: tokens?.email,
          rememberedAccounts,
        });
      }
    } catch {}
  }, [postMessageToWeb]);

  const runWebViewHealthCheck = useCallback(async (forceModal = false) => {
    if (Platform.OS !== 'android') return;
    const health = await checkAndroidWebViewHealth();
    webViewNeedsUpdateRef.current = health.needsUpdate;
    setWebViewHealth(health);
    if (health.needsUpdate && (forceModal || !webViewUpdateDismissedRef.current)) {
      setShowWebViewUpdateModal(true);
    } else if (!health.needsUpdate) {
      setShowWebViewUpdateModal(false);
    }
  }, []);

  const dismissSplashSmoothly = useCallback(() => {
    if (splashFadingRef.current) return;
    splashFadingRef.current = true;
    Animated.timing(splashOpacity, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      setShowSplashOverlay(false);
    });
  }, [splashOpacity]);

  // Smooth cold-start animated GIF splash dismissal (350ms min showcase, 1.8s hard cap)
  useEffect(() => {
    const hardCapTimer = setTimeout(dismissSplashSmoothly, 1800);
    return () => clearTimeout(hardCapTimer);
  }, [dismissSplashSmoothly]);

  useEffect(() => {
    if (!hasInitialLoaded) return;
    const elapsed = Date.now() - coldStartRef.current;
    const remaining = Math.max(0, 350 - elapsed);
    const timer = setTimeout(dismissSplashSmoothly, remaining);
    return () => clearTimeout(timer);
  }, [hasInitialLoaded, dismissSplashSmoothly]);

  const dispatchedGoogleAuthKeysRef = useRef<Set<string>>(new Set());
  const renderCrashTimestampsRef = useRef<number[]>([]);

  const dispatchGoogleAuthCodeOnce = useCallback(
    (payload: { code?: string; accessToken?: string; refreshToken?: string }) => {
      const dedupeKey = payload.code || payload.accessToken;
      if (!dedupeKey) return;
      if (dispatchedGoogleAuthKeysRef.current.has(dedupeKey)) {
        return;
      }
      if (dispatchedGoogleAuthKeysRef.current.size > 20) {
        dispatchedGoogleAuthKeysRef.current.clear();
      }
      dispatchedGoogleAuthKeysRef.current.add(dedupeKey);
      postMessageToWeb('NATIVE_GOOGLE_AUTH_CODE', payload);
    },
    [postMessageToWeb]
  );

  // Initialize Native Telemetry, WebView Health Check & Deep-Link Auth Callback
  useEffect(() => {
    nativeTelemetry.init({ apiBaseUrl: APP_URL });
    runWebViewHealthCheck(false);

    const handleDeepLink = (url?: string | null) => {
      if (!url || !url.startsWith('com.lmsyemen.expo://auth-callback')) return;
      const params = extractAuthParamsFromCallbackUrl(url);
      if (params.error) {
        postMessageToWeb('NATIVE_GOOGLE_AUTH_CODE', { error: params.error });
      } else if (params.code || (params.accessToken && params.refreshToken)) {
        dispatchGoogleAuthCodeOnce({
          code: params.code,
          accessToken: params.accessToken,
          refreshToken: params.refreshToken,
        });
      }
    };

    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const linkSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => linkSub.remove();
  }, [dispatchGoogleAuthCodeOnce, postMessageToWeb, runWebViewHealthCheck]);

  // Google Play / YouTube ToS Compliance: Pause WebView media audio when app is backgrounded
  // Also re-check WebView version when returning from Play Store update screen
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        postMessageToWeb('SYNC_FEATURE_CONFIG', { reason: 'app_active' });
        if (webViewNeedsUpdateRef.current) {
          runWebViewHealthCheck(false);
        }
        return;
      }
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        try {
          webViewRef.current?.injectJavaScript(`
            (function() {
              try {
                document.querySelectorAll('video, audio').forEach(function(m) {
                  if (!m.paused) m.pause();
                });
                document.querySelectorAll('iframe').forEach(function(f) {
                  try {
                    f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
                  } catch (e) {}
                });
              } catch (e) {}
            })();
            true;
          `);
          webViewRef.current?.injectJavaScript(COLLECT_STORAGE_SCRIPT);
        } catch {}
      }
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, [postMessageToWeb, runWebViewHealthCheck]);

  // Restore persisted WebView localStorage (Supabase session + saved accounts) BEFORE the shell boots,
  // so a returning user is signed in automatically instead of re-typing credentials.
  useEffect(() => {
    let cancelled = false;
    loadWebStorageSnapshot()
      .then(snapshot => {
        if (cancelled) return;
        setStorageRestoreScript(buildRestoreScript(snapshot));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStorageReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to native offline sync queue & provide Supabase Bearer token for authenticated xAPI/session sync
  useEffect(() => {
    nativeSyncQueue.setAuthTokenProvider(async () => {
      const tokens = await nativeAuthStorage.getSessionTokens();
      return tokens?.accessToken || null;
    });
    const unsubscribe = nativeSyncQueue.subscribe((queue, syncing) => {
      const pending = queue.filter(q => q.status === 'pending' || q.status === 'failed').length;
      setPendingSyncCount(pending);
      setIsSyncing(syncing);
    });
    return () => unsubscribe();
  }, []);

  const lastBackPressTime = useRef<number>(0);

  // 1. Check for In-App Updates from Dynamic Configuration
  useEffect(() => {
    let isMounted = true;
    fetch(`${APP_URL}/api/v1/config/app_update_control`)
      .then(res => res.json())
      .then(json => {
        if (!isMounted || !json.data) return;
        const config: UpdateNotice = json.data;
        if (config.latest_version && isNewerSemver(CURRENT_APP_VERSION, config.latest_version)) {
          setUpdateInfo(config);
          setShowUpdateModal(true);
        }
      })
      .catch(() => {});

    return () => { isMounted = false; };
  }, []);

  // 2. Monitor network connection & sync into WebView offline gate
  useEffect(() => {
    const syncConnectivityToWebView = (connected: boolean) => {
      try {
        webViewRef.current?.injectJavaScript(`
          try {
            window.__LMS_IS_CONNECTED__ = ${connected};
            window.dispatchEvent(new CustomEvent('lms:connectivity-change', { detail: { isConnected: ${connected} } }));
          } catch (e) {}
          true;
        `);
      } catch {}
    };

    const unsubscribe = NetInfo.addEventListener(state => {
      const connected = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      setIsConnected(connected);
      syncConnectivityToWebView(connected);
      if (connected) {
        postMessageToWeb('SYNC_FEATURE_CONFIG', { reason: 'network_restored' });
      }
      if (connected && hasError) {
        handleRetry();
      }
    });
    return () => unsubscribe();
  }, [hasError]);

  const restoreStatusBarAppearance = useCallback(() => {
    try {
      setStatusBarHidden(false, 'none');
      setStatusBarStyle(themeMode === 'dark' ? 'light' : 'dark');
      if (Platform.OS === 'android') {
        setStatusBarTranslucent(true);
        setStatusBarBackgroundColor(statusBg, false);
      }
    } catch {}
  }, [themeMode, statusBg]);

  const closeEmbeddedViewer = useCallback(() => {
    const wasClassroom = embeddedViewerRef.current?.activityType === 'classroom';
    setEmbeddedViewer(null);
    if (wasClassroom) {
      void setNativeScreenOrientation('unspecified', false).finally(() => {
        restoreStatusBarAppearance();
      });
    }
    try {
      webViewRef.current?.injectJavaScript(`
        (function() {
          try {
            var cards = document.querySelectorAll('.lms-mobile-embed-card');
            if (cards.length > 0) {
              var videoClose = document.querySelector('button[title="إغلاق"]');
              if (videoClose) {
                videoClose.click();
                return;
              }
              if (window.location.hash && window.location.hash.indexOf('#activity') !== -1) {
                window.history.back();
              } else {
                var activityClose = document.querySelector('button[title="إغلاق النشاط"]');
                if (activityClose) activityClose.click();
              }
            }
          } catch (e) {}
        })();
        true;
      `);
    } catch {}
  }, [restoreStatusBarAppearance]);

  // 3. Android hardware back button (strict LIFO priority)
  useEffect(() => {
    const onBackPress = () => {
      if (isClassPlayerLandscape) {
        postMessageToWeb('EXIT_CLASSPLAYER', { source: 'android_back' });
        setIsClassPlayerLandscape(false);
        void setNativeScreenOrientation('unspecified', false).finally(() => {
          restoreStatusBarAppearance();
        });
        return true;
      }

      if (embeddedViewer) {
        closeEmbeddedViewer();
        return true;
      }

      if (isMoreSheetOpen) {
        setIsMoreSheetOpen(false);
        return true;
      }

      if (isOfflineSheetOpen) {
        setIsOfflineSheetOpen(false);
        return true;
      }

      if (isDiagnosticsOpen) {
        setIsDiagnosticsOpen(false);
        return true;
      }

      if (showWebViewUpdateModal) {
        webViewUpdateDismissedRef.current = true;
        setShowWebViewUpdateModal(false);
        return true;
      }

      if (showUpdateModal && updateInfo && !updateInfo.force_update) {
        setShowUpdateModal(false);
        return true;
      }

      if (openWebModalCountRef.current > 0 || isCourseLessonViewRef.current) {
        postMessageToWeb('NATIVE_BACK_PRESSED', { timestamp: Date.now() });
        return true;
      }

      if (webViewRef.current && canGoBack) {
        webViewRef.current.goBack();
        return true;
      }

      if (Platform.OS === 'android') {
        const now = Date.now();
        if (now - lastBackPressTime.current < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastBackPressTime.current = now;
        ToastAndroid.show('اضغط مرة أخرى للخروج من التطبيق', ToastAndroid.SHORT);
        return true;
      }

      return false;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [
    canGoBack,
    embeddedViewer,
    closeEmbeddedViewer,
    isClassPlayerLandscape,
    isMoreSheetOpen,
    isOfflineSheetOpen,
    isDiagnosticsOpen,
    showWebViewUpdateModal,
    showUpdateModal,
    updateInfo,
    postMessageToWeb,
    restoreStatusBarAppearance,
  ]);

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
    try {
      setIsAuthRoute(/\/auth(\?|$|\/)/.test(String(navState?.url || '')));
    } catch {}
    setCanGoBack(navState.canGoBack);
  };

  // 4. Web-Mobile Bidirectional Message Handler
  const handleWebMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (!data || !data.type) return;

      switch (data.type) {
        case 'THEME_CHANGE':
          if (data.payload?.theme) {
            setThemeMode(data.payload.theme);
          }
          if (data.payload?.backgroundColor) {
            setStatusBg(data.payload.backgroundColor);
          }
          break;

        case 'USER_PROFILE':
          if (data.payload?.role) {
            const r = data.payload.role;
            if (r === 'teacher' || r === 'parent') {
              setUserRole(r);
            } else {
              setUserRole('student');
            }
          }
          if (typeof data.payload?.points === 'number') {
            setPoints(data.payload.points);
          }
          break;

        case 'POINTS_CHANGE':
          if (typeof data.payload?.points === 'number') {
            setPoints(data.payload.points);
          }
          break;

        case 'QUEUE_OFFLINE_ACTION':
          if (data.payload?.actionType) {
            nativeSyncQueue.enqueue(data.payload.actionType, data.payload.data || data.payload);
          }
          break;

        case 'OPEN_OFFLINE_MANAGER':
          setIsOfflineSheetOpen(true);
          break;

        case 'DOWNLOAD_UNIT_PROGRESS': {
          const st = data.payload?.status;
          if (st === 'error' || st === 'paused_or_interrupted' || st === 'completed') {
            setActiveDownload(null);
          } else {
            setActiveDownload({
              unitName: data.payload?.unitName || 'الوحدة الدراسية',
              percent: data.payload?.percent || 0,
            });
          }
          break;
        }

        case 'DOWNLOAD_UNIT_COMPLETE':
          if (data.payload) {
            nativeOfflineStorage.registerUnit(data.payload);
          }
          setActiveDownload(null);
          break;

        case 'DELETE_UNIT_PAGES_ONLY':
          if (data.payload?.courseSlug && data.payload?.unitCode) {
            nativeOfflineStorage.deletePagesOnly(data.payload.courseSlug, data.payload.unitCode);
          }
          break;

        case 'DELETE_LESSON_OFFLINE':
          if (data.payload?.courseSlug && data.payload?.unitCode) {
            nativeOfflineStorage.deleteUnit(
              data.payload.courseSlug,
              data.payload.unitCode,
              data.payload.lessonCode
            );
          }
          break;

        case 'SYNC_GRADE_COURSES':
          if (data.payload?.grade && Array.isArray(data.payload?.courses)) {
            nativeOfflineStorage.registerGradeCurriculum(data.payload.grade, data.payload.courses);
          }
          break;

        case 'SET_IMMERSIVE_MODE':
          if (typeof data.payload?.isImmersive === 'boolean') {
            setIsImmersiveMode(data.payload.isImmersive);
          }
          break;

        case 'SET_SCREEN_ORIENTATION': {
          const mode =
            data.payload?.mode === 'landscape' || data.payload?.mode === 'portrait'
              ? data.payload.mode
              : 'unspecified';
          const immersive = Boolean(data.payload?.immersive);
          const enteringLandscape = mode === 'landscape';
          setIsClassPlayerLandscape(enteringLandscape);
          if (enteringLandscape) {
            setIsImmersiveMode(true);
          }
          void setNativeScreenOrientation(mode, immersive).finally(() => {
            if (!enteringLandscape && !immersive) {
              restoreStatusBarAppearance();
            }
          });
          break;
        }

        case 'HEADER_VISIBILITY':
          break;

        case 'MODAL_STATE':
          if (typeof data.payload?.openCount === 'number') {
            openWebModalCountRef.current = Math.max(0, data.payload.openCount);
          }
          break;

        case 'COURSE_LESSON_VIEW':
          if (typeof data.payload?.active === 'boolean') {
            isCourseLessonViewRef.current = data.payload.active;
          }
          break;

        case 'NAVIGATION_STATE_CHANGE':
          if (data.payload?.pathname) {
            const p = data.payload.pathname.toLowerCase();
            const search = (data.payload.search || '').toLowerCase();

            if (!p.includes('/course')) {
              isCourseLessonViewRef.current = false;
            }

            // Auto-detect immersive routes (classroom, lessons, quiz studio, exams)
            const isImmersive =
              p.includes('/classroom') ||
              p.includes('/quiz') ||
              p.includes('/exam') ||
              search.includes('tab=quiz-studio') ||
              (p.includes('/course') && p.split('/').filter(Boolean).length > 1);
            setIsImmersiveMode(isImmersive);

            if (p.includes('/teacher-dashboard')) {
              if (search.includes('tab=courses')) setActiveTabKey('courses');
              else if (search.includes('tab=classes') || search.includes('tab=students')) setActiveTabKey('classes');
              else if (search.includes('tab=quiz-studio') || search.includes('tab=exams')) setActiveTabKey('quizzes');
              else if (search.includes('tab=tutoring') || search.includes('tab=bookings')) setActiveTabKey('tutoring');
              else setActiveTabKey('dashboard');
            } else if (p.includes('/course')) {
              setActiveTabKey('courses');
            } else if (p.includes('/deeptutor')) {
              setActiveTabKey('tutor');
            } else if (p.includes('/progress')) {
              setActiveTabKey('progress');
            } else if (p.includes('/setting') || p.includes('/profile')) {
              setActiveTabKey('profile');
            } else if (p.includes('/study-party')) {
              setActiveTabKey('study');
            } else if (p.includes('/voucher')) {
              setActiveTabKey('vouchers');
            } else {
              setActiveTabKey('home');
            }
          }
          break;

        case 'YEMEN_CONSENT_CHANGE':
        case 'PDPL_CONSENT_CHANGE':
          // Logged for native telemetry gatekeeping
          break;

        case 'WEB_ERROR':
          if (data.payload) {
            nativeTelemetry.captureEvent({
              type: 'error',
              name: 'web_client_error',
              level: 'error',
              payload: data.payload,
            });
          }
          break;

        case 'OPEN_EMBEDDED_VIEWER':
          if (data.payload?.url) {
            if (data.payload.activityType === 'classroom') {
              void setNativeScreenOrientation('landscape', true);
            }
            setEmbeddedViewer({
              url: data.payload.url,
              title: data.payload.title || 'مشغل المحتوى السحابي',
              activityType: data.payload.activityType || 'generic',
            });
          }
          break;

        case 'CLOSE_EMBEDDED_VIEWER':
          closeEmbeddedViewer();
          break;

        case 'PRINT_HTML': {
          if (!isTrustedWebMessageOrigin(event?.nativeEvent?.url)) break;
          const html = data.payload?.html;
          if (typeof html !== 'string' || !html.trim()) break;
          if (html.length > 250_000) {
            console.warn('[NativePrint] Large PRINT_HTML payload received:', html.length, 'chars');
          } else {
            console.info('[NativePrint] Dispatching Print.printAsync, html chars:', html.length);
          }
          void (async () => {
            try {
              await Print.printAsync({ html });
            } catch (err) {
              console.warn('[NativePrint] Print.printAsync failed:', err);
              if (Platform.OS === 'android') {
                ToastAndroid.show('تعذر فتح نافذة الطباعة. يرجى المحاولة مرة أخرى.', ToastAndroid.LONG);
              } else {
                Alert.alert('تعذر الطباعة', 'حدث خطأ أثناء تحضير المستند للطباعة.');
              }
            }
          })();
          break;
        }

        case 'OPEN_EXTERNAL_URL':
          if (
            isTrustedWebMessageOrigin(event?.nativeEvent?.url) &&
            typeof data.payload?.url === 'string' &&
            data.payload.url
          ) {
            openExternalUrlSafe(data.payload.url);
          }
          break;

        case 'SYNC_AUTH_SESSION':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url) && data.payload?.accessToken && data.payload?.refreshToken) {
            nativeAuthStorage.saveSessionTokens(data.payload).then(() => {
              try {
                webViewRef.current?.injectJavaScript(COLLECT_STORAGE_SCRIPT);
              } catch {}
              if (isConnected !== false) {
                nativeSyncQueue.flushQueue();
              }
            });
          }
          break;

        case 'CLEAR_AUTH_SESSION':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url)) {
            nativeAuthStorage.clearSessionTokens();
            clearWebStorageSnapshot();
            setStorageRestoreScript('');
            signOutGoogleNative();
          }
          break;

        case 'SAVE_CREDENTIAL':
          if (
            isTrustedWebMessageOrigin(event?.nativeEvent?.url) &&
            data.payload?.identifier &&
            data.payload?.password
          ) {
            saveCredential(String(data.payload.identifier), String(data.payload.password));
          }
          break;

        case 'REQUEST_CREDENTIAL':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url) && data.payload?.identifier) {
            const targetId = String(data.payload.identifier);
            getCredential(targetId).then(cred => {
              postMessageToWeb(
                'NATIVE_CREDENTIAL_RESULT',
                cred ? { ...cred, found: true } : { identifier: targetId, password: '', found: false }
              );
            });
          }
          break;

        case 'CLEAR_CREDENTIALS':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url)) {
            clearAllCredentials();
          }
          break;

        case 'SYNC_REMEMBERED_ACCOUNT':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url) && data.payload?.identifier) {
            nativeAuthStorage.saveRememberedAccount(data.payload);
          }
          break;

        case 'REMOVE_REMEMBERED_ACCOUNT':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url) && data.payload?.identifier) {
            nativeAuthStorage.removeRememberedAccount(data.payload.identifier);
          }
          break;

        case 'LMS_STORAGE_SNAPSHOT':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url) && data.payload?.entries) {
            saveWebStorageSnapshot(data.payload.entries);
          }
          break;

        case 'REQUEST_NATIVE_AUTH_RESTORE':
          if (isTrustedWebMessageOrigin(event?.nativeEvent?.url)) {
            pushNativeAuthRestore();
          }
          break;

        case 'NATIVE_GOOGLE_SIGN_IN':
          if (!isTrustedWebMessageOrigin(event?.nativeEvent?.url)) break;
          signInWithGoogleNative().then(outcome => {
            if (outcome.status === 'success') {
              postMessageToWeb('NATIVE_GOOGLE_AUTH_RESULT', {
                idToken: outcome.idToken,
                email: outcome.email,
                name: outcome.name,
              });
            } else if (outcome.status === 'cancelled') {
              postMessageToWeb('NATIVE_GOOGLE_AUTH_RESULT', { cancelled: true });
            } else if (outcome.status === 'fallback_custom_tab') {
              postMessageToWeb('NATIVE_GOOGLE_AUTH_RESULT', {
                fallbackToCustomTab: true,
                reason: outcome.reason,
              });
            } else {
              postMessageToWeb('NATIVE_GOOGLE_AUTH_RESULT', { error: outcome.message });
            }
          });
          break;

        case 'START_GOOGLE_CUSTOM_TAB': {
          if (!isTrustedWebMessageOrigin(event?.nativeEvent?.url)) break;
          const oauthUrl = typeof data.payload?.url === 'string' ? data.payload.url.trim() : '';
          const configuredSupabaseOrigin = (
            process.env.EXPO_PUBLIC_SUPABASE_URL ||
            process.env.SUPABASE_URL ||
            'https://okpruwomwojoshrbdewg.supabase.co'
          ).replace(/\/+$/, '');
          const isAllowedOAuthHost =
            oauthUrl.startsWith(`${configuredSupabaseOrigin}/auth/`) ||
            /^https:\/\/[a-z0-9-]+\.supabase\.co\/auth\//i.test(oauthUrl) ||
            oauthUrl.startsWith('https://accounts.google.com/');
          if (oauthUrl && isAllowedOAuthHost) {
            openGoogleCustomTabAuth(oauthUrl).then(outcome => {
              if (outcome.status === 'success') {
                dispatchGoogleAuthCodeOnce({
                  code: outcome.code,
                  accessToken: outcome.accessToken,
                  refreshToken: outcome.refreshToken,
                });
              } else if (outcome.status === 'cancelled') {
                postMessageToWeb('NATIVE_GOOGLE_AUTH_CODE', { cancelled: true });
              } else {
                postMessageToWeb('NATIVE_GOOGLE_AUTH_CODE', { error: outcome.message });
              }
            });
          } else {
            postMessageToWeb('NATIVE_GOOGLE_AUTH_CODE', { error: 'رابط المصادقة غير موثوق.' });
          }
          break;
        }

        default:
          break;
      }
    } catch {}
  };

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);
    setLoadProgress(0.1);
    if (Platform.OS === 'android') {
      try {
        const script = `
          (function() {
            if (window.location.protocol === 'file:' && !window.location.pathname.includes('android_asset')) {
              window.location.href = '${LOCAL_ASSET_URI}';
            } else {
              window.location.reload();
            }
          })();
          true;
        `;
        webViewRef.current?.injectJavaScript(script);
      } catch {
        webViewRef.current?.reload();
      }
    } else {
      webViewRef.current?.reload();
    }
  };

  const navigateWebRoute = (route: string) => {
    try {
      const safeRoute = JSON.stringify(route);
      const script = `
        (function() {
          var target = ${safeRoute};
          if (typeof window.__LMS_NAVIGATE__ === 'function') {
            window.__LMS_NAVIGATE__(target);
          } else {
            window.location.hash = target;
          }
        })();
        true;
      `;
      webViewRef.current?.injectJavaScript(script);
    } catch {}
  };

  const handleTabPress = (tab: TabConfig) => {
    setActiveTabKey(tab.key);
    navigateWebRoute(tab.route);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    webViewRef.current?.reload();
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  const openGooglePlayStore = () => {
    const isClosedTesting = updateInfo?.release_stage === 'closed_testing';
    const url =
      (isClosedTesting ? updateInfo?.testing_opt_in_url : undefined) ||
      updateInfo?.store_url ||
      'market://details?id=com.lmsyemen.expo';
    const webFallback =
      (isClosedTesting ? updateInfo?.testing_opt_in_url : undefined) ||
      'https://play.google.com/store/apps/details?id=com.lmsyemen.expo';

    Linking.canOpenURL(url)
      .then(supported => {
        if (supported) {
          Linking.openURL(url);
        } else {
          Linking.openURL(webFallback);
        }
      })
      .catch(() => Linking.openURL(webFallback));
  };

  const resolveInAppLegalRoute = (rawUrl: string): string | null => {
    const lower = rawUrl.toLowerCase();
    if (lower.includes('privacy-policy.html')) return '/privacy-policy';
    if (lower.includes('terms-of-service.html') || lower.includes('/terms.html')) return '/terms';
    if (lower.includes('property.html') || lower.includes('intellectual-property.html')) return '/copyright';
    if (lower.includes('account-deletion.html') || lower.includes('delete-account.html') || lower.includes('data-deletion.html')) {
      return '/account-deletion';
    }
    return null;
  };

  const handleShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    const { url } = request;

    const mappedLegalRoute = resolveInAppLegalRoute(url);
    if (mappedLegalRoute && (url.startsWith('file://') || url.startsWith('https://lms-yemen.com') || url.startsWith('https://lmsyemen.vercel.app'))) {
      navigateWebRoute(mappedLegalRoute);
      return false;
    }

    if (url.startsWith('file:///')) {
      if (url.startsWith('file:///android_asset/web/')) {
        return true;
      }
      // Intercept rogue relative navigation (e.g. file:///courses-v2 or file:///auth)
      let targetRoute = url.replace(/^file:\/\/\/?/, '/');
      if (targetRoute === '/courses' || targetRoute === '/courses/' || (targetRoute.startsWith('/courses/') && !targetRoute.startsWith('/courses-v2'))) {
        targetRoute = '/courses-v2';
      }
      navigateWebRoute(targetRoute);
      return false;
    }

    const decision = shouldRouteOutOfWebView(url, request.isTopFrame);
    if (decision === 'external') {
      openExternalUrlSafe(url);
      return false;
    }
    if (decision === 'block') {
      return false;
    }
    return true;
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: statusBg }]}
      edges={isClassPlayerLandscape ? [] : ['top', 'left', 'right']}
    >
      <StatusBar
        hidden={isClassPlayerLandscape}
        style={themeMode === 'dark' ? 'light' : 'dark'}
        backgroundColor={statusBg}
      />

      {/* 1. Native Header — Hidden on immersive/ClassPlayer pages; height-stable on normal scroll */}
      {!isImmersiveMode && !isClassPlayerLandscape && (
        <NativeHeader
          isConnected={isConnected}
          isSyncing={isSyncing}
          pendingSyncCount={pendingSyncCount}
          points={points}
          onOpenOfflineSheet={() => setIsOfflineSheetOpen(true)}
          onOpenPrivacySettings={() => navigateWebRoute('/settings?tab=privacy')}
          onSyncPress={() => nativeSyncQueue.flushQueue()}
          onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
          onOpenInfo={() => setIsMoreSheetOpen(true)}
        />
      )}

      {/* Main WebView (Red duplicate offline strip removed — NativeHeader shows unified offline pill) */}

      {/* Top Loading Progress Bar */}
      {isLoading && loadProgress > 0 && loadProgress < 1 && (
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBar, { width: `${Math.round(loadProgress * 100)}%` }]} />
        </View>
      )}

      {/* Main WebView */}
      <View style={styles.webviewWrapper}>
        {storageReady && (
        <WebView
          ref={webViewRef}
          source={
            Platform.OS === 'android'
              ? { uri: LOCAL_ASSET_URI }
              : { uri: APP_URL }
          }
          style={styles.webview}
          allowFileAccess={true}
          allowFileAccessFromFileURLs={true}
          allowUniversalAccessFromFileURLs={true}
          originWhitelist={[
            'file://*',
            'https://lms-yemen.com*',
            'https://*.lms-yemen.com*',
            'https://*.supabase.co*',
            'https://accounts.google.com*',
            'https://youtube.com*',
            'https://*.youtube.com*',
            'https://youtube-nocookie.com*',
            'https://player.vimeo.com*',
            'about:blank',
          ]}
          onNavigationStateChange={handleNavigationStateChange}
          onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
          onLoadProgress={({ nativeEvent }) => {
            setLoadProgress(nativeEvent.progress);
            if (nativeEvent.progress >= 0.85) {
              setIsLoading(false);
              setHasInitialLoaded(true);
            }
          }}
          onLoadStart={() => {
            openWebModalCountRef.current = 0;
            isCourseLessonViewRef.current = false;
            setIsLoading(true);
            setLoadProgress(0.15);
          }}
          onLoadEnd={() => {
            setIsLoading(false);
            setLoadProgress(1);
            setHasInitialLoaded(true);
            try {
              const connectedFlag = isConnected !== false;
              webViewRef.current?.injectJavaScript(`
                try {
                  window.__LMS_IS_CONNECTED__ = ${connectedFlag};
                  window.dispatchEvent(new CustomEvent('lms:connectivity-change', { detail: { isConnected: ${connectedFlag} } }));
                } catch (e) {}
                true;
              `);
            } catch {}
            pushNativeAuthRestore();
            try {
              webViewRef.current?.injectJavaScript(COLLECT_STORAGE_SCRIPT);
            } catch {}
            if (!coldStartRecordedRef.current) {
              coldStartRecordedRef.current = true;
              nativeTelemetry.captureEvent({
                type: 'lifecycle',
                name: 'app_cold_start',
                level: 'info',
                payload: {
                  durationMs: Date.now() - coldStartRef.current,
                  targetSdk: 36,
                  platform: Platform.OS,
                },
              });
            }
          }}
          onRenderProcessGone={syntheticEvent => {
            const didCrash = Boolean(syntheticEvent?.nativeEvent?.didCrash);
            const now = Date.now();
            if (didCrash) {
              renderCrashTimestampsRef.current = renderCrashTimestampsRef.current
                .filter(ts => now - ts < 30_000)
                .concat(now);
            }
            const crashBurstCount = didCrash ? renderCrashTimestampsRef.current.length : 0;
            const shouldReload = !didCrash || crashBurstCount <= 2;

            nativeTelemetry.captureEvent({
              type: 'webview',
              name: 'renderer_process_gone',
              level: didCrash ? 'fatal' : 'warning',
              payload: { didCrash, recovering: shouldReload, crashBurstCount },
            });
            if (isClassPlayerLandscapeRef.current) {
              setIsClassPlayerLandscape(false);
              void setNativeScreenOrientation('unspecified', false).finally(() => {
                restoreStatusBarAppearance();
              });
            }
            if (shouldReload) {
              // Gracefully reboot WebView up to 2 times within 30s; avoid infinite crash-reload loops
              setTimeout(() => {
                webViewRef.current?.reload();
              }, didCrash ? 500 : 0);
            } else {
              setIsLoading(false);
              setHasError(true);
            }
          }}
          onError={syntheticEvent => {
            const { nativeEvent } = syntheticEvent;
            const failingUrl = (nativeEvent?.url || '').toLowerCase();
            const isMainIndexFailure = failingUrl.endsWith('index.html') || failingUrl === LOCAL_ASSET_URI.toLowerCase() || failingUrl === APP_URL.toLowerCase();

            nativeTelemetry.captureEvent({
              type: 'webview',
              name: 'webview_error',
              level: isMainIndexFailure ? 'error' : 'warning',
              payload: {
                code: nativeEvent?.code,
                description: nativeEvent?.description,
                failingUrl: nativeEvent?.url,
                isMainIndexFailure,
              },
            });

            // Ignore aborted requests (code -3 net::ERR_ABORTED) and non-main frame resources
            if (nativeEvent?.code === -3 || !isMainIndexFailure) {
              console.warn('[WebView Non-Fatal Error Ignored]', nativeEvent?.description, nativeEvent?.code, nativeEvent?.url);
              return;
            }

            setIsLoading(false);
            setHasError(true);
          }}
          onHttpError={syntheticEvent => {
            const { statusCode, url } = syntheticEvent.nativeEvent;
            const failingUrl = (url || '').toLowerCase();
            const isMainIndexFailure = failingUrl.endsWith('index.html') || failingUrl === LOCAL_ASSET_URI.toLowerCase() || failingUrl === APP_URL.toLowerCase();

            nativeTelemetry.captureEvent({
              type: 'webview',
              name: 'webview_http_error',
              level: statusCode >= 500 ? 'error' : 'warning',
              payload: { statusCode, url, isMainIndexFailure },
            });

            if (statusCode >= 500 && isMainIndexFailure) {
              setHasError(true);
            }
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          androidLayerType="hardware"
          overScrollMode="never"
          setSupportMultipleWindows={false}
          geolocationEnabled={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          startInLoadingState={false}
          allowsBackForwardNavigationGestures={true}
          allowsFullscreenVideo={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="never"
          nestedScrollEnabled={true}
          pullToRefreshEnabled={false}
          cacheEnabled={true}
          cacheMode={isConnected ? 'LOAD_DEFAULT' : 'LOAD_CACHE_ELSE_NETWORK'}
          textZoom={100}
          scalesPageToFit={true}
          applicationNameForUserAgent="LMSYemenApp/1.0"
          injectedJavaScript={INJECTED_COURSEVIEWER_INTERCEPTOR}
          injectedJavaScriptBeforeContentLoaded={storageRestoreScript || undefined}
          onMessage={handleWebMessage}
        />
        )}

        {/* Animated White-Circle Loader Overlay - Cold launch only, smooth fade without splash text clutter */}
        {showSplashOverlay && (
          <Animated.View style={[styles.loadingOverlay, { opacity: splashOpacity }]} pointerEvents="none">
            <Image
              source={require('./assets/splash-anim.gif')}
              style={styles.loadingLogo}
              resizeMode="contain"
            />
          </Animated.View>
        )}

        {/* Error / Offline Screen */}
        {hasError && (
          <ScrollView
            contentContainerStyle={styles.errorContainer}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38bdf8" />
            }
          >
            <View style={styles.errorCard}>
              <Text style={styles.errorIcon}>📡</Text>
              <Text style={styles.errorTitle}>تعذر تحميل المحتوى</Text>
              <Text style={styles.errorSubtitle}>
                يرجى التحقق من اتصالك بالإنترنت، أو يمكنك متابعة استذكار الوحدات الدراسية المحملة مسبقاً.
              </Text>
              <TouchableOpacity style={styles.retryButton} onPress={handleRetry} activeOpacity={0.8}>
                <Text style={styles.retryButtonText}>إعادة المحاولة</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </View>

      {/* 2. Native Animated Bottom Navigation Bar - hidden during immersive learning & exams */}
      {!isImmersiveMode && !isClassPlayerLandscape && !isAuthRoute && (
        <NativeBottomTabs
          role={userRole}
          activeTabKey={activeTabKey}
          onTabPress={handleTabPress}
        />
      )}

      {/* 3. Native Offline Storage Manager Bottom Sheet */}
      <NativeOfflineSheet
        visible={isOfflineSheetOpen}
        onClose={() => setIsOfflineSheetOpen(false)}
        activeDownload={activeDownload}
        onUnitDeleted={(courseSlug, unitCode, lessonCode) => {
          const normSlug = courseSlug.toLowerCase();
          const normUnit = unitCode.toLowerCase();
          const normLesson = lessonCode ? lessonCode.toLowerCase() : '';
          const script = `
            (function() {
              try {
                if ("${normLesson}") {
                  localStorage.removeItem("offline_lesson_${normSlug}_${normUnit}_${normLesson}");
                } else if (typeof window.__LMS_DELETE_UNIT__ === 'function') {
                  window.__LMS_DELETE_UNIT__("${courseSlug}", "${unitCode}");
                } else {
                  localStorage.removeItem("offline_unit_${normSlug}_${normUnit}");
                }
                window.dispatchEvent(new CustomEvent('lms:offline-lesson-deleted', {
                  detail: { courseSlug: "${normSlug}", unitCode: "${normUnit}", lessonCode: "${normLesson}" }
                }));
              } catch(e) {}
            })();
            true;
          `;
          webViewRef.current?.injectJavaScript(script);
        }}
        onPagesDeleted={(courseSlug, unitCode) => {
          const script = `
            (function() {
              if (typeof window.__LMS_DELETE_PAGES_ONLY__ === 'function') {
                window.__LMS_DELETE_PAGES_ONLY__("${courseSlug}", "${unitCode}");
              }
            })();
            true;
          `;
          webViewRef.current?.injectJavaScript(script);
        }}
        onClearAll={() => {
          const script = `
            (function() {
              if (typeof window.__LMS_CLEAR_ALL_OFFLINE__ === 'function') {
                window.__LMS_CLEAR_ALL_OFFLINE__();
              } else {
                try {
                  Object.keys(localStorage).forEach(function(k) {
                    if (k.startsWith("offline_unit_") || k.startsWith("offline_lesson_")) {
                      localStorage.removeItem(k);
                    }
                  });
                  window.dispatchEvent(new CustomEvent('lms:offline-all-cleared'));
                } catch(e) {}
              }
            })();
            true;
          `;
          webViewRef.current?.injectJavaScript(script);
        }}
      />

      {/* 4. Native Rating / Social / Info Sheet (Play-policy compliant review entry point) */}
      <NativeMoreSheet
        visible={isMoreSheetOpen}
        onClose={() => setIsMoreSheetOpen(false)}
        onNavigateRoute={(route) => navigateWebRoute(route)}
        appVersion={CURRENT_APP_VERSION}
        userRole={userRole}
        themeMode={themeMode}
      />

      {/* 5. Native Diagnostics & Telemetry Live Dashboard */}
      <NativeDiagnosticsSheet
        visible={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />

      {/* 5. Native Fullscreen Top-Level Video Viewer Modal */}
      <NativeEmbeddedViewerModal
        viewerData={embeddedViewer}
        onClose={closeEmbeddedViewer}
        isConnected={isConnected}
        onOpenOfflineSheet={() => setIsOfflineSheetOpen(true)}
      />

      {/* Android System WebView Outdated Update Prompt (Google Play Compliant) */}
      {webViewHealth && (
        <Modal
          visible={showWebViewUpdateModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            webViewUpdateDismissedRef.current = true;
            setShowWebViewUpdateModal(false);
          }}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalIcon}>⚙️</Text>
              <Text style={styles.modalTitle}>يرجى تحديث Android System WebView</Text>
              <Text style={styles.modalMessage}>
                {`إصدار محرك عرض الويب الحالي على جهازك (${webViewHealth.versionName || `v${webViewHealth.majorVersion}`}) قديم مقارنة بالحد الموصى به (v${webViewHealth.minRequiredMajor}+). يُنصح بتحديثه مجاناً عبر Google Play لضمان عمل الدروس والمحاكيات وتسجيل الدخول بسلاسة.`}
              </Text>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.updateButton}
                  onPress={() => openWebViewPlayStoreUpdate()}
                >
                  <Text style={styles.updateButtonText}>تحديث Android System WebView من Google Play</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.updateButton, { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155' }]}
                  onPress={() => runWebViewHealthCheck(true)}
                >
                  <Text style={styles.updateButtonText}>إعادة الفحص بعد التحديث</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.laterButton}
                  onPress={() => {
                    webViewUpdateDismissedRef.current = true;
                    setShowWebViewUpdateModal(false);
                  }}
                >
                  <Text style={styles.laterButtonText}>المتابعة على أي حال</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* In-App Update Notice Modal */}
      {updateInfo && (
        <Modal
          visible={showUpdateModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            if (!updateInfo.force_update) setShowUpdateModal(false);
          }}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalIcon}>🚀</Text>
              <Text style={styles.modalTitle}>
                {updateInfo.notice_title || 'تحديث جديد متوفر للتطبيق!'}
              </Text>
              <Text style={styles.modalMessage}>
                {updateInfo.notice_message ||
                  `يتوفر إصدار جديد (${updateInfo.latest_version}) يحتوي على تحسينات في سرعة التصفح وتحديثات المناهج الدراسية.`}
              </Text>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.updateButton} onPress={openGooglePlayStore}>
                  <Text style={styles.updateButtonText}>
                    {updateInfo.release_stage === 'closed_testing'
                      ? 'تحديث نسخة المختبرين عبر Google Play'
                      : 'تحديث الآن عبر Google Play'}
                  </Text>
                </TouchableOpacity>

                {!updateInfo.force_update && (
                  <TouchableOpacity
                    style={styles.laterButton}
                    onPress={() => setShowUpdateModal(false)}
                  >
                    <Text style={styles.laterButtonText}>المتابعة بالإصدار الحالي</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a1628',
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: '#0a1628',
    width: '100%',
    overflow: 'hidden',
    zIndex: 30,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#38bdf8',
  },
  webviewWrapper: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#020617',
  },
  webview: {
    flex: 1,
    backgroundColor: '#020617',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 40,
  },
  loadingLogo: {
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  splashTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  splashSubtitle: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2.5,
    marginTop: 6,
    textAlign: 'center',
  },
  loadingText: {
    marginTop: 16,
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System',
  },
  errorContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 20,
  },
  errorCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 21,
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System',
  },
  retryButton: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 10,
    elevation: 3,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: '#38bdf8',
    alignItems: 'center',
  },
  modalIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalActions: {
    width: '100%',
    gap: 10,
  },
  updateButton: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
  },
  updateButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  laterButton: {
    paddingVertical: 10,
    alignItems: 'center',
    width: '100%',
  },
  laterButtonText: {
    color: '#64748b',
    fontSize: 13,
  },
});
