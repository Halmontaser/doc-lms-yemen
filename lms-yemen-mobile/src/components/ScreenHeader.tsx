import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, touch } from '../theme/tokens';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({ title, subtitle, onBack, rightAction }) => (
  <View style={styles.header}>
    <TouchableOpacity
      style={styles.backBtn}
      onPress={onBack}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel="رجوع"
    >
      <Ionicons name="chevron-forward" size={22} color={colors.text} />
    </TouchableOpacity>
    <View style={styles.titleWrap}>
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
    </View>
    <View style={styles.rightSlot}>{rightAction || <View style={styles.spacer} />}</View>
  </View>
);

const styles = StyleSheet.create({
  header: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.navyAbyss,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: font.sizes.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: colors.textDim,
    fontSize: font.sizes.micro,
    fontWeight: '600',
    marginTop: 1,
    textAlign: 'center',
  },
  rightSlot: {
    minWidth: touch.min,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  spacer: {
    width: touch.min,
    height: touch.min,
  },
});
