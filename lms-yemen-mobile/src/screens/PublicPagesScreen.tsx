import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { APP_CONFIG } from '../services/config';

const PAGES = [
  { icon: 'log-in-outline' as const, title: 'تسجيل الدخول', path: '/auth', type: 'auth' },
  { icon: 'share-social-outline' as const, title: 'مشاركة درس', path: '/share', type: 'share' },
  { icon: 'clipboard-outline' as const, title: 'اختبار عام', path: '/quiz', type: 'quiz' },
  { icon: 'person-circle-outline' as const, title: 'ملف معلم عام', path: '/teachers', type: 'teacher' },
  { icon: 'business-outline' as const, title: 'صفحة مدرسة', path: '/school', type: 'school' },
];

export const PublicPagesScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [page, setPage] = useState<string | null>(null);
  const current = PAGES.find((p) => p.type === page);

  if (current) {
    const fullUrl = `${APP_CONFIG.apiBaseUrl}${current.path}`;
    return (
      <View style={styles.root}>
        <ScreenHeader title={current.title} subtitle="رابط عام متاح" onBack={() => setPage(null)} />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.detailCard}>
            <View style={styles.bigIcon}>
              <Ionicons name={current.icon} size={32} color={colors.sky} />
            </View>
            <Text style={styles.detailTitle}>{current.title}</Text>
            <Text style={styles.detailMeta}>متاح على المنصة الرسمية عبر الرابط التالي:</Text>
            <Text style={styles.urlText}>{fullUrl}</Text>
            <TouchableOpacity style={styles.cta} onPress={() => Linking.openURL(fullUrl)} activeOpacity={0.85}>
              <Ionicons name="open-outline" size={18} color={colors.navyDeep} />
              <Text style={styles.ctaText}>فتح في المتصفح</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader title="الصفحات العامة" subtitle="روابط سريعة من lms-yemen.com" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {PAGES.map((p) => (
          <TouchableOpacity key={p.type} style={styles.card} onPress={() => setPage(p.type)} activeOpacity={0.8}>
            <View style={styles.iconWrap}>
              <Ionicons name={p.icon} size={22} color={colors.sky} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{p.title}</Text>
              <Text style={styles.cardSub}>{p.path}</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 10,
    ...shadows.card,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  cardSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  detailCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.hero,
    padding: spacing.xl,
    ...shadows.card,
  },
  bigIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  detailTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800' },
  detailMeta: { color: colors.textDim, fontSize: font.sizes.small, textAlign: 'center', marginTop: 6 },
  urlText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '700', marginTop: 8 },
  cta: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: spacing.lg,
  },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
});
