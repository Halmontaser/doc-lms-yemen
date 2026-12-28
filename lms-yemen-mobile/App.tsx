import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, I18nManager, Linking } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { LivePlatformView, LivePlatformHandle } from './src/components/LivePlatformView';
import { BrandHeader } from './src/components/BrandHeader';
import { BottomNav, TabKey } from './src/components/BottomNav';
import { Sheet } from './src/components/Sheet';
import { PointsFeaturesScreen } from './src/screens/PointsFeaturesScreen';
import { CourseDetailScreen } from './src/screens/CourseDetailScreen';
import { colors, font, radii, touch } from './src/theme/tokens';
import { APP_CONFIG } from './src/services/config';
import { configureNotifications } from './src/services/pushNotificationService';
import { syncFeaturesFromServer } from './src/services/featureService';
import { flushTrackingQueue, getTrackingQueue, recordXApiEvent } from './src/services/trackingService';
import { MOCK_COURSE } from './src/data/mockCourse';

try {
  I18nManager.allowRTL(true);
  if (!I18nManager.isRTL) {
    I18nManager.forceRTL(true);
  }
} catch {}

type Role = 'student' | 'teacher' | 'parent';
type NativeModal = null | 'features' | 'liveCourse';

interface SheetAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub?: string;
  color?: string;
  onPress: () => void;
}

const SESSION_KEY = 'lms_mobile_session_v2';

function mapPathToTab(pathname: string, role: Role): TabKey {
  const clean = pathname.toLowerCase();
  if (role === 'teacher') {
    if (clean.includes('tab=classes')) return 'classes';
    if (clean.includes('tab=lesson-planner')) return 'prep';
    if (clean.includes('tab=quiz-studio')) return 'quizzes';
    return 'home';
  }
  if (role === 'parent') {
    if (clean.startsWith('/courses')) return 'courses';
    if (clean.startsWith('/settings') || clean.startsWith('/profile')) return 'profile';
    return 'overview';
  }
  if (clean.startsWith('/courses')) return 'courses';
  if (clean.startsWith('/progress')) return 'progress';
  if (clean.startsWith('/settings') || clean.startsWith('/profile')) return 'profile';
  return 'home';
}

function mapTabToPath(tab: TabKey, role: Role): string {
  if (role === 'teacher') {
    if (tab === 'classes') return '/teacher-dashboard?tab=classes';
    if (tab === 'prep') return '/teacher-dashboard?tab=lesson-planner';
    if (tab === 'quizzes') return '/teacher-dashboard?tab=quiz-studio';
    return '/teacher-dashboard';
  }
  if (role === 'parent') {
    if (tab === 'courses') return '/courses-v2';
    if (tab === 'profile') return '/settings';
    return '/children';
  }
  if (tab === 'courses') return '/courses-v2';
  if (tab === 'progress') return '/progress';
  if (tab === 'profile') return '/settings';
  return '/dashboard';
}

export default function App() {
  const liveRef = useRef<LivePlatformHandle | null>(null);
  const [role, setRole] = useState<Role>('student');
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [userName, setUserName] = useState<string>('المدرسة الذكية V2');
  const [points, setPoints] = useState<number>(0);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [currentPath, setCurrentPath] = useState<string>('/');
  const [immersive, setImmersive] = useState<boolean>(false);
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const [nativeModal, setNativeModal] = useState<NativeModal>(null);
  const [syncLabel, setSyncLabel] = useState<string>('متصل بالمنصة المباشرة');

  const refreshQueueCount = useCallback(async () => {
    const q = await getTrackingQueue();
    setPendingSyncCount(q.length);
  }, []);

  useEffect(() => {
    configureNotifications().catch(() => {});
    syncFeaturesFromServer().catch(() => {});
    refreshQueueCount();

    SecureStore.getItemAsync(SESSION_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.nameAr) setUserName(String(parsed.nameAr));
        if (parsed?.role === 'teacher' || parsed?.role === 'parent' || parsed?.role === 'student') {
          setRole(parsed.role);
        }
      })
      .catch(() => {});
  }, [refreshQueueCount]);

  const navigateLive = useCallback((path: string) => {
    setMoreOpen(false);
    setNativeModal(null);
    liveRef.current?.navigate(path);
  }, []);

  const handleTabChange = useCallback(
    (key: TabKey) => {
      if (key === 'more') {
        setMoreOpen(true);
        return;
      }
      setActiveTab(key);
      navigateLive(mapTabToPath(key, role));
    },
    [navigateLive, role]
  );

  const handleRouteChange = useCallback(
    (pathname: string) => {
      setCurrentPath(pathname);
      setActiveTab(mapPathToTab(pathname, role));
      const isPlayer = pathname.toLowerCase().includes('/classplayer');
      if (isPlayer) setImmersive(true);
      else if (immersive && !pathname.toLowerCase().includes('/classplayer')) setImmersive(false);
    },
    [role, immersive]
  );

  const handleUserProfile = useCallback(
    (profile: { userId?: string; nameAr?: string; email?: string; role?: Role }) => {
      if (profile.nameAr) setUserName(profile.nameAr);
      if (profile.role) setRole(profile.role);
      setSyncLabel(profile.role === 'teacher' ? 'حساب معلم · مباشر' : profile.role === 'parent' ? 'حساب ولي أمر · مباشر' : 'حساب طالب · مباشر');
    },
    []
  );

  const handleAuthSync = useCallback(
    async (payload: { accessToken?: string; refreshToken?: string; user?: any }) => {
      const user = payload?.user;
      const meta = user?.user_metadata || {};
      const nextRole: Role = String(meta.role || role).toLowerCase().includes('teacher')
        ? 'teacher'
        : String(meta.role || role).toLowerCase().includes('parent')
        ? 'parent'
        : 'student';
      const session = {
        userId: user?.id || 'live-user',
        email: user?.email || '',
        role: nextRole,
        nameAr: meta.full_name || meta.name_ar || user?.email || userName,
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        isDemo: false,
      };
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)).catch(() => {});
      setUserName(session.nameAr);
      setRole(nextRole);
      syncFeaturesFromServer().catch(() => {});
      flushTrackingQueue().then(() => refreshQueueCount()).catch(() => {});
    },
    [role, userName, refreshQueueCount]
  );

  const handleAuthClear = useCallback(async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
    setUserName('المدرسة الذكية V2');
    setRole('student');
    setPoints(0);
    setUnreadCount(0);
    setSyncLabel('غير مسجل · وضع الزائر');
  }, []);

  const handleOfflineAction = useCallback(
    async (actionType: string, data: any) => {
      await recordXApiEvent({
        verb: actionType.toLowerCase(),
        objectId: String(data?.object_id || data?.lessonId || data?.id || actionType),
        objectName: data?.title || data?.object_name,
        courseSlug: data?.courseSlug || data?.course_slug,
        lessonCode: data?.lessonCode || data?.lesson_code,
        activityType: data?.activityType || data?.activity_type || actionType,
        connectivityMode: 'online',
        assetSource: 'lms-yemen-mobile-v2',
        scoreScaled: typeof data?.score === 'number' ? data.score : undefined,
        durationSeconds: typeof data?.duration === 'number' ? data.duration : undefined,
      }).catch(() => {});
      refreshQueueCount();
    },
    [refreshQueueCount]
  );

  const handleManualSync = useCallback(async () => {
    setMoreOpen(false);
    await syncFeaturesFromServer().catch(() => {});
    const res = await flushTrackingQueue().catch(() => ({ flushed: 0, remaining: pendingSyncCount, ok: false }));
    setPendingSyncCount(res.remaining);
    setSyncLabel(res.ok ? 'تمت المزامنة الآن' : 'تعذرت المزامنة — محفوظة محلياً');
  }, [pendingSyncCount]);

  if (nativeModal === 'features') {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SafeAreaView style={styles.modalSafe} edges={['top', 'left', 'right', 'bottom']}>
          <PointsFeaturesScreen onBack={() => setNativeModal(null)} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (nativeModal === 'liveCourse') {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SafeAreaView style={styles.modalSafe} edges={['top', 'left', 'right', 'bottom']}>
          <CourseDetailScreen
            courseSlug="phy10"
            course={MOCK_COURSE}
            onBack={() => setNativeModal(null)}
            onOpenLesson={(_id) => {
              setNativeModal(null);
              navigateLive('/courses-v2/phy10');
            }}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const primaryRoutes: SheetAction[] = [
    { icon: 'sparkles-outline', label: 'المعلم الذكي DeepTutor', sub: 'شرح ذكي مرتبط بالمنهج اليمني', color: colors.violet, onPress: () => navigateLive('/deeptutor') },
    { icon: 'flask-outline', label: 'المعامل والمحاكاة', sub: 'تجارب PhET التفاعلية', color: colors.successLight, onPress: () => navigateLive('/simulators') },
    { icon: 'timer-outline', label: 'غرف المذاكرة الجماعية', sub: 'مؤقت بومودورو وغرف التركيز', onPress: () => navigateLive('/study-party') },
    { icon: 'chatbubbles-outline', label: 'ملتقى الطلاب', sub: 'مشاركة الملخصات والأسئلة', onPress: () => navigateLive('/social') },
    { icon: 'mail-outline', label: 'المحادثات وجهات الاتصال', sub: 'تواصل مباشر مع المعلمين والطلاب', onPress: () => navigateLive('/chat') },
    { icon: 'people-outline', label: 'دليل المعلمين', sub: 'معلمون موثقون للمنهج', onPress: () => navigateLive('/teachers') },
    { icon: 'calendar-outline', label: 'حجوزاتي ومواعيدي', sub: 'إدارة جلسات التقوية', onPress: () => navigateLive('/my-bookings') },
  ];

  const workspaceRoutes: SheetAction[] = [
    { icon: 'school-outline', label: 'لوحة المعلم', sub: 'الفصول، التحضير، الاختبارات، التقارير', color: colors.sky, onPress: () => navigateLive('/teacher-dashboard') },
    { icon: 'people-circle-outline', label: 'لوحة ولي الأمر', sub: 'متابعة الأبناء والأهداف والتقارير', onPress: () => navigateLive('/children') },
    { icon: 'card-outline', label: 'الاشتراكات والنقاط', sub: 'باقات المنصة واقتصاد النقاط', color: colors.gold, onPress: () => navigateLive('/subscriptions') },
    { icon: 'notifications-outline', label: 'الإشعارات والإعلانات', onPress: () => navigateLive('/notifications') },
  ];

  const nativeTools: SheetAction[] = [
    { icon: 'extension-puzzle-outline', label: 'حالة الميزات المتزامنة', sub: 'عرض حي من /api/features/resolved', onPress: () => { setMoreOpen(false); setNativeModal('features'); } },
    { icon: 'library-outline', label: 'عرض منهج فيزياء 10 (أصلي)', sub: 'بيانات حية من API مع حفظ أوفلاين', onPress: () => { setMoreOpen(false); setNativeModal('liveCourse'); } },
    { icon: 'cloud-upload-outline', label: 'مزامنة الأنشطة (xAPI)', sub: pendingSyncCount > 0 ? `${pendingSyncCount} نشاط بانتظار الإرسال` : 'كل الأنشطة متزامنة', color: pendingSyncCount > 0 ? colors.gold : colors.successLight, onPress: handleManualSync },
    { icon: 'refresh-outline', label: 'إعادة تحميل الصفحة', onPress: () => { setMoreOpen(false); liveRef.current?.reload(); } },
    { icon: 'open-outline', label: 'فتح في المتصفح الخارجي', onPress: () => { setMoreOpen(false); Linking.openURL(`${APP_CONFIG.apiBaseUrl}${currentPath}`).catch(() => {}); } },
  ];

  const isAuthScreen = currentPath.startsWith('/auth') || currentPath.startsWith('/login');
  const showChrome = !immersive && !isAuthScreen;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={showChrome ? ['top', 'left', 'right', 'bottom'] : ['left', 'right']}>
        {showChrome ? (
          <BrandHeader
            greeting={userName}
            subtitle={syncLabel}
            points={points}
            unreadCount={unreadCount}
            pendingSyncCount={pendingSyncCount}
            onOpenNotifications={() => navigateLive('/notifications')}
            onOpenPoints={() => navigateLive('/subscriptions')}
          />
        ) : null}

        <View style={styles.webWrap}>
          <LivePlatformView
            ref={liveRef}
            initialPath="/dashboard"
            onRouteChange={handleRouteChange}
            onUserProfile={handleUserProfile}
            onPointsChange={setPoints}
            onNotificationCount={setUnreadCount}
            onImmersiveChange={setImmersive}
            onOfflineAction={handleOfflineAction}
            onAuthSync={handleAuthSync}
            onAuthClear={handleAuthClear}
            onOpenNativeCourses={() => setNativeModal('liveCourse')}
          />
        </View>

        {showChrome ? (
          <View style={styles.navBarWrap}>
            <BottomNav active={activeTab} onChange={handleTabChange} role={role} />
          </View>
        ) : null}
      </SafeAreaView>

      <Sheet visible={moreOpen} title="جميع ميزات المدرسة الذكية V2" onClose={() => setMoreOpen(false)}>
        <Text style={styles.groupLabel}>أدوات التعلم والتفاعل</Text>
        {primaryRoutes.map((item) => (
          <TouchableOpacity key={item.label} style={styles.sheetRow} onPress={item.onPress} activeOpacity={0.78}>
            <View style={styles.sheetIconWrap}>
              <Ionicons name={item.icon} size={19} color={item.color || colors.sky} />
            </View>
            <View style={styles.sheetTextWrap}>
              <Text style={styles.sheetRowText}>{item.label}</Text>
              {item.sub ? <Text style={styles.sheetRowSub}>{item.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ))}

        <Text style={styles.groupLabel}>مساحات الأدوار والإدارة</Text>
        {workspaceRoutes.map((item) => (
          <TouchableOpacity key={item.label} style={styles.sheetRow} onPress={item.onPress} activeOpacity={0.78}>
            <View style={styles.sheetIconWrap}>
              <Ionicons name={item.icon} size={19} color={item.color || colors.sky} />
            </View>
            <View style={styles.sheetTextWrap}>
              <Text style={styles.sheetRowText}>{item.label}</Text>
              {item.sub ? <Text style={styles.sheetRowSub}>{item.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ))}

        <Text style={styles.groupLabel}>أدوات التطبيق الموازي ({APP_CONFIG.version})</Text>
        {nativeTools.map((item) => (
          <TouchableOpacity key={item.label} style={styles.sheetRow} onPress={item.onPress} activeOpacity={0.78}>
            <View style={styles.sheetIconWrap}>
              <Ionicons name={item.icon} size={19} color={item.color || colors.sky} />
            </View>
            <View style={styles.sheetTextWrap}>
              <Text style={styles.sheetRowText}>{item.label}</Text>
              {item.sub ? <Text style={styles.sheetRowSub}>{item.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ))}

        <Text style={styles.footerInfo}>
          يعمل {APP_CONFIG.packageId} بالتوازي مع {APP_CONFIG.parallelExpoPackageId} · متصل بـ {APP_CONFIG.apiBaseUrl}
        </Text>
      </Sheet>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navyAbyss },
  modalSafe: { flex: 1, backgroundColor: colors.navyDeep },
  webWrap: { flex: 1, backgroundColor: colors.navyDeep },
  navBarWrap: {
    backgroundColor: colors.navyAbyss,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  groupLabel: {
    color: colors.sky,
    fontSize: font.sizes.micro,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetRow: {
    minHeight: touch.min + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 7,
  },
  sheetIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTextWrap: { flex: 1, minWidth: 0 },
  sheetRowText: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  sheetRowSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 1 },
  footerInfo: {
    color: colors.textMuted,
    fontSize: font.sizes.micro,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
  },
});
