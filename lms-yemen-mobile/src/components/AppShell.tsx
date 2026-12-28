import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/tokens';
import { BottomNav, TabKey } from './BottomNav';

export const AppShell: React.FC<{
  active: TabKey;
  onChange: (key: TabKey) => void;
  role?: 'student' | 'teacher' | 'parent';
  header?: React.ReactNode;
  children: React.ReactNode;
}> = ({ active, onChange, role = 'student', header, children }) => (
  <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
    {header}
    <View style={styles.content}>
      <View style={styles.glowOrbTop} pointerEvents="none" />
      <View style={styles.glowOrbBottom} pointerEvents="none" />
      {children}
    </View>
    <View style={styles.navWrap}>
      <BottomNav active={active} onChange={onChange} role={role} />
    </View>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navyAbyss },
  content: { flex: 1, backgroundColor: colors.navyDeep, position: 'relative', overflow: 'hidden' },
  glowOrbTop: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(14, 165, 233, 0.09)',
  },
  glowOrbBottom: {
    position: 'absolute',
    bottom: -100,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(251, 191, 36, 0.05)',
  },
  navWrap: { position: 'absolute', left: 12, right: 12, bottom: 12 },
});
