import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, font, radii, shadows } from '../theme/tokens';

export type TabKey = 'home' | 'courses' | 'progress' | 'profile' | 'classes' | 'prep' | 'quizzes' | 'more' | 'overview';

interface TabItem {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const STUDENT_TABS: TabItem[] = [
  { key: 'home', label: 'اليوم', icon: 'home-outline', activeIcon: 'home' },
  { key: 'courses', label: 'المناهج', icon: 'library-outline', activeIcon: 'library' },
  { key: 'progress', label: 'إنجازاتي', icon: 'trophy-outline', activeIcon: 'trophy' },
  { key: 'profile', label: 'حسابي', icon: 'person-outline', activeIcon: 'person' },
  { key: 'more', label: 'المزيد', icon: 'grid-outline', activeIcon: 'grid' },
];

const PARENT_TABS: TabItem[] = [
  { key: 'overview', label: 'الأبناء', icon: 'people-outline', activeIcon: 'people' },
  { key: 'courses', label: 'المناهج', icon: 'library-outline', activeIcon: 'library' },
  { key: 'profile', label: 'حسابي', icon: 'settings-outline', activeIcon: 'settings' },
  { key: 'more', label: 'المزيد', icon: 'grid-outline', activeIcon: 'grid' },
];

const TEACHER_TABS: TabItem[] = [
  { key: 'home', label: 'الرئيسية', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'classes', label: 'الفصول', icon: 'school-outline', activeIcon: 'school' },
  { key: 'prep', label: 'التحضير', icon: 'document-text-outline', activeIcon: 'document-text' },
  { key: 'quizzes', label: 'الاختبارات', icon: 'clipboard-outline', activeIcon: 'clipboard' },
  { key: 'more', label: 'المزيد', icon: 'ellipsis-horizontal-outline', activeIcon: 'ellipsis-horizontal' },
];

export const BottomNav: React.FC<{
  active: TabKey;
  onChange: (key: TabKey) => void;
  role?: 'student' | 'teacher' | 'parent';
}> = ({ active, onChange, role = 'student' }) => {
  const tabs = role === 'teacher' ? TEACHER_TABS : role === 'parent' ? PARENT_TABS : STUDENT_TABS;
  return (
    <View style={styles.container} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.item}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(tab.key);
            }}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
          >
            {isActive ? <View style={styles.indicator} /> : null}
            <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
              <Ionicons name={isActive ? tab.activeIcon : tab.icon} size={20} color={isActive ? colors.sky : colors.textDim} />
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(6, 24, 52, 0.96)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.hero,
    paddingVertical: 7,
    paddingHorizontal: 6,
    ...shadows.nav,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    minHeight: 54,
    paddingVertical: 2,
  },
  indicator: {
    position: 'absolute',
    top: -7,
    width: 24,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.sky,
  },
  iconWrap: {
    width: 42,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  iconWrapActive: {
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
  },
  label: {
    fontSize: font.sizes.micro,
    color: colors.textDim,
    fontWeight: '700',
    marginTop: 2,
  },
  labelActive: {
    color: colors.sky,
    fontWeight: '800',
  },
});
