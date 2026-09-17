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
  Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import NetInfo from '@react-native-community/netinfo';

const APP_URL = 'https://lms-yemen.com';

function MainApp() {
  const webViewRef = useRef<WebView>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);

  const lastBackPressTime = useRef<number>(0);

  // Monitor network connection
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const connected = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      setIsConnected(connected);
      if (connected && hasError) {
        // Auto reload if connection recovers
        handleRetry();
      }
    });
    return () => unsubscribe();
  }, [hasError]);

  // Handle Android hardware back button
  useEffect(() => {
    const onBackPress = () => {
      if (webViewRef.current && canGoBack) {
        webViewRef.current.goBack();
        return true; // handled internally in WebView
      }

      // If at root page on Android, confirm with double press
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
  }, [canGoBack]);

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
  };

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);
    setLoadProgress(0.1);
    webViewRef.current?.reload();
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    webViewRef.current?.reload();
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  // Intercept special schemes and external links (WhatsApp, Phone, Email, External URLs)
  const handleShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    const { url } = request;

    // Allow internal platform URLs
    if (url.startsWith(APP_URL) || url.startsWith('https://lms-yemen.com') || url.startsWith('http://localhost')) {
      return true;
    }

    // Intercept phone calls, SMS, WhatsApp, Email, Market, Telegram links
    const isSpecialScheme =
      url.startsWith('tel:') ||
      url.startsWith('sms:') ||
      url.startsWith('mailto:') ||
      url.startsWith('whatsapp:') ||
      url.startsWith('tg:') ||
      url.startsWith('intent:');

    const isExternalSocial =
      url.includes('wa.me') ||
      url.includes('api.whatsapp.com') ||
      url.includes('t.me') ||
      url.includes('youtube.com') ||
      url.includes('youtu.be');

    if (isSpecialScheme || isExternalSocial) {
      Linking.canOpenURL(url)
        .then((supported) => {
          if (supported) {
            Linking.openURL(url);
          } else if (url.includes('wa.me')) {
            Linking.openURL(url);
          }
        })
        .catch((err) => console.log('Error opening external URL:', err));
      return false;
    }

    // For other HTTP/HTTPS external links (e.g. references, external portals)
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return false;
    }

    return true;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar style="light" backgroundColor="#0a1628" />

      {/* Offline Alert Strip */}
      {isConnected === false && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>⚠️ لا يتوفر اتصال بالإنترنت حالياً</Text>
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
          source={{ uri: APP_URL }}
          style={styles.webview}
          onNavigationStateChange={handleNavigationStateChange}
          onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
          onLoadProgress={({ nativeEvent }) => {
            setLoadProgress(nativeEvent.progress);
            if (nativeEvent.progress >= 0.9) {
              setIsLoading(false);
            }
          }}
          onLoadStart={() => {
            setIsLoading(true);
            setLoadProgress(0.15);
          }}
          onLoadEnd={() => {
            setIsLoading(false);
            setLoadProgress(1);
          }}
          onError={() => {
            setIsLoading(false);
            setHasError(true);
          }}
          onHttpError={(syntheticEvent) => {
            const { statusCode } = syntheticEvent.nativeEvent;
            if (statusCode >= 500) {
              setHasError(true);
            }
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          databaseEnabled={true}
          startInLoadingState={false}
          allowsBackForwardNavigationGestures={true}
          allowsFullscreenVideo={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="compatibility"
          pullToRefreshEnabled={true}
          cacheEnabled={true}
          cacheMode={isConnected ? "LOAD_DEFAULT" : "LOAD_CACHE_ELSE_NETWORK"}
          textZoom={100}
          scalesPageToFit={true}
          applicationNameForUserAgent="LMSYemenApp/1.0"
        />

        {/* Loading Spinner */}
        {isLoading && loadProgress < 0.25 && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#38bdf8" />
            <Text style={styles.loadingText}>جاري تحميل المدرسة الرقمية الذكية...</Text>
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
              <Text style={styles.errorTitle}>تعذر تحميل الصفحة</Text>
              <Text style={styles.errorSubtitle}>
                يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً
              </Text>
              <TouchableOpacity style={styles.retryButton} onPress={handleRetry} activeOpacity={0.8}>
                <Text style={styles.retryButtonText}>إعادة المحاولة</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </View>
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
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  errorSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System',
  },
  retryButton: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 10,
    elevation: 3,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
});
