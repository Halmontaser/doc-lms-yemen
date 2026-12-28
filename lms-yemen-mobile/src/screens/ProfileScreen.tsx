import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { AppSession } from '../services/authService';
import { APP_CONFIG } from '../services/config';

interface ProfileScreenProps {
  session?: AppSession;
  pendingSyncCount?: number;
  onSyncNow?: () => Promise<void>;
  onOpenOverlay?: (name: 'points' | 'platform' | 'teachers' | 'bookings' | 'notifications' | 'public') => void;
  onSignOut?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  session,
  pendingSyncCount = 0,
  onSyncNow,
  onOpenOverlay,
  onSignOut,
}) => {
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    if (!onSyncNow || syncing) return;
    setSyncing(true);
    await onSyncNow().catch(() => {});
    setSyncing(false);
  };

  const roleText =
    session?.role === 'teacher' ? 'معلم' : session?.role === 'parent' ? 'ولي أمر' : 'طالب';

  const rows: { icon: keyof typeof Ionicons.glyphMap; label: string; sub: string; onPress?: () => void }[] = [
    { icon: 'star-outline', label: 'الميزات والنقاط', sub: 'رصيد النقاط وقواعد الكسب والإنفاق', onPress: () => onOpenOverlay?.('points') },
    { icon: 'extension-puzzle-outline', label: 'قدرات المنصة', sub: 'حالة الميزات المتزامنة والجاهزية', onPress: () => onOpenOverlay?.('platform') },
    { icon: 'people-outline', label: 'دليل المعلمين', sub: 'ابحث واحجز حصصك الخاصة', onPress: () => onOpenOverlay?.('teachers') },
    { icon: 'calendar-outline', label: 'حجوزاتي ومواعيدي', sub: 'متابعة الحصص القادمة وإعادة الجدولة', onPress: () => onOpenOverlay?.('bookings') },
    { icon: 'notifications-outline', label: 'التنبيهات والإعلانات', sub: 'مركز الإشعارات الفورية', onPress: () => onOpenOverlay?.('notifications') },
    { icon: 'globe-outline', label: 'الصفحات العامة', sub: 'روابط المشاركة والدخول العام', onPress: () => onOpenOverlay?.('public') },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Ionicons name={session?.role === 'teacher' ? 'school' : session?.role === 'parent' ? 'people' : 'person'} size={28} color={colors.sky} />
        </View>
        <View style={styles.profileMeta}>
          <Text style={styles.name}>{session?.nameAr || 'أحمد محمد'}</Text>
          <Text style={styles.sub}>{session?.identifier || session?.email || 'student@lms-yemen.com'}</Text>
          <View style={styles.badgesRow}>
            <View style={styles.rolePill}><Text style={styles.rolePillText}>{roleText}</Text></View>
            {session?.isDemo ? (
              <View style={[styles.rolePill, { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder }]}>
                <Text style={[styles.rolePillText, { color: colors.gold }]}>وضع تجريبي</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.syncCard}>
        <View style={styles.syncMeta}>
          <Ionicons name="cloud-upload-outline" size={20} color={pendingSyncCount > 0 ? colors.gold : colors.successLight} />
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>مزامنة التقدم (xAPI)</Text>
            <Text style={styles.syncSub}>
              {pendingSyncCount > 0 ? `${pendingSyncCount} نشاط بانتظار الإرسال` : 'كل الأنشطة متزامنة مع الخادم'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.syncBtn} onPress={handleSync} disabled={syncing} activeOpacity={0.8}>
          {syncing ? <ActivityIndicator size="small" color={colors.navyDeep} /> : <Text style={styles.syncBtnText}>مزامنة</Text>}
        </TouchableOpacity>
      </View>

      <View style={styles.list}>
        {rows.map((r) => (
          <TouchableOpacity key={r.label} style={styles.row} activeOpacity={0.78} onPress={r.onPress}>
            <View style={styles.rowIcon}>
              <Ionicons name={r.icon} size={19} color={colors.sky} />
            </View>
            <View style={styles.rowTextWrap}>
              <Text style={styles.rowLabel}>{r.label}</Text>
              <Text style={styles.rowSub}>{r.sub}</Text>
            </View>
            <Ionicons name="chevron-back" size={17} color={colors.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.metaCard}>
        <Text style={styles.metaTitle}>معلومات التطبيق الموازي</Text>
        <Text style={styles.metaText}>الإصدار: {APP_CONFIG.nameAr} ({APP_CONFIG.version})</Text>
        <Text style={styles.metaText}>الحزمة: {APP_CONFIG.packageId}</Text>
        <Text style={styles.metaText}>يعمل بالتوازي مع: {APP_CONFIG.parallelExpoPackageId}</Text>
      </View>

      {onSignOut ? (
        <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut} activeOpacity={0.82}>
          <Ionicons name="log-out-outline" size={19} color={colors.danger} />
          <Text style={styles.signOutText}>تسجيل الخروج</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.hero,
    padding: 18,
    ...shadows.hero,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: { flex: 1, minWidth: 0 },
  name: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800' },
  sub: { color: colors.textSoft, fontSize: font.sizes.micro, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  rolePill: {
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  rolePillText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginTop: spacing.md,
    ...shadows.card,
  },
  syncMeta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  syncTitle: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  syncSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  syncBtn: {
    minHeight: touch.min - 4,
    minWidth: 74,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 12,
  },
  syncBtnText: { color: colors.navyDeep, fontSize: font.sizes.micro, fontWeight: '800' },
  list: { marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 9,
    minHeight: 58,
    ...shadows.card,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: { flex: 1, minWidth: 0 },
  rowLabel: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  rowSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  metaCard: {
    backgroundColor: colors.navyAbyss,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    padding: 13,
    marginTop: spacing.sm,
    gap: 3,
  },
  metaTitle: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800', marginBottom: 2 },
  metaText: { color: colors.textMuted, fontSize: font.sizes.micro, fontWeight: '600' },
  signOutBtn: {
    minHeight: touch.min + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radii.control,
    marginTop: spacing.md,
  },
  signOutText: { color: colors.danger, fontSize: font.sizes.small, fontWeight: '800' },
});
