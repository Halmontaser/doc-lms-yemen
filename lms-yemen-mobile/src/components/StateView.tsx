import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, spacing, touch } from '../theme/tokens';

export const StatusBanner: React.FC<{
  tone: 'offline' | 'demo' | 'success' | 'info';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ tone, message, actionLabel, onAction }) => {
  const palette =
    tone === 'offline'
      ? { bg: colors.goldSoft, border: colors.goldBorder, color: colors.gold, icon: 'cloud-offline-outline' as const }
      : tone === 'success'
      ? { bg: colors.successSoft, border: colors.successBorder, color: colors.successLight, icon: 'checkmark-circle-outline' as const }
      : tone === 'demo'
      ? { bg: colors.skySoft, border: colors.skyBorder, color: colors.sky, icon: 'flask-outline' as const }
      : { bg: colors.surface, border: colors.borderStrong, color: colors.textSoft, icon: 'information-circle-outline' as const };

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Ionicons name={palette.icon} size={18} color={palette.color} />
      <Text style={[styles.bannerText, { color: palette.color }]}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity style={[styles.bannerBtn, { borderColor: palette.border }]} onPress={onAction} activeOpacity={0.75}>
          <Text style={[styles.bannerBtnText, { color: palette.color }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <Animated.View key={i} style={[styles.skeletonCard, { opacity }]}>
          <View style={styles.skeletonIcon} />
          <View style={styles.skeletonBody}>
            <View style={[styles.skeletonLine, { width: '68%' }]} />
            <View style={[styles.skeletonLine, { width: '44%', height: 10, marginTop: 8 }]} />
            <View style={[styles.skeletonLine, { width: '100%', height: 6, marginTop: 10 }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
};

export const EmptyState: React.FC<{
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'search-outline', title, description, actionLabel, onAction }) => (
  <View style={styles.stateCard}>
    <View style={styles.stateIconWrap}>
      <Ionicons name={icon} size={28} color={colors.sky} />
    </View>
    <Text style={styles.stateTitle}>{title}</Text>
    <Text style={styles.stateDesc}>{description}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity style={styles.stateCta} onPress={onAction} activeOpacity={0.85}>
        <Text style={styles.stateCtaText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'تعذر تحميل البيانات', message, onRetry }) => (
  <View style={[styles.stateCard, { borderColor: colors.dangerBorder, backgroundColor: colors.dangerSoft }]}>
    <View style={[styles.stateIconWrap, { backgroundColor: 'rgba(244,63,94,0.18)', borderColor: colors.dangerBorder }]}>
      <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
    </View>
    <Text style={styles.stateTitle}>{title}</Text>
    <Text style={styles.stateDesc}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.85}>
        <Ionicons name="refresh" size={16} color={colors.navyDeep} />
        <Text style={styles.stateCtaText}>إعادة المحاولة</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: spacing.md,
  },
  bannerText: {
    flex: 1,
    fontSize: font.sizes.micro,
    fontWeight: '700',
    lineHeight: 18,
  },
  bannerBtn: {
    minHeight: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bannerBtnText: {
    fontSize: font.sizes.micro,
    fontWeight: '800',
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
  },
  skeletonIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.surfaceElevated,
  },
  skeletonBody: {
    flex: 1,
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
  },
  stateCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: spacing.xl,
    marginVertical: spacing.md,
  },
  stateIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  stateTitle: {
    color: colors.text,
    fontSize: font.sizes.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateDesc: {
    color: colors.textDim,
    fontSize: font.sizes.small,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 6,
  },
  stateCta: {
    minHeight: touch.min,
    justifyContent: 'center',
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: spacing.lg,
  },
  retryBtn: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: spacing.lg,
  },
  stateCtaText: {
    color: colors.navyDeep,
    fontSize: font.sizes.small,
    fontWeight: '800',
  },
});
