import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { MOCK_LESSON_ACTIVITIES, LessonActivity } from '../data/mockCourse';
import { getFeature } from '../services/featureService';

type Phase = 'learn' | 'practice' | 'apply';

const PHASES: { key: Phase; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'learn', label: 'التعلم', icon: 'book-outline' },
  { key: 'practice', label: 'التدريب', icon: 'barbell-outline' },
  { key: 'apply', label: 'التقييم', icon: 'trophy-outline' },
];

export const LessonScreen: React.FC<{
  lessonTitle: string;
  onBack: () => void;
  onOpenActivity: (activity: LessonActivity) => void;
}> = ({ lessonTitle, onBack, onOpenActivity }) => {
  const [phase, setPhase] = useState<Phase>('learn');

  const isActivityLocked = (a: LessonActivity) => {
    if (a.locked) return true;
    if (a.type === 'tutor') return Boolean(getFeature('deeptutor')?.locked);
    return false;
  };

  const activities = MOCK_LESSON_ACTIVITIES.filter((a) => a.phase === phase && !a.hidden);
  const supportTools = MOCK_LESSON_ACTIVITIES.filter((a) => a.phase === 'support' && !a.hidden);

  return (
    <View style={styles.root}>
      <ScreenHeader title={lessonTitle} subtitle="رحلة الدرس التفاعلي" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.phaseRow}>
          {PHASES.map((p) => {
            const active = phase === p.key;
            return (
              <TouchableOpacity
                key={p.key}
                style={[styles.phaseBtn, active && styles.phaseBtnActive]}
                onPress={() => setPhase(p.key)}
                activeOpacity={0.78}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Ionicons name={p.icon} size={20} color={active ? colors.sky : colors.textDim} />
                <Text style={[styles.phaseLabel, active && styles.phaseLabelActive]}>{p.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>أنشطة المرحلة</Text>
        {activities.map((activity) => {
          const locked = isActivityLocked(activity);
          return (
            <TouchableOpacity
              key={activity.id}
              style={[styles.activityCard, locked && styles.activityLocked]}
              disabled={locked}
              onPress={() => onOpenActivity(activity)}
              activeOpacity={0.82}
            >
              <View style={[styles.activityIcon, { backgroundColor: activity.tint }]}>
                <Text style={styles.activityEmoji}>{activity.emoji}</Text>
              </View>
              <View style={styles.activityMeta}>
                <Text style={styles.activityTitle}>{activity.title}</Text>
                <Text style={styles.activitySub}>{activity.meta}</Text>
              </View>
              {locked ? (
                <View style={styles.lockPill}>
                  <Ionicons name="lock-closed" size={14} color={colors.gold} />
                </View>
              ) : (
                <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
              )}
            </TouchableOpacity>
          );
        })}

        <View style={styles.tipCard}>
          <Ionicons name="bulb-outline" size={20} color={colors.gold} />
          <Text style={styles.tipText}>أكمل أنشطة التعلم والتدريب ثم اجتز الاختبار التقييمي لكسب +25 نقطة.</Text>
        </View>

        <Text style={styles.sectionTitle}>أدوات مساندة</Text>
        <View style={styles.supportRow}>
          {supportTools.map((tool) => (
            <TouchableOpacity key={tool.id} style={styles.supportChip} onPress={() => onOpenActivity(tool)} activeOpacity={0.78}>
              <Text style={styles.supportText}>{tool.emoji} {tool.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 48 },
  phaseRow: { flexDirection: 'row', gap: 9, marginBottom: spacing.xl },
  phaseBtn: {
    flex: 1,
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    paddingVertical: 10,
  },
  phaseBtnActive: { backgroundColor: colors.skySoft, borderColor: colors.skyBorder },
  phaseLabel: { color: colors.textDim, fontSize: font.sizes.small, fontWeight: '700' },
  phaseLabelActive: { color: colors.sky, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.md },
  activityCard: {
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
  activityIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  activityEmoji: { fontSize: 22 },
  activityMeta: { flex: 1, minWidth: 0 },
  activityTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  activitySub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 3 },
  activityLocked: { opacity: 0.62, borderColor: colors.goldBorder },
  lockPill: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.control,
    padding: 13,
    marginTop: 8,
  },
  tipText: { flex: 1, color: colors.gold, fontSize: font.sizes.small, fontWeight: '700', lineHeight: 20 },
  supportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  supportChip: {
    minHeight: touch.min,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  supportText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '700' },
});
