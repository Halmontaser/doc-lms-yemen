import React, { useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { WebViewNavigation } from 'react-native-webview';
import * as Haptics from 'expo-haptics';

export interface EmbeddedViewerPayload {
  url: string;
  title: string;
  activityType?: 'classroom' | 'printed-pages' | 'html' | 'generic';
}

interface NativeEmbeddedViewerModalProps {
  viewerData: EmbeddedViewerPayload | null;
  onClose: () => void;
  isConnected?: boolean | null;
  onOpenOfflineSheet?: () => void;
}

/**
 * NativeEmbeddedViewerModal
 * Dedicated full-screen top-level WebView container for Cloudflare Pages activities
 * (OpenMAIC Classroom, Printed Pages, Cloudflare HTML lessons).
 * 
 * By rendering as a top-level document inside its own native WebView,
 * it completely avoids iframe CSP frame-ancestors violations on Android,
 * provides full hardware acceleration, sound, gestures, and native back navigation.
 */
export const NativeEmbeddedViewerModal: React.FC<NativeEmbeddedViewerModalProps> = ({
  viewerData,
  onClose,
  isConnected = true,
  onOpenOfflineSheet,
}) => {
  const webViewRef = useRef<WebView>(null);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const [canGoBack, setCanGoBack] = useState<boolean>(false);

  if (!viewerData) return null;

  const handleClose = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    onClose();
  };

  const handleRequestClose = () => {
    if (canGoBack && webViewRef.current) {
      webViewRef.current.goBack();
    } else {
      handleClose();
    }
  };

  const handleReload = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setHasError(false);
    setIsLoading(true);
    webViewRef.current?.reload();
  };

  const handleNavStateChange = (navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
  };

  const handleShouldStartLoadWithRequest = (request: { url: string }) => {
    const { url } = request;
    if (
      url.startsWith('https://courseviewer.lms-yemen.com') ||
      url.includes('.pages.dev') ||
      url.includes('r2.dev') ||
      url.startsWith('blob:') ||
      url.startsWith('data:') ||
      url.startsWith('file:') ||
      url.startsWith('about:')
    ) {
      return true;
    }
    if (url.startsWith('tel:') || url.startsWith('whatsapp:') || url.startsWith('mailto:')) {
      Linking.canOpenURL(url).then(supported => {
        if (supported) Linking.openURL(url);
      });
      return false;
    }
    return false;
  };

  const getActivityBadge = () => {
    switch (viewerData.activityType) {
      case 'classroom':
        return '🎓 قاعة افتراضية';
      case 'printed-pages':
        return '📖 صفحات مطبوعة';
      case 'html':
        return '💻 درس تفاعلي';
      default:
        return '⚡ مشغل سحابي';
    }
  };

  return (
    <Modal
      visible={Boolean(viewerData)}
      animationType="slide"
      onRequestClose={handleRequestClose}
      presentationStyle="fullScreen"
      statusBarTranslucent={false}
    >
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        {/* Native Floating Header */}
        <View style={styles.header}>
          {/* Right Action (RTL: Close / Back) */}
          <View style={styles.navButtonsGroup}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="إغلاق المشغل والعودة للدرس"
            >
              <Text style={styles.closeIcon}>✕</Text>
              <Text style={styles.closeText}>إغلاق</Text>
            </TouchableOpacity>

            {canGoBack && (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => webViewRef.current?.goBack()}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="الرجوع للصفحة السابقة"
              >
                <Text style={styles.actionIcon}>←</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Center Title and Origin Subtitle */}
          <View style={styles.titleContainer}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText} numberOfLines={1}>
                {viewerData.title}
              </Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>{getActivityBadge()}</Text>
              </View>
            </View>
            <Text style={styles.subtitleText} numberOfLines={1}>
              courseviewer.lms-yemen.com
            </Text>
          </View>

          {/* Left Actions (Offline Mgr & Reload) */}
          <View style={styles.actionsGroup}>
            {onOpenOfflineSheet && (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={onOpenOfflineSheet}
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityLabel="إدارة التحميل والمحتوى غير المتصل"
              >
                <Text style={styles.actionIcon}>📦</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={handleReload}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="إعادة التحميل"
            >
              <Text style={styles.actionIcon}>↻</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Top Slim Progress Bar */}
        {isLoading && loadProgress > 0 && loadProgress < 1 && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressBar, { width: `${Math.round(loadProgress * 100)}%` }]} />
          </View>
        )}

        {/* Dedicated Top-Level WebView Container */}
        <View style={styles.webviewWrapper}>
          <WebView
            ref={webViewRef}
            source={{ uri: viewerData.url }}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowFileAccess={true}
            allowFileAccessFromFileURLs={true}
            allowUniversalAccessFromFileURLs={true}
            allowsFullscreenVideo={true}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
            mixedContentMode="compatibility"
            originWhitelist={['*']}
            cacheEnabled={true}
            cacheMode={Platform.OS === 'android' ? (isConnected ? 'LOAD_DEFAULT' : 'LOAD_CACHE_ELSE_NETWORK') : undefined}
            androidLayerType="hardware"
            overScrollMode="never"
            startInLoadingState={false}
            onNavigationStateChange={handleNavStateChange}
            onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
            onLoadProgress={({ nativeEvent }) => {
              setLoadProgress(nativeEvent.progress);
              if (nativeEvent.progress >= 0.85) {
                setIsLoading(false);
              }
            }}
            onLoadStart={() => {
              setIsLoading(true);
              setHasError(false);
            }}
            onLoadEnd={() => {
              setIsLoading(false);
              setLoadProgress(1);
            }}
            onError={(e) => {
              // Ignore aborted subframe requests
              if (e.nativeEvent.code === -3) return;
              const isMainDoc = !e.nativeEvent.url || e.nativeEvent.url === viewerData.url;
              if (isMainDoc) {
                setIsLoading(false);
                setHasError(true);
              }
            }}
            onHttpError={(e) => {
              const isMainDoc = !e.nativeEvent.url || e.nativeEvent.url === viewerData.url;
              if (e.nativeEvent.statusCode >= 500 && isMainDoc) {
                setHasError(true);
              }
            }}
          />

          {/* Loading Indicator Overlay */}
          {isLoading && loadProgress < 0.25 && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#38bdf8" />
              <Text style={styles.loadingText}>جاري تحميل المشغل السحابي الذكي...</Text>
            </View>
          )}

          {/* Error / Offline Screen */}
          {hasError && (
            <View style={styles.errorOverlay}>
              <Text style={styles.errorIcon}>📡</Text>
              <Text style={styles.errorTitle}>تعذر تحميل المشغل السحابي</Text>
              <Text style={styles.errorDesc}>
                يرجى التحقق من اتصال الإنترنت، أو يمكنك إعادة المحاولة لاحقاً بعد تحميل الوحدة للاستخدام دون اتصال.
              </Text>
              <View style={styles.errorActions}>
                <TouchableOpacity style={styles.retryButton} onPress={handleReload} activeOpacity={0.8}>
                  <Text style={styles.retryButtonText}>إعادة المحاولة</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  header: {
    height: 52,
    backgroundColor: '#0a1628',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  navButtonsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  closeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  closeIcon: {
    fontSize: 14,
    color: '#e2e8f0',
    fontWeight: 'bold',
  },
  closeText: {
    fontSize: 12,
    color: '#e2e8f0',
    fontWeight: '600',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
  },
  badgePill: {
    backgroundColor: '#0369a1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    color: '#e0f2fe',
    fontSize: 10,
    fontWeight: '700',
  },
  titleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f8fafc',
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 1,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 32,
    height: 32,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    fontSize: 15,
    color: '#38bdf8',
    fontWeight: 'bold',
  },
  progressTrack: {
    height: 3,
    backgroundColor: '#0a1628',
    width: '100%',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#38bdf8',
  },
  webviewWrapper: {
    flex: 1,
    backgroundColor: '#020617',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#020617',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    zIndex: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 20,
  },
  errorIcon: {
    fontSize: 44,
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorDesc: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    maxWidth: 320,
  },
  errorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  retryButton: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
