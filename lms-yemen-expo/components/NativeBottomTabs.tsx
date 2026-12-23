import React, { useRef, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

export type UserRole = 'student' | 'teacher' | 'parent';

export interface TabConfig {
  key: string;
  label: string;
  icon: string;
  route: string;
  badge?: number;
}

interface NativeBottomTabsProps {
  role: UserRole;
  activeTabKey: string;
  onTabPress: (tab: TabConfig) => void;
}

const ROLE_TABS: Record<UserRole, TabConfig[]> = {
  student: [
    { key: 'home', label: 'الرئيسية', icon: '🏠', route: '/' },
    { key: 'courses', label: 'المناهج', icon: '📚', route: '/courses-v2' },
    { key: 'tutor', label: 'المعلم الذكي', icon: '⚡', route: '/deeptutor' },
    { key: 'progress', label: 'إنجازاتي', icon: '🏆', route: '/progress' },
    { key: 'profile', label: 'حسابي', icon: '👤', route: '/settings' },
  ],
  teacher: [
    { key: 'dashboard', label: 'الرئيسية', icon: '📊', route: '/teacher-dashboard?tab=overview' },
    { key: 'courses', label: 'المقررات', icon: '📚', route: '/teacher-dashboard?tab=courses' },
    { key: 'classes', label: 'الفصول', icon: '🏫', route: '/teacher-dashboard?tab=classes' },
    { key: 'quizzes', label: 'الاختبارات', icon: '📝', route: '/teacher-dashboard?tab=quiz-studio' },
    { key: 'tutoring', label: 'الحجوزات', icon: '📅', route: '/teacher-dashboard?tab=tutoring' },
  ],
  parent: [
    { key: 'overview', label: 'لوحة الأبناء', icon: '👨‍👩‍👧‍👦', route: '/dashboard' },
    { key: 'courses', label: 'المناهج', icon: '📚', route: '/courses-v2' },
    { key: 'study', label: 'جلسة المذاكرة', icon: '👥', route: '/study-party' },
    { key: 'vouchers', label: 'الكوبونات', icon: '🎟️', route: '/vouchers' },
    { key: 'settings', label: 'الإعدادات', icon: '⚙️', route: '/settings' },
  ],
};

const TabItem: React.FC<{
  tab: TabConfig;
  isActive: boolean;
  onPress: () => void;
}> = ({ tab, isActive, onPress }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isActive ? 1.15 : 1.0,
      useNativeDriver: true,
      friction: 5,
      tension: 60,
    }).start();
  }, [isActive]);

  const handlePress = () => {
    try {
      Haptics.selectionAsync();
    } catch {}
    onPress();
  };

  return (
    <TouchableOpacity
      style={styles.tabButton}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={tab.label}
    >
      <Animated.View style={[styles.iconContainer, { transform: [{ scale: scaleAnim }] }]}>
        <Text style={[styles.tabIcon, isActive && styles.tabIconActive]}>
          {tab.icon}
        </Text>
        {tab.badge && tab.badge > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{tab.badge > 99 ? '99+' : tab.badge}</Text>
          </View>
        ) : null}
      </Animated.View>
      <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
        {tab.label}
      </Text>
      {isActive && <View style={styles.activeIndicator} />}
    </TouchableOpacity>
  );
};

export const NativeBottomTabs: React.FC<NativeBottomTabsProps> = ({
  role,
  activeTabKey,
  onTabPress,
}) => {
  const tabs = ROLE_TABS[role] || ROLE_TABS.student;
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 10);

  return (
    <View style={[styles.container, { paddingBottom: bottomPad }]}>
      <View style={styles.tabsWrapper}>
        {tabs.map((tab) => (
          <TabItem
            key={tab.key}
            tab={tab}
            isActive={activeTabKey === tab.key}
            onPress={() => onTabPress(tab)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0a1628',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    paddingTop: 8,
    zIndex: 30,
    elevation: 8,
  },
  tabsWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    position: 'relative',
  },
  iconContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    position: 'relative',
  },
  tabIcon: {
    fontSize: 20,
    opacity: 0.6,
  },
  tabIconActive: {
    opacity: 1,
  },
  tabLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System',
    marginTop: 1,
  },
  tabLabelActive: {
    color: '#38bdf8',
    fontWeight: 'bold',
  },
  activeIndicator: {
    position: 'absolute',
    top: -6,
    width: 24,
    height: 3,
    backgroundColor: '#38bdf8',
    borderRadius: 2,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -7,
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
});
