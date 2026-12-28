import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { CourseCard, CourseCardData } from '../components/CourseCard';
import { StatusBanner } from '../components/StateView';
import { loadCourses, DataSource } from '../services/dataService';
import { TabKey } from '../components/BottomNav';

export const HomeScreen: React.FC<{
  userName?: string;
  isDemo?: boolean;
  onOpenCourse?: (id: string) => void;
  onNavigateTab?: (tab: TabKey) => void;
  onOpenFeature?: (type: 'courses' | 'progress' | 'teachers' | 'lesson') => void;
}> = ({ isDemo = false, onOpenCourse, onNavigateTab, onOpenFeature }) => {
  const [courses, setCourses] = useState<CourseCardData[]>([
    { id: 'phy10', slug: 'phy10', emoji: '⚛️', tint: 'rgba(14,165,233,0.16)', name: 'الفيزياء — الصف العاشر', meta: 'الوحدة 2 · 4 دروس متبقية', progress: 62 },
    { id: 'math10', slug: 'math10', emoji: '🔢', tint: 'rgba(251,191,36,0.16)', name: 'الرياضيات — التفاضل', meta: 'الوحدة 3 · 2 دروس متبقية', progress: 38 },
  ]);
  const [source, setSource] = useState<DataSource>('mock');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const res = await loadCourses();
    setSource(res.source);
    if (res.data.length > 0) {
      setCourses(
        res.data.slice(0, 3).map((c) => ({
          id: c.id,
          slug: c.slug,
          emoji: c.emoji,
          tint: c.tint,
          name: c.title,
          meta: `${c.grade}${c.lessonsCount ? ` · ${c.lessonsCount} درس` : ''}`,
          progress: c.progress,
        }))
      );
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const quick = [
    { icon: 'library-outline' as const, label: 'المناهج', color: colors.sky, bg: colors.skySoft, action: () => onNavigateTab?.('courses') },
    { icon: 'trophy-outline' as const, label: 'إنجازاتي', color: colors.gold, bg: colors.goldSoft, action: () => onNavigateTab?.('progress') },
    { icon: 'flask-outline' as const, label: 'محاكاة', color: colors.successLight, bg: colors.successSoft, action: () => onOpenFeature?.('lesson') },
    { icon: 'people-outline' as const, label: 'المعلمون', color: colors.violet, bg: colors.violetSoft, action: () => onOpenFeature?.('teachers') },
  ];

  const primaryCourse = courses[0];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.sky} />}
    >
      {isDemo ? (
        <StatusBanner tone="demo" message="أنت تتصفح الوضع التجريبي — سجّل دخولك لمزامنة تقدمك الحقيقي." />
      ) : source === 'cache' ? (
        <StatusBanner tone="offline" message="يتم عرض البيانات المحفوظة محلياً (لا يوجد اتصال حالياً)." actionLabel="تحديث" onAction={onRefresh} />
      ) : null}

      <View style={styles.suggestion}>
        <View style={styles.suggestionGlow} pointerEvents="none" />
        <View style={styles.kicker}>
          <Ionicons name="sparkles" size={13} color={colors.gold} />
          <Text style={styles.kickerText}>اقتراح اليوم</Text>
        </View>
        <Text style={styles.suggestionTitle}>أكمل «{primaryCourse?.name || 'الفيزياء — الصف العاشر'}»</Text>
        <Text style={styles.suggestionBody}>
          وصلت إلى {primaryCourse?.progress ?? 62}% من المقرر. 12 دقيقة اليوم ترفع إتقانك وتمنحك +25 نقطة.
        </Text>
        <View style={styles.heroTrack}>
          <View style={[styles.heroFill, { width: `${primaryCourse?.progress ?? 62}%` }]} />
        </View>
        <TouchableOpacity style={styles.cta} activeOpacity={0.85} onPress={() => onOpenCourse?.(primaryCourse?.slug || 'phy10')}>
          <Ionicons name="play" size={16} color={colors.navyDeep} />
          <Text style={styles.ctaText}>استئناف التعلم</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsStrip}>
        <View style={styles.miniStat}>
          <Text style={styles.miniStatValue}>🔥 12</Text>
          <Text style={styles.miniStatLabel}>يوم متتالي</Text>
        </View>
        <View style={styles.miniStatDivider} />
        <View style={styles.miniStat}>
          <Text style={styles.miniStatValue}>⏱️ 45 د</Text>
          <Text style={styles.miniStatLabel}>مذاكرة اليوم</Text>
        </View>
        <View style={styles.miniStatDivider} />
        <View style={styles.miniStat}>
          <Text style={styles.miniStatValue}>🎯 84%</Text>
          <Text style={styles.miniStatLabel}>متوسط الاختبار</Text>
        </View>
      </View>

      <View style={styles.quickRow}>
        {quick.map((q) => (
          <TouchableOpacity key={q.label} style={styles.quick} activeOpacity={0.78} onPress={q.action}>
            <View style={[styles.quickIcon, { backgroundColor: q.bg }]}>
              <Ionicons name={q.icon} size={22} color={q.color} />
            </View>
            <Text style={styles.quickLabel}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>متابعة التعلم</Text>
        <TouchableOpacity onPress={() => onNavigateTab?.('courses')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.sectionLink}>عرض الكل</Text>
        </TouchableOpacity>
      </View>
      {courses.map((c) => (
        <CourseCard key={c.id} data={c} onPress={onOpenCourse} />
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  suggestion: {
    borderRadius: radii.hero,
    padding: 18,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.hero,
  },
  suggestionGlow: {
    position: 'absolute',
    top: -40,
    left: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
  },
  kicker: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kickerText: { color: colors.gold, fontSize: font.sizes.micro, fontWeight: '800' },
  suggestionTitle: { color: colors.text, fontSize: font.sizes.hero, fontWeight: '800', marginTop: 11, lineHeight: 32 },
  suggestionBody: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 21, marginTop: 5 },
  heroTrack: {
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginTop: 12,
    overflow: 'hidden',
  },
  heroFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
  },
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
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    paddingVertical: 12,
    marginTop: spacing.md,
    ...shadows.card,
  },
  miniStat: { flex: 1, alignItems: 'center' },
  miniStatValue: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  miniStatLabel: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  miniStatDivider: { width: 1, height: 28, backgroundColor: colors.border },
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800' },
  sectionLink: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
});
