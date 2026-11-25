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
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import NetInfo from '@react-native-community/netinfo';
import { NativeHeader } from './components/NativeHeader';
import { NativeBottomTabs, type UserRole, type TabConfig } from './components/NativeBottomTabs';
import { NativeOfflineSheet } from './components/NativeOfflineSheet';
import { NativeDiagnosticsSheet } from './components/NativeDiagnosticsSheet';
import { NativeEmbeddedViewerModal, type EmbeddedViewerPayload } from './components/NativeEmbeddedViewerModal';
import { nativeSyncQueue } from './services/nativeSyncQueue';
import { nativeOfflineStorage } from './services/nativeOfflineStorage';
import { nativeTelemetry } from './services/nativeTelemetry';

const APP_URL = 'https://lms-yemen.com';
const LOCAL_ASSET_URI = 'file:///android_asset/web/index.html';
const CURRENT_APP_VERSION = '1.0.3';

const INJECTED_COURSEVIEWER_INTERCEPTOR = `
(function() {
  if (window.__LMS_NATIVE_CONTAINER__) return;
  window.__LMS_NATIVE_CONTAINER__ = true;
  // Seamless Inline CourseViewer Mode:
  // Cloudflare Pages CourseViewer (OpenMAIC Classroom & Printed Pages) renders inline smoothly.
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

  // Native Components State
  const [userRole, setUserRole] = useState<UserRole>('student');
  const [points, setPoints] = useState<number>(0);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOfflineSheetOpen, setIsOfflineSheetOpen] = useState<boolean>(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
  const [activeDownload, setActiveDownload] = useState<{ unitName: string; percent: number } | null>(null);
  const [activeTabKey, setActiveTabKey] = useState<string>('home');
  const [embeddedViewer, setEmbeddedViewer] = useState<EmbeddedViewerPayload | null>(null);
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);
  const coldStartRef = useRef<number>(Date.now());
  const coldStartRecordedRef = useRef<boolean>(false);

  // Initialize Native Telemetry & Crash Monitoring
  useEffect(() => {
    nativeTelemetry.init({ apiBaseUrl: APP_URL });
  }, []);

  // Subscribe to native offline sync queue
  useEffect(() => {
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
        if (config.latest_version && config.latest_version !== CURRENT_APP_VERSION) {
          setUpdateInfo(config);
          setShowUpdateModal(true);
        }
      })
      .catch(() => {});

    return () => { isMounted = false; };
  }, []);

  // 2. Monitor network connection
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const connected = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      setIsConnected(connected);
      if (connected && hasError) {
        handleRetry();
      }
    });
    return () => unsubscribe();
  }, [hasError]);

  // 3. Android hardware back button
  useEffect(() => {
    const onBackPress = () => {
      if (embeddedViewer) {
        setEmbeddedViewer(null);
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
  }, [canGoBack, embeddedViewer]);

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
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

        case 'DOWNLOAD_UNIT_PROGRESS':
          setActiveDownload({
            unitName: data.payload?.unitName || 'الوحدة الدراسية',
            percent: data.payload?.percent || 0,
          });
          break;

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

        case 'NAVIGATION_STATE_CHANGE':
          if (data.payload?.pathname) {
            const p = data.payload.pathname.toLowerCase();
            const search = (data.payload.search || '').toLowerCase();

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
            setEmbeddedViewer({
              url: data.payload.url,
              title: data.payload.title || 'مشغل المحتوى السحابي',
              activityType: data.payload.activityType || 'generic',
            });
          }
          break;

        case 'CLOSE_EMBEDDED_VIEWER':
          setEmbeddedViewer(null);
          break;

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

  const handleTabPress = (tab: TabConfig) => {
    setActiveTabKey(tab.key);
    try {
      const script = `
        (function() {
          if (typeof window.__LMS_NAVIGATE__ === 'function') {
            window.__LMS_NAVIGATE__("${tab.route}");
          } else {
            window.location.hash = "${tab.route}";
          }
        })();
        true;
      `;
      webViewRef.current?.injectJavaScript(script);
    } catch {}
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    webViewRef.current?.reload();
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  const openGooglePlayStore = () => {
    const url = updateInfo?.store_url || 'market://details?id=com.lmsyemen.expo';
    const webFallback = 'https://play.google.com/store/apps/details?id=com.lmsyemen.expo';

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

  const handleShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    const { url } = request;

    if (url.startsWith('file:///')) {
      if (url.startsWith('file:///android_asset/web/')) {
        return true;
      }
      // Intercept rogue relative navigation (e.g. file:///courses-v2 or file:///auth)
      let targetRoute = url.replace(/^file:\/\/\/?/, '/');
      if (targetRoute === '/courses' || targetRoute === '/courses/' || (targetRoute.startsWith('/courses/') && !targetRoute.startsWith('/courses-v2'))) {
        targetRoute = '/courses-v2';
      }
      try {
        const script = `
          (function() {
            if (typeof window.__LMS_NAVIGATE__ === 'function') {
              window.__LMS_NAVIGATE__("${targetRoute}");
            } else {
              window.location.hash = "${targetRoute}";
            }
          })();
          true;
        `;
        webViewRef.current?.injectJavaScript(script);
      } catch {}
      return false;
    }

    if (
      url.startsWith(APP_URL) ||
      url.startsWith('https://lms-yemen.com') ||
      url.startsWith('https://courseviewer.lms-yemen.com') ||
      url.includes('.pages.dev') ||
      url.startsWith('http://localhost') ||
      url.startsWith('http://127.0.0.1')
    ) {
      return true;
    }

    const isSpecialScheme =
      url.startsWith('tel:') ||
      url.startsWith('sms:') ||
      url.startsWith('mailto:') ||
      url.startsWith('whatsapp:') ||
      url.startsWith('tg:') ||
      url.startsWith('intent:') ||
      url.startsWith('market:');

    const isExternalSocial =
      url.includes('wa.me') ||
      url.includes('api.whatsapp.com') ||
      url.includes('t.me') ||
      url.includes('youtube.com') ||
      url.includes('youtu.be');

    if (isSpecialScheme || isExternalSocial) {
      Linking.canOpenURL(url)
        .then(supported => {
          if (supported) {
            Linking.openURL(url);
          } else if (url.includes('wa.me')) {
            Linking.openURL(url);
          }
        })
        .catch(() => {});
      return false;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return false;
    }

    return true;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: statusBg }]} edges={['top', 'left', 'right']}>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} backgroundColor={statusBg} />

      {/* 1. Native Header with Live Connection, Points Chip, and Offline Manager */}
      <NativeHeader
        isConnected={isConnected}
        isSyncing={isSyncing}
        pendingSyncCount={pendingSyncCount}
        points={points}
        onOpenOfflineSheet={() => setIsOfflineSheetOpen(true)}
        onSyncPress={() => nativeSyncQueue.flushQueue()}
        onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
      />

      {/* Offline Alert Strip */}
      {isConnected === false && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>⚠️ لا يتوفر اتصال بالإنترنت (يعمل وضع التصفح غير المتصل)</Text>
        </View>
      )}

      {/* Top Loading Progress Bar */}
      {isLoading && loadProgress > 0 && loadProgress < 1 && (
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBar, { width: `${Math.round(loadProgress * 100)}%` }]} />
        </View>
      )}

      {/* Main WebView */}
      <View style={styles.webviewWrapper}>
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
          originWhitelist={['*']}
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
            setIsLoading(true);
            setLoadProgress(0.15);
          }}
          onLoadEnd={() => {
            setIsLoading(false);
            setLoadProgress(1);
            setHasInitialLoaded(true);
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
            nativeTelemetry.captureEvent({
              type: 'webview',
              name: 'renderer_process_gone',
              level: 'fatal',
              payload: { didCrash, recovering: true },
            });
            // Gracefully reboot WebView to eliminate white screen
            webViewRef.current?.reload();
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
          mixedContentMode="compatibility"
          pullToRefreshEnabled={true}
          cacheEnabled={true}
          cacheMode={isConnected ? 'LOAD_DEFAULT' : 'LOAD_CACHE_ELSE_NETWORK'}
          textZoom={100}
          scalesPageToFit={true}
          applicationNameForUserAgent="LMSYemenApp/1.0"
          injectedJavaScript={INJECTED_COURSEVIEWER_INTERCEPTOR}
          onMessage={handleWebMessage}
        />

        {/* Loading Spinner - Cold launch only, never flickers during runtime */}
        {!hasInitialLoaded && isLoading && loadProgress < 0.25 && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#38bdf8" />
            <Text style={styles.loadingText}>جاري تشغيل المدرسة الرقمية الذكية...</Text>
          </View>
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
      {!isImmersiveMode && (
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
        onUnitDeleted={(courseSlug, unitCode) => {
          const script = `
            (function() {
              if (typeof window.__LMS_DELETE_UNIT__ === 'function') {
                window.__LMS_DELETE_UNIT__("${courseSlug}", "${unitCode}");
              } else {
                try {
                  localStorage.removeItem("offline_unit_${courseSlug.toLowerCase()}_${unitCode.toLowerCase()}");
                } catch(e) {}
              }
            })();
            true;
          `;
          webViewRef.current?.injectJavaScript(script);
        }}
        onPagesDeleted={(courseSlug, unitCode) => {
          const script = `
            (function() {
              if (typeof window.__LMS_DELETE_PAGES_ONLY__ === 'function') {
                window.__LMS_DELETE_PAGES_ONLY__("${courseSlug}", "${unitCode}", 1, 100);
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
                    if (k.startsWith("offline_unit_")) localStorage.removeItem(k);
                  });
                } catch(e) {}
              }
            })();
            true;
          `;
          webViewRef.current?.injectJavaScript(script);
        }}
      />

      {/* 4. Native Diagnostics & Telemetry Live Dashboard */}
      <NativeDiagnosticsSheet
        visible={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />

      {/* 5. Native Fullscreen Top-Level Activity Viewer Modal (OpenMAIC Classroom & Printed Pages) */}
      <NativeEmbeddedViewerModal
        viewerData={embeddedViewer}
        onClose={() => setEmbeddedViewer(null)}
        isConnected={isConnected}
        onOpenOfflineSheet={() => setIsOfflineSheetOpen(true)}
      />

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
                  <Text style={styles.updateButtonText}>تحديث الآن عبر Google Play</Text>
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
  offlineBanner: {
    backgroundColor: '#991b1b',
    paddingVertical: 7,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
    textAlign: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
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
