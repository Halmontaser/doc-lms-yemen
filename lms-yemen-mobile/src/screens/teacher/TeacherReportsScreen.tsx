import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Chip } from '../../components/Chip';
import { StatusBanner } from '../../components/StateView';

const DATA_BY_CLASS: Record<string, { name: string; progress: number; grade: number; status: string }[]> = {
  'فيزياء 10 — شعبة أ': [
    { name: 'أحمد محمد', progress: 92, grade: 95, status: 'متفوق' },
    { name: 'سارة علي', progress: 78, grade: 84, status: 'جيد جداً' },
    { name: 'خالد عمر', progress: 64, grade: 71, status: 'جيد' },
    { name: 'مريم صالح', progress: 45, grade: 58, status: 'يحتاج متابعة' },
  ],
  'فيزياء 10 — شعبة ب': [
    { name: 'عبد الله حسن', progress: 88, grade: 90, status: 'متفوق' },
    { name: 'فاطمة يوسف', progress: 82, grade: 86, status: 'جيد جداً' },
    { name: 'يوسف سالم', progress: 56, grade: 62, status: 'يحتاج متابعة' },
  ],
};

const CLASSES = Object.keys(DATA_BY_CLASS);

export const TeacherReportsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [className, setClassName] = useState(CLASSES[0]);
  const [message, setMessage] = useState('');

  const students = DATA_BY_CLASS[className] || [];

  const kpis = useMemo(() => {
    if (!students.length) return { avgGrade: 0, avgProg: 0, needsHelp: 0 };
    const avgGrade = Math.round(students.reduce((s, x) => s + x.grade, 0) / students.length);
    const avgProg = Math.round(students.reduce((s, x) => s + x.progress, 0) / students.length);
    const needsHelp = students.filter((x) => x.progress < 60).length;
    return { avgGrade, avgProg, needsHelp };
  }, [students]);

  const exportCsv = async () => {
    const csv = ['الطالب,التقدم,الدرجة,الحالة']
      .concat(students.map((s) => `${s.name},${s.progress},${s.grade},${s.status}`))
      .join('\n');
    try {
      await Share.share({ title: `تقرير ${className}`, message: csv });
      setMessage('✅ تم تجهيز تقرير CSV ومشاركته.');
    } catch {
      setMessage('تعذرت مشاركة التقرير حالياً.');
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="مركز التقارير والنتائج" subtitle={className} onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {CLASSES.map((c) => (
            <Chip key={c} label={c} active={className === c} onPress={() => setClassName(c)} />
          ))}
        </ScrollView>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.successLight }]}>{kpis.avgGrade}%</Text>
            <Text style={styles.statLabel}>متوسط الدرجات</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.sky }]}>{kpis.avgProg}%</Text>
            <Text style={styles.statLabel}>نسبة الإتمام</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: colors.gold }]}>{kpis.needsHelp}</Text>
            <Text style={styles.statLabel}>يحتاج متابعة</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>تقدم الطلاب ({students.length})</Text>
        {students.map((s, i) => {
          const color = s.progress >= 80 ? colors.successLight : s.progress >= 60 ? colors.sky : colors.gold;
          return (
            <View key={s.name} style={styles.studentCard}>
              <View style={styles.betweenRow}>
                <Text style={styles.studentName}>{i + 1}. {s.name}</Text>
                <Text style={[styles.status, { color }]}>{s.status}</Text>
              </View>
              <Text style={styles.meta}>الدرجة: {s.grade}% · إتمام المنهج: {s.progress}%</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${s.progress}%`, backgroundColor: color }]} /></View>
            </View>
          );
        })}

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cta} onPress={exportCsv} activeOpacity={0.85}>
            <Ionicons name="download-outline" size={18} color={colors.navyDeep} />
            <Text style={styles.ctaText}>تصدير CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.miniBtn} onPress={() => setMessage('🖨️ تم تجهيز نسخة الطباعة A4 بنجاح.')} activeOpacity={0.8}>
            <Ionicons name="print-outline" size={18} color={colors.sky} />
            <Text style={styles.miniBtnText}>طباعة التقرير</Text>
          </TouchableOpacity>
        </View>
        {message !== '' ? (
          <View style={{ marginTop: spacing.md }}>
            <StatusBanner tone="success" message={message} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  chipsRow: { gap: 8, marginBottom: spacing.sm },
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
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700', marginTop: 3 },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  studentCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
    ...shadows.card,
  },
  betweenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  studentName: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  status: { fontSize: font.sizes.micro, fontWeight: '800' },
  meta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 4 },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.track, overflow: 'hidden', marginTop: 8 },
  fill: { height: '100%', borderRadius: radii.pill },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.xl, flexWrap: 'wrap' },
  cta: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 16,
    ...shadows.goldGlow,
  },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  miniBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 14,
  },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
});
