import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { Chip } from '../components/Chip';

const SUBJECTS = ['الكل', 'الفيزياء', 'الكيمياء', 'الرياضيات'];
const TEACHERS = [
  { name: 'أ. سارة الحميري', subject: 'الفيزياء', meta: 'فيزياء · 8 سنوات خبرة · 4.9 ★', price: '$5 / حصة', available: true },
  { name: 'أ. محمد العريقي', subject: 'الكيمياء', meta: 'كيمياء · 6 سنوات خبرة · 4.8 ★', price: '$4 / حصة', available: true },
  { name: 'أ. عبد الله الصلوي', subject: 'الرياضيات', meta: 'رياضيات · 10 سنوات خبرة · 4.9 ★', price: '$5 / حصة', available: false },
];

export const TeachersScreen: React.FC<{ onBack: () => void; onBook: () => void }> = ({ onBack, onBook }) => {
  const [subject, setSubject] = useState('الكل');
  const filtered = TEACHERS.filter((t) => subject === 'الكل' || t.subject === subject);

  return (
    <View style={styles.root}>
      <ScreenHeader title="دليل المعلمين" subtitle="معلمون موثقون للمنهج اليمني" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {SUBJECTS.map((s) => (
            <Chip key={s} label={s} active={subject === s} onPress={() => setSubject(s)} />
          ))}
        </ScrollView>
        {filtered.map((t) => (
          <View key={t.name} style={styles.card}>
            <View style={styles.avatar}>
              <Ionicons name="school" size={24} color={colors.sky} />
            </View>
            <View style={styles.meta}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{t.name}</Text>
                <View style={styles.verifiedPill}>
                  <Ionicons name="checkmark-circle" size={13} color={colors.successLight} />
                  <Text style={styles.verified}>موثق</Text>
                </View>
              </View>
              <Text style={styles.sub}>{t.meta}</Text>
              <View style={styles.priceRow}>
                <Text style={styles.price}>{t.price}</Text>
                <Text style={[styles.avail, { color: t.available ? colors.successLight : colors.textMuted }]}>
                  {t.available ? '● متاح اليوم' : '○ مشغول حالياً'}
                </Text>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity style={styles.cta} onPress={onBook} activeOpacity={0.85}>
                  <Text style={styles.ctaText}>احجز الآن</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.miniBtn} activeOpacity={0.78}>
                  <Text style={styles.miniBtnText}>عرض الملف</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  chipsRow: { gap: 8, marginBottom: spacing.lg },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 11,
    ...shadows.card,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.successSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  verified: { color: colors.successLight, fontSize: font.sizes.micro, fontWeight: '800' },
  sub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  price: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  avail: { fontSize: font.sizes.micro, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  cta: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.gold, borderRadius: radii.control, paddingHorizontal: 16 },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  miniBtn: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.skySoft, borderWidth: 1, borderColor: colors.skyBorder, borderRadius: radii.control, paddingHorizontal: 14 },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
});
