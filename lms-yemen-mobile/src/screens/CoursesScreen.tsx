import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TextInput, RefreshControl, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, spacing } from '../theme/tokens';
import { Chip } from '../components/Chip';
import { CourseCard } from '../components/CourseCard';
import { EmptyState, ErrorState, SkeletonList, StatusBanner } from '../components/StateView';
import { loadCourses, MobileCourseSummary, DataSource } from '../services/dataService';

const GRADES = ['الكل', 'السابع', 'الثامن', 'التاسع', 'الأول ثانوي', 'الثاني ثانوي', 'الثالث ثانوي'];
const SUBJECTS = ['الكل', 'الفيزياء', 'الكيمياء', 'الأحياء', 'الرياضيات', 'القرآن', 'الإنجليزية'];

export const CoursesScreen: React.FC<{ onOpenCourse?: (id: string) => void }> = ({ onOpenCourse }) => {
  const [grade, setGrade] = useState('الكل');
  const [subject, setSubject] = useState('الكل');
  const [query, setQuery] = useState('');
  const [courses, setCourses] = useState<MobileCourseSummary[]>([]);
  const [source, setSource] = useState<DataSource>('mock');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchList = useCallback(async () => {
    setError(undefined);
    const res = await loadCourses();
    setCourses(res.data);
    setSource(res.source);
    if (res.source !== 'live' && res.error) setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchList();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const matchQuery = !q || c.title.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q) || c.grade.toLowerCase().includes(q);
      const matchGrade = grade === 'الكل' || c.grade.includes(grade);
      const matchSubject = subject === 'الكل' || c.subject.includes(subject) || c.title.includes(subject);
      return matchQuery && matchGrade && matchSubject;
    });
  }, [courses, query, grade, subject]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.sky} />}
    >
      <View style={styles.search}>
        <Ionicons name="search-outline" size={18} color={colors.textDim} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث عن مقرر أو مادة..."
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close-circle" size={18} color={colors.textDim} />
          </TouchableOpacity>
        ) : null}
      </View>

      {source === 'cache' ? (
        <StatusBanner tone="offline" message="عرض النسخة المحفوظة محلياً." actionLabel="تحديث" onAction={onRefresh} />
      ) : source === 'mock' && !loading ? (
        <StatusBanner tone="info" message="يتم عرض المقررات النموذجية — اسحب للتحديث عند عودة الاتصال." />
      ) : null}

      <Text style={styles.sectionTitle}>الصف</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {GRADES.map((g) => (
          <Chip key={g} label={g} active={g === grade} onPress={() => setGrade(g)} />
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>المادة</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {SUBJECTS.map((s) => (
          <Chip key={s} label={s} active={s === subject} onPress={() => setSubject(s)} />
        ))}
      </ScrollView>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>المقررات</Text>
        <Text style={styles.countText}>{filtered.length} مقرر</Text>
      </View>

      {loading ? (
        <SkeletonList count={4} />
      ) : error && courses.length === 0 ? (
        <ErrorState message={error} onRetry={fetchList} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد مقررات مطابقة"
          description="جرّب إزالة بعض المرشحات أو البحث بكلمة أخرى."
          actionLabel="إظهار الكل"
          onAction={() => {
            setQuery('');
            setGrade('الكل');
            setSubject('الكل');
          }}
        />
      ) : (
        filtered.map((c) => (
          <CourseCard
            key={c.id}
            data={{
              id: c.id,
              slug: c.slug,
              emoji: c.emoji,
              tint: c.tint,
              name: c.title,
              meta: `${c.grade}${c.lessonsCount ? ` · ${c.lessonsCount} درس` : ''}`,
              progress: c.progress,
            }}
            onPress={onOpenCourse}
          />
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    paddingHorizontal: 13,
    height: 48,
    marginBottom: spacing.md,
  },
  input: { flex: 1, color: colors.text, fontSize: font.sizes.body, textAlign: 'right' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.sm },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, marginBottom: spacing.sm },
  countText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  chips: { gap: 8, paddingBottom: 4 },
});
