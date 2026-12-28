import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { EmptyState, StatusBanner } from '../../components/StateView';
import { deleteLessonPlan, loadLessonPlans, SavedLessonPlan } from '../../services/teacherStorage';

export const TeacherPrepScreen: React.FC<{ onOpenLessonPlan?: () => void }> = ({ onOpenLessonPlan }) => {
  const [plans, setPlans] = useState<SavedLessonPlan[]>([]);
  const [msg, setMsg] = useState('');

  const refresh = useCallback(async () => {
    setPlans(await loadLessonPlans());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleDelete = async (id: string, title: string) => {
    setPlans(await deleteLessonPlan(id));
    setMsg(`تم حذف خطة «${title}».`);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <Text style={styles.sectionTitle}>خطط التحضير ({plans.length})</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={refresh} accessibilityLabel="تحديث الخطط">
          <Ionicons name="refresh" size={18} color={colors.sky} />
        </TouchableOpacity>
      </View>

      {msg !== '' ? <StatusBanner tone="info" message={msg} /> : null}

      {plans.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="لا توجد خطط تحضير"
          description="أنشئ خطة درس جديدة جاهزة للمعاينة والطباعة بصيغة A4."
          actionLabel="+ تحضير جديد"
          onAction={onOpenLessonPlan}
        />
      ) : (
        plans.map((p) => {
          const ready = p.status === 'جاهز';
          return (
            <View key={p.id} style={styles.card}>
              <View style={styles.row1}>
                <Text style={styles.title}>{p.title}</Text>
                <View style={[styles.statusPill, ready ? styles.statusReady : styles.statusDraft]}>
                  <Text style={[styles.statusText, { color: ready ? colors.successLight : colors.gold }]}>{p.status}</Text>
                </View>
              </View>
              <Text style={styles.meta}>{p.subject} · {p.grade} · {p.strategies.length} استراتيجيات</Text>
              <View style={styles.actions}>
                <TouchableOpacity style={styles.miniBtn} onPress={onOpenLessonPlan} activeOpacity={0.8}>
                  <Ionicons name={ready ? 'eye-outline' : 'create-outline'} size={15} color={colors.sky} />
                  <Text style={styles.miniBtnText}>{ready ? 'معاينة A4' : 'إكمال'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.miniBtn, styles.miniBtnDanger]} onPress={() => handleDelete(p.id, p.title)} activeOpacity={0.8}>
                  <Ionicons name="trash-outline" size={15} color={colors.danger} />
                  <Text style={[styles.miniBtnText, { color: colors.danger }]}>حذف</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      <TouchableOpacity style={styles.newBtn} activeOpacity={0.85} onPress={onOpenLessonPlan}>
        <Ionicons name="add-circle-outline" size={19} color={colors.navyDeep} />
        <Text style={styles.newBtnText}>تحضير درس جديد</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: spacing.lg, paddingBottom: spacing.navClearance },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800' },
  refreshBtn: {
    width: touch.min - 4,
    height: touch.min - 4,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 11,
    ...shadows.card,
  },
  row1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  statusPill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusReady: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
  statusDraft: { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
  statusText: { fontSize: font.sizes.micro, fontWeight: '800' },
  meta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 5 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  miniBtn: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 13,
  },
  miniBtnDanger: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  newBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    marginTop: spacing.sm,
    ...shadows.goldGlow,
  },
  newBtnText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
});
