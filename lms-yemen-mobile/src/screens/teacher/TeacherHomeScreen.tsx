import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';

export const TeacherHomeScreen: React.FC<{
  onOpenLessonPlan?: () => void;
  onOpenQuizStudio?: () => void;
  onOpenClasses?: () => void;
  onOpenLive?: () => void;
  onOpenReports?: () => void;
}> = ({ onOpenLessonPlan, onOpenQuizStudio, onOpenClasses, onOpenLive, onOpenReports }) => (
  <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.session}>
      <View style={styles.kicker}>
        <View style={styles.liveDot} />
        <Text style={styles.kickerText}>حصة اليوم</Text>
      </View>
      <Text style={styles.sessionTitle}>فيزياء 10 — قوانين الحركة</Text>
      <Text style={styles.sessionBody}>الصف العاشر (أ) · 12:30 ظهراً · 28 طالباً · القاعة الافتراضية جاهزة</Text>
      <TouchableOpacity style={styles.cta} activeOpacity={0.85} onPress={onOpenLive}>
        <Ionicons name="play" size={16} color={colors.navyDeep} />
        <Text style={styles.ctaText}>بدء الحصة الآن</Text>
      </TouchableOpacity>
    </View>

    <View style={styles.quickRow}>
      {[
        { icon: 'document-text-outline' as const, label: 'تحضير', color: colors.sky, bg: colors.skySoft, action: onOpenLessonPlan },
        { icon: 'clipboard-outline' as const, label: 'اختبار', color: colors.gold, bg: colors.goldSoft, action: onOpenQuizStudio },
        { icon: 'school-outline' as const, label: 'فصولي', color: colors.successLight, bg: colors.successSoft, action: onOpenClasses },
        { icon: 'radio-outline' as const, label: 'بث مباشر', color: colors.danger, bg: colors.dangerSoft, action: onOpenLive },
      ].map((q) => (
        <TouchableOpacity key={q.label} style={styles.quick} activeOpacity={0.78} onPress={q.action}>
          <View style={[styles.quickIcon, { backgroundColor: q.bg }]}>
            <Ionicons name={q.icon} size={21} color={q.color} />
          </View>
          <Text style={styles.quickLabel}>{q.label}</Text>
        </TouchableOpacity>
      ))}
    </View>

    <View style={styles.stats}>
      <View style={styles.stat}><Text style={[styles.statValue, { color: colors.sky }]}>4</Text><Text style={styles.statLabel}>فصول</Text></View>
      <View style={styles.stat}><Text style={[styles.statValue, { color: colors.successLight }]}>126</Text><Text style={styles.statLabel}>طالباً</Text></View>
      <View style={styles.stat}><Text style={[styles.statValue, { color: colors.gold }]}>8</Text><Text style={styles.statLabel}>اختبارات</Text></View>
    </View>

    <Text style={styles.sectionTitle}>فصول اليوم</Text>
    {[
      { name: 'فيزياء 10 — شعبة أ', time: '12:30', meta: '28 طالباً · الوحدة 3 · الدرس 4' },
      { name: 'كيمياء 11 — شعبة ب', time: '14:00', meta: '31 طالباً · الوحدة 2 · الدرس 1' },
    ].map((c) => (
      <View key={c.name} style={styles.classCard}>
        <View style={styles.row1}>
          <Text style={styles.className}>{c.name}</Text>
          <View style={styles.timePill}><Text style={styles.classTime}>{c.time}</Text></View>
        </View>
        <Text style={styles.classMeta}>{c.meta}</Text>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.miniBtn} onPress={onOpenLive} activeOpacity={0.8}>
            <Ionicons name="videocam-outline" size={15} color={colors.sky} />
            <Text style={styles.miniBtnText}>بدء الحصة</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.miniBtn, styles.miniBtnGold]} onPress={onOpenReports} activeOpacity={0.8}>
            <Ionicons name="bar-chart-outline" size={15} color={colors.gold} />
            <Text style={[styles.miniBtnText, { color: colors.gold }]}>التقرير</Text>
          </TouchableOpacity>
        </View>
      </View>
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  session: {
    borderRadius: radii.hero,
    padding: 18,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    overflow: 'hidden',
    ...shadows.hero,
  },
  kicker: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.successLight },
  kickerText: { color: colors.successLight, fontSize: font.sizes.micro, fontWeight: '800' },
  sessionTitle: { color: colors.text, fontSize: font.sizes.hero, fontWeight: '800', marginTop: 10, lineHeight: 32 },
  sessionBody: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 20, marginTop: 4 },
  cta: {
    minHeight: touch.min + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: 14,
    ...shadows.goldGlow,
  },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  quickRow: { flexDirection: 'row', gap: 9, marginTop: spacing.md },
  quick: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    paddingVertical: 12,
    ...shadows.card,
  },
  quickIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { color: colors.text, fontSize: font.sizes.micro, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 9, marginTop: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    paddingVertical: 13,
    alignItems: 'center',
    ...shadows.card,
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700', marginTop: 3 },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  classCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 11,
    ...shadows.card,
  },
  row1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  className: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  timePill: {
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  classTime: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  classMeta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  miniBtn: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 13,
  },
  miniBtnGold: { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
});
