import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { SkeletonList, StatusBanner } from '../components/StateView';
import { Course, Lesson } from '../data/mockCourse';
import { loadCourseStructure, DataSource } from '../services/dataService';

export const CourseDetailScreen: React.FC<{
  courseSlug?: string;
  course: Course;
  onBack: () => void;
  onOpenLesson: (lessonId: string, lessonTitle?: string) => void;
}> = ({ courseSlug, course: initialCourse, onBack, onOpenLesson }) => {
  const [course, setCourse] = useState<Course>(initialCourse);
  const [source, setSource] = useState<DataSource>('mock');
  const [loading, setLoading] = useState(Boolean(courseSlug));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    const slug = courseSlug || initialCourse.id;
    setLoading(true);
    loadCourseStructure(slug).then((res) => {
      if (!active) return;
      setCourse(res.data);
      setSource(res.source);
      const initialExpanded: Record<string, boolean> = {};
      if (res.data.units[0]) initialExpanded[res.data.units[0].id] = true;
      setExpanded(initialExpanded);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [courseSlug, initialCourse.id]);

  const toggleUnit = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const findNextLesson = (): Lesson | null => {
    for (const u of course.units) {
      const current = u.lessons.find((l) => l.status === 'current');
      if (current) return current;
    }
    return course.units[0]?.lessons[0] || null;
  };

  const nextLesson = findNextLesson();

  const renderStatus = (s: Lesson['status']) => {
    if (s === 'done') return { icon: 'checkmark-circle' as const, color: colors.successLight, bg: colors.successSoft };
    if (s === 'current') return { icon: 'play-circle' as const, color: colors.sky, bg: colors.skySoft };
    return { icon: 'lock-closed' as const, color: colors.textMuted, bg: 'rgba(255,255,255,0.06)' };
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="تفاصيل المقرر" subtitle={course.grade} onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {source === 'cache' ? (
          <StatusBanner tone="offline" message="عرض بنية المقرر المحفوظة محلياً." />
        ) : null}

        <View style={styles.hero}>
          <View style={[styles.heroIconWrap, { backgroundColor: course.tint }]}>
            <Text style={styles.heroEmoji}>{course.emoji}</Text>
          </View>
          <Text style={styles.heroTitle}>{course.title}</Text>
          <Text style={styles.heroMeta}>
            {course.grade} · {course.units.length} وحدات · {course.lessonsCount} درس
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, course.progress))}%` }]} />
          </View>
          <Text style={styles.heroProgress}>{course.progress}% مكتمل</Text>
        </View>

        {nextLesson ? (
          <TouchableOpacity
            style={styles.continueBtn}
            activeOpacity={0.85}
            onPress={() => onOpenLesson(nextLesson.id, nextLesson.title)}
          >
            <Ionicons name="play" size={18} color={colors.navyDeep} />
            <Text style={styles.continueText}>استئناف: {nextLesson.title}</Text>
          </TouchableOpacity>
        ) : null}

        {loading ? (
          <View style={{ marginTop: spacing.lg }}>
            <SkeletonList count={3} />
          </View>
        ) : (
          course.units.map((unit) => {
            const isOpen = Boolean(expanded[unit.id]);
            const doneCount = unit.lessons.filter((l) => l.status === 'done').length;
            return (
              <View key={unit.id} style={styles.unitCard}>
                <TouchableOpacity style={styles.unitHeader} onPress={() => toggleUnit(unit.id)} activeOpacity={0.78}>
                  <View style={styles.unitTitleWrap}>
                    <Text style={styles.unitTitle}>{unit.title}</Text>
                    <Text style={styles.unitMeta}>
                      {doneCount}/{unit.lessons.length} دروس مكتملة
                    </Text>
                  </View>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.sky} />
                </TouchableOpacity>
                {isOpen ? (
                  <View style={styles.lessonsWrap}>
                    {unit.lessons.map((lesson) => {
                      const st = renderStatus(lesson.status);
                      return (
                        <TouchableOpacity
                          key={lesson.id}
                          style={[styles.lessonRow, lesson.status === 'locked' && styles.lessonLockedRow]}
                          activeOpacity={0.75}
                          disabled={lesson.status === 'locked'}
                          onPress={() => onOpenLesson(lesson.id, lesson.title)}
                        >
                          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                            <Ionicons name={st.icon} size={20} color={st.color} />
                          </View>
                          <View style={styles.lessonMeta}>
                            <Text style={[styles.lessonTitle, lesson.status === 'locked' && styles.lessonLocked]}>
                              {lesson.title}
                            </Text>
                            <Text style={styles.lessonSub}>
                              {lesson.duration}
                              {lesson.status === 'locked' ? ' · مقفل' : lesson.status === 'done' ? ' · مكتمل' : ''}
                            </Text>
                            {lesson.status === 'current' && lesson.progress > 0 ? (
                              <View style={styles.lessonTrack}>
                                <View style={[styles.lessonFill, { width: `${lesson.progress}%` }]} />
                              </View>
                            ) : null}
                          </View>
                          {lesson.status !== 'locked' ? (
                            <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 48 },
  hero: {
    borderRadius: radii.hero,
    padding: 20,
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    ...shadows.hero,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: { fontSize: 34 },
  heroTitle: { color: colors.text, fontSize: font.sizes.hero, fontWeight: '800', marginTop: 12, textAlign: 'center' },
  heroMeta: { color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '600', marginTop: 4 },
  track: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    alignSelf: 'stretch',
    marginTop: 14,
  },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.gold },
  heroProgress: { color: colors.gold, fontSize: font.sizes.small, fontWeight: '800', marginTop: 8 },
  continueBtn: {
    minHeight: touch.min + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: spacing.md,
    ...shadows.goldGlow,
  },
  continueText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  unitCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    marginTop: 12,
    overflow: 'hidden',
    ...shadows.card,
  },
  unitHeader: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  unitTitleWrap: { flex: 1, minWidth: 0 },
  unitTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  unitMeta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 3 },
  lessonsWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 10,
    gap: 8,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.navyAbyss,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    padding: 12,
    minHeight: 58,
  },
  lessonLockedRow: { opacity: 0.6 },
  statusBadge: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  lessonMeta: { flex: 1, minWidth: 0 },
  lessonTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '700' },
  lessonLocked: { color: colors.textDim },
  lessonSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  lessonTrack: {
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
    marginTop: 6,
  },
  lessonFill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.sky },
});
