import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';

const DATA = [
  { icon: 'checkmark-done-circle-outline' as const, tint: colors.successSoft, color: colors.successLight, title: 'تم تصحيح اختبار الفيزياء', sub: 'منذ 5 دقائق', unread: true },
  { icon: 'megaphone-outline' as const, tint: colors.goldSoft, color: colors.gold, title: 'إعلان: جدول المراجعة النهائية', sub: 'منذ ساعة', unread: true },
  { icon: 'trophy-outline' as const, tint: colors.skySoft, color: colors.sky, title: 'حصلت على +100 نقطة إنجاز', sub: 'منذ ساعتين', unread: true },
  { icon: 'calendar-outline' as const, tint: colors.violetSoft, color: colors.violet, title: 'تذكير: غداً اختبار الوحدة الثالثة', sub: 'أمس', unread: false },
];

export const NotificationsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [read, setRead] = useState<Set<number>>(new Set());
  const markAll = () => setRead(new Set(DATA.map((_, i) => i)));
  const unreadCount = DATA.filter((n, i) => n.unread && !read.has(i)).length;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="الإشعارات والإعلانات"
        subtitle={unreadCount > 0 ? `${unreadCount} غير مقروءة` : 'كل الإشعارات مقروءة'}
        onBack={onBack}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.markAll} onPress={markAll} activeOpacity={0.8}>
          <Ionicons name="checkmark-done" size={18} color={colors.sky} />
          <Text style={styles.markAllText}>تحديد الكل كمقروء</Text>
        </TouchableOpacity>
        {DATA.map((n, i) => {
          const isUnread = n.unread && !read.has(i);
          return (
            <TouchableOpacity
              key={i}
              style={[styles.row, isUnread && styles.rowUnread]}
              activeOpacity={0.8}
              onPress={() => setRead((prev) => new Set(prev).add(i))}
            >
              <View style={[styles.iconWrap, { backgroundColor: n.tint }]}>
                <Ionicons name={n.icon} size={20} color={n.color} />
              </View>
              <View style={styles.meta}>
                <Text style={styles.title}>{n.title}</Text>
                <Text style={styles.sub}>{n.sub}</Text>
              </View>
              {isUnread ? <View style={styles.dot} /> : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  markAll: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    marginBottom: spacing.md,
  },
  markAllText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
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
    ...shadows.card,
  },
  rowUnread: { borderColor: colors.skyBorder, backgroundColor: 'rgba(14,165,233,0.10)' },
  iconWrap: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, minWidth: 0 },
  title: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  sub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 3 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sky },
});
