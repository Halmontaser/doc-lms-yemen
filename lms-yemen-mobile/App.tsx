import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, I18nManager, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AppShell } from './src/components/AppShell';
import { BrandHeader } from './src/components/BrandHeader';
import { TabKey } from './src/components/BottomNav';
import { Sheet } from './src/components/Sheet';
import { colors, font, radii, touch } from './src/theme/tokens';
import { HomeScreen } from './src/screens/HomeScreen';
import { CoursesScreen } from './src/screens/CoursesScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { TeacherHomeScreen } from './src/screens/teacher/TeacherHomeScreen';
import { TeacherClassesScreen } from './src/screens/teacher/TeacherClassesScreen';
import { TeacherPrepScreen } from './src/screens/teacher/TeacherPrepScreen';
import { TeacherQuizzesScreen } from './src/screens/teacher/TeacherQuizzesScreen';
import { TeacherLessonPlanScreen } from './src/screens/teacher/TeacherLessonPlanScreen';
import { TeacherQuizStudioScreen } from './src/screens/teacher/TeacherQuizStudioScreen';
import { TeacherLiveScreen } from './src/screens/teacher/TeacherLiveScreen';
import { TeacherReportsScreen } from './src/screens/teacher/TeacherReportsScreen';
import { PointsFeaturesScreen } from './src/screens/PointsFeaturesScreen';
import { PlatformFeaturesScreen } from './src/screens/PlatformFeaturesScreen';
import { TeachersScreen } from './src/screens/TeachersScreen';
import { BookingsScreen } from './src/screens/BookingsScreen';
import { TeacherReservationsScreen } from './src/screens/TeacherReservationsScreen';
import { SocialScreen } from './src/screens/SocialScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { ParentDashboardScreen } from './src/screens/ParentDashboardScreen';
import { PublicPagesScreen } from './src/screens/PublicPagesScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { CourseDetailScreen } from './src/screens/CourseDetailScreen';
import { LessonScreen } from './src/screens/LessonScreen';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { getSession, signOut as authSignOut, AppSession } from './src/services/authService';
import { configureNotifications, registerPushToken } from './src/services/pushNotificationService';
import { syncFeaturesFromServer } from './src/services/featureService';
import { flushTrackingQueue, getTrackingQueue, recordXApiEvent } from './src/services/trackingService';
import { MOCK_COURSE, LessonActivity } from './src/data/mockCourse';

try {
  I18nManager.allowRTL(true);
  if (!I18nManager.isRTL) {
    I18nManager.forceRTL(true);
  }
} catch {}

type Role = 'student' | 'teacher' | 'parent';
type TeacherStudio = 'lessonplan' | 'quizstudio' | 'live' | 'reports' | null;
type OverlayScreen =
  | null
  | 'points'
  | 'platform'
  | 'teachers'
  | 'bookings'
  | 'teacherReservations'
  | 'social'
  | 'chat'
  | 'public'
  | 'notifications';

interface SheetAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub?: string;
  color?: string;
  onPress: () => void;
}

export default function App() {
  const [role, setRole] = useState<Role>('student');
  const [active, setActive] = useState<TabKey>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string | null>(null);
  const [lessonState, setLessonState] = useState<{ id: string; title: string } | null>(null);
  const [activity, setActivity] = useState<LessonActivity | null>(null);
  const [teacherStudio, setTeacherStudio] = useState<TeacherStudio>(null);
  const [overlay, setOverlay] = useState<OverlayScreen>(null);
  const [session, setSession] = useState<AppSession | null | undefined>(undefined);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [unreadCount] = useState(3);
  const [points] = useState(2450);

  const resetStack = useCallback(() => {
    setSelectedCourseSlug(null);
    setLessonState(null);
    setActivity(null);
    setTeacherStudio(null);
    setOverlay(null);
  }, []);

  const refreshSyncState = useCallback(async () => {
    const q = await getTrackingQueue();
    setPendingSyncCount(q.length);
  }, []);

  const bootstrapSession = useCallback(async (s: AppSession) => {
    setSession(s);
    setRole(s.role);
    setActive(s.role === 'parent' ? 'overview' : 'home');
    if (!s.isDemo) {
      registerPushToken(s.userId).catch(() => {});
      flushTrackingQueue().then(() => refreshSyncState()).catch(() => {});
    }
    syncFeaturesFromServer().catch(() => {});
    refreshSyncState();
  }, [refreshSyncState]);

  useEffect(() => {
    let mounted = true;
    configureNotifications().then(() => {
      getSession().then((s) => {
        if (!mounted) return;
        if (s) {
          bootstrapSession(s);
        } else {
          setSession(null);
        }
      });
    });
    return () => {
      mounted = false;
    };
  }, [bootstrapSession]);

  const handleTabChange = (key: TabKey) => {
    if (key === 'more') {
      setMoreOpen(true);
      return;
    }
    setActive(key);
    resetStack();
  };

  const switchRole = (r: Role) => {
    setRole(r);
    setActive(r === 'parent' ? 'overview' : 'home');
    setMoreOpen(false);
    resetStack();
  };

  const openCourse = (slug: string = 'phy10') => {
    setSelectedCourseSlug(slug);
    recordXApiEvent({
      verb: 'experienced',
      objectId: `course:${slug}`,
      courseSlug: slug,
      connectivityMode: 'online',
      assetSource: 'lms-yemen-mobile',
    }).catch(() => {});
  };

  const openLesson = (lessonId: string, lessonTitle?: string) => {
    let title = lessonTitle || '';
    if (!title) {
      for (const unit of MOCK_COURSE.units) {
        const found = unit.lessons.find((l) => l.id === lessonId);
        if (found) {
          title = found.title;
          break;
        }
      }
    }
    setLessonState({ id: lessonId, title: title || 'درس' });
    recordXApiEvent({
      verb: 'launched',
      objectId: `lesson:${lessonId}`,
      objectName: title || lessonId,
      courseSlug: selectedCourseSlug || 'phy10',
      lessonCode: lessonId,
      connectivityMode: 'online',
      assetSource: 'lms-yemen-mobile',
    }).catch(() => {});
  };

  const openActivity = (act: LessonActivity) => {
    setActivity(act);
    recordXApiEvent({
      verb: 'interacted',
      objectId: `activity:${act.id}`,
      objectName: act.title,
      courseSlug: selectedCourseSlug || 'phy10',
      lessonCode: lessonState?.id,
      activityType: act.type,
      connectivityMode: act.type === 'offline' ? 'offline' : 'online',
      assetSource: 'lms-yemen-mobile',
    }).catch(() => {});
  };

  const handleSignOut = async () => {
    setMoreOpen(false);
    resetStack();
    await authSignOut();
    setSession(null);
  };

  const openOverlay = (next: OverlayScreen) => {
    setMoreOpen(false);
    setOverlay(next);
  };

  // Boot loading
  if (session === undefined) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={styles.loadingRoot}>
          <ActivityIndicator size="large" color={colors.sky} />
          <Text style={styles.loadingText}>جاري تجهيز المدرسة الذكية V2...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  // Auth gate (real unified login + explicit Demo Mode button inside AuthScreen)
  if (!session) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AuthScreen onAuthed={bootstrapSession} />
      </SafeAreaProvider>
    );
  }

  // Teacher studio full-screen routes
  if (role === 'teacher' && teacherStudio === 'lessonplan') {
    return <SafeAreaProvider><StatusBar style="light" /><TeacherLessonPlanScreen onBack={() => setTeacherStudio(null)} /></SafeAreaProvider>;
  }
  if (role === 'teacher' && teacherStudio === 'quizstudio') {
    return <SafeAreaProvider><StatusBar style="light" /><TeacherQuizStudioScreen onBack={() => setTeacherStudio(null)} /></SafeAreaProvider>;
  }
  if (role === 'teacher' && teacherStudio === 'live') {
    return <SafeAreaProvider><StatusBar style="light" /><TeacherLiveScreen onBack={() => setTeacherStudio(null)} /></SafeAreaProvider>;
  }
  if (role === 'teacher' && teacherStudio === 'reports') {
    return <SafeAreaProvider><StatusBar style="light" /><TeacherReportsScreen onBack={() => setTeacherStudio(null)} /></SafeAreaProvider>;
  }

  // Secondary overlays
  if (overlay === 'points') return <SafeAreaProvider><StatusBar style="light" /><PointsFeaturesScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'platform') return <SafeAreaProvider><StatusBar style="light" /><PlatformFeaturesScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'teachers') return <SafeAreaProvider><StatusBar style="light" /><TeachersScreen onBack={() => setOverlay(null)} onBook={() => setOverlay('bookings')} /></SafeAreaProvider>;
  if (overlay === 'bookings') return <SafeAreaProvider><StatusBar style="light" /><BookingsScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'teacherReservations') return <SafeAreaProvider><StatusBar style="light" /><TeacherReservationsScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'social') return <SafeAreaProvider><StatusBar style="light" /><SocialScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'chat') return <SafeAreaProvider><StatusBar style="light" /><ChatScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'public') return <SafeAreaProvider><StatusBar style="light" /><PublicPagesScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;
  if (overlay === 'notifications') return <SafeAreaProvider><StatusBar style="light" /><NotificationsScreen onBack={() => setOverlay(null)} /></SafeAreaProvider>;

  // Course / Lesson / Activity drill-down stack
  if (activity) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <ActivityScreen activity={activity} onBack={() => setActivity(null)} lessonId={lessonState?.id} />
      </SafeAreaProvider>
    );
  }
  if (lessonState) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <LessonScreen
          lessonTitle={lessonState.title}
          onBack={() => setLessonState(null)}
          onOpenActivity={openActivity}
        />
      </SafeAreaProvider>
    );
  }
  if (selectedCourseSlug) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <CourseDetailScreen
          courseSlug={selectedCourseSlug}
          course={MOCK_COURSE}
          onBack={() => setSelectedCourseSlug(null)}
          onOpenLesson={openLesson}
        />
      </SafeAreaProvider>
    );
  }

  const teacherActions: SheetAction[] = [
    { icon: 'document-text-outline', label: 'استوديو خطة الدرس', sub: 'تحضير A4 جاهز', onPress: () => { setMoreOpen(false); setTeacherStudio('lessonplan'); } },
    { icon: 'clipboard-outline', label: 'استوديو الاختبارات', sub: 'بناء ونشر سريع', onPress: () => { setMoreOpen(false); setTeacherStudio('quizstudio'); } },
    { icon: 'radio-outline', label: 'الحصص المباشرة', sub: 'القاعة الافتراضية', onPress: () => { setMoreOpen(false); setTeacherStudio('live'); } },
    { icon: 'bar-chart-outline', label: 'مركز التقارير والنتائج', onPress: () => { setMoreOpen(false); setTeacherStudio('reports'); } },
    { icon: 'calendar-outline', label: 'حجوزات الطلاب', onPress: () => openOverlay('teacherReservations') },
  ];

  const sharedActions: SheetAction[] = [
    { icon: 'people-outline', label: 'دليل المعلمين', onPress: () => openOverlay('teachers') },
    { icon: 'calendar-clear-outline', label: 'حجوزاتي', onPress: () => openOverlay('bookings') },
    { icon: 'chatbubbles-outline', label: 'ملتقى الطلاب', onPress: () => openOverlay('social') },
    { icon: 'mail-outline', label: 'المحادثات', onPress: () => openOverlay('chat') },
    { icon: 'notifications-outline', label: 'الإشعارات والإعلانات', onPress: () => openOverlay('notifications') },
    { icon: 'star-outline', label: 'الميزات والنقاط', color: colors.gold, onPress: () => openOverlay('points') },
    { icon: 'extension-puzzle-outline', label: 'قدرات المنصة', onPress: () => openOverlay('platform') },
    { icon: 'globe-outline', label: 'الصفحات العامة', onPress: () => openOverlay('public') },
    { icon: 'log-out-outline', label: 'تسجيل الخروج', color: colors.danger, onPress: handleSignOut },
  ];

  const sheetItems = role === 'teacher' ? [...teacherActions, ...sharedActions] : sharedActions;

  const roleLabel = role === 'teacher' ? 'وضع المعلم' : role === 'parent' ? 'وضع ولي الأمر' : 'وضع الطالب';
  const headerSubtitle = session.isDemo ? `${roleLabel} · وضع تجريبي` : `${roleLabel} · متصل`;

  let body: React.ReactNode;
  if (role === 'teacher') {
    if (active === 'classes') {
      body = (
        <TeacherClassesScreen
          onOpenLive={() => setTeacherStudio('live')}
          onOpenReports={() => setTeacherStudio('reports')}
        />
      );
    } else if (active === 'prep') body = <TeacherPrepScreen onOpenLessonPlan={() => setTeacherStudio('lessonplan')} />;
    else if (active === 'quizzes') {
      body = (
        <TeacherQuizzesScreen
          onOpenQuizStudio={() => setTeacherStudio('quizstudio')}
          onOpenReports={() => setTeacherStudio('reports')}
        />
      );
    } else {
      body = (
        <TeacherHomeScreen
          onOpenLessonPlan={() => setTeacherStudio('lessonplan')}
          onOpenQuizStudio={() => setTeacherStudio('quizstudio')}
          onOpenLive={() => setTeacherStudio('live')}
          onOpenReports={() => setTeacherStudio('reports')}
          onOpenClasses={() => setActive('classes')}
        />
      );
    }
  } else if (role === 'parent') {
    if (active === 'courses') body = <CoursesScreen onOpenCourse={openCourse} />;
    else if (active === 'profile') {
      body = (
        <ProfileScreen
          session={session}
          pendingSyncCount={pendingSyncCount}
          onSyncNow={() => flushTrackingQueue().then(() => refreshSyncState())}
          onOpenOverlay={openOverlay}
          onSignOut={handleSignOut}
        />
      );
    } else body = <ParentDashboardScreen />;
  } else {
    if (active === 'courses') body = <CoursesScreen onOpenCourse={openCourse} />;
    else if (active === 'progress') body = <ProgressScreen isDemo={session.isDemo} />;
    else if (active === 'profile') {
      body = (
        <ProfileScreen
          session={session}
          pendingSyncCount={pendingSyncCount}
          onSyncNow={() => flushTrackingQueue().then(() => refreshSyncState())}
          onOpenOverlay={openOverlay}
          onSignOut={handleSignOut}
        />
      );
    } else {
      body = (
        <HomeScreen
          userName={session.nameAr}
          isDemo={session.isDemo}
          onOpenCourse={openCourse}
          onNavigateTab={handleTabChange}
          onOpenFeature={(type) => {
            if (type === 'courses') handleTabChange('courses');
            else if (type === 'progress') handleTabChange('progress');
            else if (type === 'teachers') openOverlay('teachers');
            else openCourse('phy10');
          }}
        />
      );
    }
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppShell
        active={active}
        onChange={handleTabChange}
        role={role}
        header={
          <BrandHeader
            greeting={`أهلاً، ${session.nameAr}`}
            subtitle={headerSubtitle}
            points={points}
            unreadCount={unreadCount}
            pendingSyncCount={pendingSyncCount}
            onOpenNotifications={() => openOverlay('notifications')}
            onOpenPoints={() => openOverlay('points')}
          />
        }
      >
        <View style={styles.roleWrap}>
          <View style={styles.roleRow}>
            {([
              { key: 'student', label: 'طالب' },
              { key: 'teacher', label: 'معلم' },
              { key: 'parent', label: 'ولي أمر' },
            ] as const).map((item) => {
              const isSelected = role === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.roleBtn, isSelected && styles.roleBtnActive]}
                  onPress={() => switchRole(item.key)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.roleText, isSelected && styles.roleTextActive]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        {body}
      </AppShell>

      <Sheet visible={moreOpen} title={role === 'teacher' ? 'أدوات المعلم والمزيد' : 'المزيد'} onClose={() => setMoreOpen(false)}>
        <View>
          {sheetItems.map((item) => (
            <TouchableOpacity key={item.label} style={styles.sheetRow} onPress={item.onPress} activeOpacity={0.78}>
              <View style={[styles.sheetIconWrap, item.color === colors.danger && { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }]}>
                <Ionicons name={item.icon} size={19} color={item.color || colors.sky} />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={[styles.sheetRowText, item.color ? { color: item.color } : null]}>{item.label}</Text>
                {item.sub ? <Text style={styles.sheetRowSub}>{item.sub}</Text> : null}
              </View>
              <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      </Sheet>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingRoot: {
    flex: 1,
    backgroundColor: colors.navyDeep,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: {
    color: colors.textSoft,
    fontSize: font.sizes.body,
    fontWeight: '700',
  },
  roleWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  roleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    padding: 4,
  },
  roleBtn: {
    flex: 1,
    minHeight: touch.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  roleBtnActive: {
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
  },
  roleText: {
    color: colors.textDim,
    fontSize: font.sizes.small,
    fontWeight: '700',
  },
  roleTextActive: {
    color: colors.sky,
    fontWeight: '800',
  },
  sheetRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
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
});
