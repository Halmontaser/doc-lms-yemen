import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing } from '../theme/tokens';
import { ProgressRing } from '../components/ProgressRing';
import { SkeletonList, StatusBanner } from '../components/StateView';
import { fetchTrackingSummary, MOCK_TRACKING_SUMMARY, TrackingSummary } from '../services/trackingService';

export const ProgressScreen: React.FC<{ isDemo?: boolean }> = ({ isDemo = false }) => {
  const [summary, setSummary] = useState<TrackingSummary>(MOCK_TRACKING_SUMMARY);
  const [loading, setLoading] = useState(!isDemo);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    const res = await fetchTrackingSummary(isDemo);
    setSummary(res);
    if (res.courseProgress[0]) {
      setExpanded((prev) => ({ [res.courseProgress[0].courseSlug]: true, ...prev }));
    }
    setLoading(false);
  }, [isDemo]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.sky} />}
    >
      {summary.source === 'cache' ? (
        <StatusBanner tone="offline" message="عرض ملخص التقدم المحفوظ محلياً." actionLabel="تحديث" onAction={onRefresh} />
      ) : summary.source === 'mock' ? (
        <StatusBanner tone="demo" message="بيانات تقدم نموذجية — اربط حسابك لعرض تقارير xAPI الفعلية." />
      ) : null}

      <View style={styles.heroCard}>
        <ProgressRing value={summary.overallMastery} />
        <Text style={styles.heroMeta}>
          {summary.totalMinutes} دقيقة دراسة ({summary.onlineMinutes} متصل · {summary.offlineMinutes} أوفلاين)
        </Text>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>🔥 {summary.streakDays}</Text>
          <Text style={styles.statLabel}>يوم متتالي</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>🏆 {summary.badgesCount}</Text>
          <Text style={styles.statLabel}>إنجاز</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>⭐ {summary.totalPoints.toLocaleString('en-US')}</Text>
          <Text style={styles.statLabel}>نقطة</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>تقدمك حسب المقرر والوحدة</Text>
      {loading ? (
        <SkeletonList count={2} />
      ) : (
        summary.courseProgress.map((course) => {
          const isOpen = Boolean(expanded[course.courseSlug]);
          return (
            <View key={course.courseSlug} style={styles.courseCard}>
              <TouchableOpacity
                style={styles.courseHeader}
                activeOpacity={0.8}
                onPress={() => setExpanded((p) => ({ ...p, [course.courseSlug]: !p[course.courseSlug] }))}
              >
                <View style={styles.courseMeta}>
                  <Text style={styles.courseTitle}>{course.title}</Text>
                  <Text style={styles.courseSub}>
                    {course.units.length} وحدات
                    {course.quizAverage != null ? ` · متوسط الاختبار ${course.quizAverage}%` : ''}
                  </Text>
                </View>
                <View style={styles.courseRight}>
                  <Text style={styles.coursePct}>{course.percent}%</Text>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.sky} />
                </View>
              </TouchableOpacity>
              <View style={styles.courseBarWrap}>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${course.percent}%`, backgroundColor: course.percent >= 80 ? colors.successLight : colors.sky }]} />
                </View>
              </View>
              {isOpen ? (
                <View style={styles.unitsWrap}>
                  {course.units.map((u) => (
                    <View key={u.unitCode} style={styles.unitRow}>
                      <View style={styles.unitTop}>
                        <Text style={styles.unitTitle} numberOfLines={1}>{u.title}</Text>
                        <Text style={styles.unitPct}>{u.percent}%</Text>
                      </View>
                      <View style={styles.unitTrack}>
                        <View style={[styles.unitFill, { width: `${u.percent}%`, backgroundColor: u.percent >= 100 ? colors.successLight : colors.gold }]} />
                      </View>
                      <Text style={styles.unitSub}>{u.completedLessons} من {u.totalLessons} دروس مكتملة</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })
      )}

      <Text style={styles.sectionTitle}>نشاط الأسبوع</Text>
      <View style={styles.weekCard}>
        {summary.weeklyMinutes.map((d) => (
          <View key={d.day} style={styles.barRow}>
            <Text style={styles.barLabel}>{d.day}</Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${d.value}%`, backgroundColor: colors.gold }]} />
            </View>
            <Text style={styles.barVal}>{d.value}%</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  heroCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.hero,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    ...shadows.card,
  },
  heroMeta: {
    color: colors.textDim,
    fontSize: font.sizes.micro,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
  },
  stats: { flexDirection: 'row', gap: 9, marginTop: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    ...shadows.card,
  },
  statValue: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700', marginTop: 4 },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  courseCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    marginBottom: 11,
    overflow: 'hidden',
    ...shadows.card,
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    paddingBottom: 8,
    gap: 10,
  },
  courseMeta: { flex: 1, minWidth: 0 },
  courseTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  courseSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  courseRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coursePct: { color: colors.sky, fontSize: font.sizes.body, fontWeight: '800' },
  courseBarWrap: { paddingHorizontal: 14, paddingBottom: 14 },
  unitsWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.navyAbyss,
    padding: 12,
    gap: 10,
  },
  unitRow: { gap: 4 },
  unitTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  unitTitle: { flex: 1, color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '700' },
  unitPct: { color: colors.gold, fontSize: font.sizes.micro, fontWeight: '800' },
  unitTrack: { height: 6, borderRadius: radii.pill, backgroundColor: colors.track, overflow: 'hidden' },
  unitFill: { height: '100%', borderRadius: radii.pill },
  unitSub: { color: colors.textMuted, fontSize: font.sizes.micro, fontWeight: '600' },
  weekCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    ...shadows.card,
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  barLabel: { width: 58, color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700', textAlign: 'left' },
  barTrack: { flex: 1, height: 9, borderRadius: radii.pill, backgroundColor: colors.track, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.pill },
  barVal: { width: 34, color: colors.textSoft, fontSize: font.sizes.micro, fontWeight: '800', textAlign: 'right' },
});
