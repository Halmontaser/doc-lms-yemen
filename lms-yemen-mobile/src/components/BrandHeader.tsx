import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, touch } from '../theme/tokens';

interface BrandHeaderProps {
  greeting: string;
  subtitle: string;
  points?: number;
  unreadCount?: number;
  isOffline?: boolean;
  pendingSyncCount?: number;
  onOpenNotifications: () => void;
  onOpenPoints: () => void;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  greeting,
  subtitle,
  points = 2450,
  unreadCount = 0,
  isOffline = false,
  pendingSyncCount = 0,
  onOpenNotifications,
  onOpenPoints,
}) => (
  <View style={styles.bar}>
    <View style={styles.brand}>
      <View style={styles.logoWrap}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} resizeMode="cover" />
        <View style={[styles.statusDot, { backgroundColor: isOffline ? colors.gold : colors.successLight }]} />
      </View>
      <View style={styles.greetWrap}>
        <Text style={styles.greeting} numberOfLines={1}>{greeting}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {isOffline ? 'وضع بدون إنترنت' : pendingSyncCount > 0 ? `${pendingSyncCount} نشاط بانتظار المزامنة` : subtitle}
        </Text>
      </View>
    </View>
    <View style={styles.actions}>
      <TouchableOpacity
        style={styles.pointsChip}
        onPress={onOpenPoints}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`رصيد النقاط ${points}`}
      >
        <Ionicons name="star" size={14} color={colors.gold} />
        <Text style={styles.pointsText}>{points.toLocaleString('en-US')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.bellBtn}
        onPress={onOpenNotifications}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="الإشعارات"
      >
        <Ionicons name="notifications-outline" size={20} color={colors.text} />
        {unreadCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View> : null}
      </TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: colors.navyAbyss,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  brand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  logoWrap: {
    width: 40,
    height: 40,
    position: 'relative',
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.skyBorder,
  },
  statusDot: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.navyAbyss,
  },
  greetWrap: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    color: colors.text,
    fontSize: font.sizes.body,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textDim,
    fontSize: font.sizes.micro,
    fontWeight: '600',
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pointsChip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
  },
  pointsText: {
    color: colors.gold,
    fontSize: font.sizes.micro,
    fontWeight: '800',
  },
  bellBtn: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
});
