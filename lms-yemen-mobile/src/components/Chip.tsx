import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, font, radii, touch } from '../theme/tokens';

export const Chip: React.FC<{ label: string; active?: boolean; onPress?: () => void }> = ({ label, active = false, onPress }) => (
  <TouchableOpacity
    style={[styles.chip, active && styles.chipActive]}
    onPress={() => {
      Haptics.selectionAsync().catch(() => {});
      onPress?.();
    }}
    activeOpacity={0.75}
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
  >
    <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  chip: {
    minHeight: touch.min,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: {
    backgroundColor: colors.skySoft,
    borderColor: colors.skyBorder,
  },
  label: { fontSize: font.sizes.small, color: colors.textDim, fontWeight: '700' },
  labelActive: { color: colors.sky, fontWeight: '800' },
});
