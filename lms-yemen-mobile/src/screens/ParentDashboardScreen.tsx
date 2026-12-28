import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing } from '../theme/tokens';
import { Chip } from '../components/Chip';

const CHILDREN = [
  { id: 'ahmed', name: 'أحمد — الصف العاشر', mastery: 85, lessons: 12, points: 240, activity: [{ t: 'أكمل درس السرعة', m: 'فيزياء 10 · +15 نقطة' }, { t: 'اختبار قصير في الحركة', m: 'النتيجة 80%' }] },
  { id: 'sara', name: 'سارة — الصف السابع', mastery: 92, lessons: 18, points: 360, activity: [{ t: 'أكملت درس الكسور', m: 'رياضيات 7 · +15 نقطة' }, { t: 'مراجعة البطاقات التعليمية', m: 'علوم 7 · إتقان 95%' }] },
];

export const ParentDashboardScreen: React.FC = () => {
  const [selectedId, setSelectedId] = useState('ahmed');
  const current = CHILDREN.find((c) => c.id === selectedId) || CHILDREN[0];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {CHILDREN.map((c) => (
          <Chip key={c.id} label={c.name} active={c.id === selectedId} onPress={() => setSelectedId(c.id)} />
        ))}
      </ScrollView>

      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>ملخص متابعة {current.name.split('—')[0].trim()}</Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.successLight }]}>{current.mastery}%</Text>
            <Text style={styles.statLabel}>إتقان</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.sky }]}>{current.lessons}</Text>
            <Text style={styles.statLabel}>درس</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.gold }]}>{current.points}</Text>
            <Text style={styles.statLabel}>نقطة</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>النشاط الأخير</Text>
      {current.activity.map((a, i) => (
        <View key={i} style={styles.card}>
          <View style={styles.actIcon}>
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.successLight} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{a.t}</Text>
            <Text style={styles.cardMeta}>{a.m}</Text>
          </View>
        </View>
      ))}

      <Text style={styles.sectionTitle}>الأهداف والمكافآت</Text>
      <View style={styles.goal}>
        <View style={styles.goalTop}>
          <Text style={styles.goalText}>🎯 إنهاء الوحدة الثانية</Text>
          <Text style={styles.goalVal}>70%</Text>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: '70%' }]} /></View>
      </View>
      <View style={styles.goal}>
        <View style={styles.goalTop}>
          <Text style={styles.goalText}>🎁 مكافأة عند إتقان 90%</Text>
          <Text style={[styles.goalVal, { color: colors.gold }]}>قيد التقدم</Text>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: `${current.mastery}%`, backgroundColor: colors.gold }]} /></View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  chipsRow: { gap: 8, marginBottom: spacing.md },
  heroCard: {
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.hero,
    padding: 16,
    ...shadows.hero,
  },
  heroLabel: { color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '800', marginBottom: 12 },
  stats: { flexDirection: 'row', gap: 9 },
  stat: {
    flex: 1,
    backgroundColor: colors.navyAbyss,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700', marginTop: 3 },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  card: {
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
  actIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  cardMeta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 3 },
  goal: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
    gap: 9,
    ...shadows.card,
  },
  goalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalText: { color: colors.text, fontSize: font.sizes.small, fontWeight: '700' },
  goalVal: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  track: { height: 7, borderRadius: radii.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.sky },
});
