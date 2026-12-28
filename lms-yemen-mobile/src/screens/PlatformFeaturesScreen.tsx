import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { PLATFORM_ICONS } from '../theme/icons';

const CAPABILITIES = [
  { key: 'features', status: 'مفعّلة', color: colors.successLight },
  { key: 'lock', status: 'مفعّلة', color: colors.successLight },
  { key: 'tracking', status: 'مفعّلة · xAPI', color: colors.successLight },
  { key: 'enrollment', status: 'مفعّلة', color: colors.successLight },
  { key: 'progress', status: 'مفعّلة', color: colors.successLight },
  { key: 'notifications', status: '3 غير مقروءة', color: colors.sky },
  { key: 'announcements', status: 'مفعّلة', color: colors.successLight },
] as const;

const NOTIFICATIONS = [
  { icon: '🔔', title: 'تم تصحيح اختبار الفيزياء', sub: 'منذ 5 دقائق', unread: true },
  { icon: '📢', title: 'إعلان: جدول المراجعة النهائية', sub: 'منذ ساعة', unread: true },
  { icon: '🏆', title: 'حصلت على 100 نقطة', sub: 'منذ ساعتين', unread: true },
  { icon: '📝', title: 'تذكير: غداً اختبار الوحدة الثالثة', sub: 'أمس', unread: false },
];

export const PlatformFeaturesScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [tab, setTab] = useState<'features' | 'notifications'>('features');
  return (
    <View style={styles.root}>
      <ScreenHeader title="قدرات المنصة" subtitle="مزامنة مدير الميزات و xAPI" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.tabs}>
          <TouchableOpacity style={[styles.tab, tab === 'features' && styles.tabActive]} onPress={() => setTab('features')}>
            <Text style={[styles.tabText, tab === 'features' && styles.tabTextActive]}>الميزات والجاهزية</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tab, tab === 'notifications' && styles.tabActive]} onPress={() => setTab('notifications')}>
            <Text style={[styles.tabText, tab === 'notifications' && styles.tabTextActive]}>الإشعارات والإعلانات</Text>
          </TouchableOpacity>
        </View>
        {tab === 'features' ? (
          <View>
            {CAPABILITIES.map((cap) => {
              const icon = PLATFORM_ICONS[cap.key as keyof typeof PLATFORM_ICONS];
              return (
                <View key={cap.key} style={styles.capRow}>
                  <Text style={styles.capIcon}>{icon.emoji}</Text>
                  <View style={styles.capMeta}>
                    <Text style={styles.capName}>{icon.labelAr}</Text>
                    <Text style={styles.capSub}>متزامنة مع واجهة LMS Yemen</Text>
                  </View>
                  <Text style={[styles.capStatus, { color: cap.color }]}>{cap.status}</Text>
                </View>
              );
            })}
            <Text style={styles.sectionTitle}>قفل وإخفاء الأنشطة</Text>
            <View style={styles.infoCard}>
              <Text style={styles.infoText}>
                كل نشاط يحمل حقلين: locked لإظهار القفل ومنع الفتح، وhidden لإخفائه نهائياً من شاشة الدرس عبر مدير الميزات.
              </Text>
            </View>
          </View>
        ) : (
          <View>
            {NOTIFICATIONS.map((n, i) => (
              <View key={i} style={[styles.notifRow, n.unread && styles.notifUnread]}>
                <Text style={styles.notifIcon}>{n.icon}</Text>
                <View style={styles.notifMeta}>
                  <Text style={styles.notifTitle}>{n.title}</Text>
                  <Text style={styles.notifSub}>{n.sub}</Text>
                </View>
                {n.unread ? <View style={styles.dot} /> : null}
              </View>
            ))}
            <Text style={styles.sectionTitle}>الإعلانات</Text>
            <View style={styles.announce}>
              <Text style={styles.announceIcon}>📢</Text>
              <Text style={styles.announceText}>جدول المراجعة النهائية متاح الآن — تبدأ اختبارات الوحدة الثالثة الأحد القادم.</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  tabs: { flexDirection: 'row', gap: 9, marginBottom: spacing.lg },
  tab: {
    flex: 1,
    minHeight: touch.min,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    paddingHorizontal: 10,
  },
  tabActive: { backgroundColor: colors.skySoft, borderColor: colors.skyBorder },
  tabText: { color: colors.textDim, fontSize: font.sizes.small, fontWeight: '700', textAlign: 'center' },
  tabTextActive: { color: colors.sky, fontWeight: '800' },
  capRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 9,
    ...shadows.card,
  },
  capIcon: { fontSize: 22 },
  capMeta: { flex: 1, minWidth: 0 },
  capName: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  capSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  capStatus: { fontSize: font.sizes.micro, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', marginTop: spacing.lg, marginBottom: spacing.sm },
  infoCard: {
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    padding: 13,
  },
  infoText: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 22 },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 9,
  },
  notifUnread: { borderColor: colors.skyBorder, backgroundColor: 'rgba(14,165,233,0.10)' },
  notifIcon: { fontSize: 20 },
  notifMeta: { flex: 1, minWidth: 0 },
  notifTitle: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  notifSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sky },
  announce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.control,
    padding: 14,
  },
  announceIcon: { fontSize: 22 },
  announceText: { flex: 1, color: colors.gold, fontSize: font.sizes.small, fontWeight: '700', lineHeight: 22 },
});
