import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatusBanner } from '../components/StateView';

const INITIAL_ITEMS = [
  { id: 'r1', student: 'أحمد محمد', meta: 'فيزياء 10 · اليوم 4:00 م', status: 'جديد' },
  { id: 'r2', student: 'سارة علي', meta: 'كيمياء 11 · الأحد 6:00 م', status: 'جديد' },
];

export const TeacherReservationsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [items, setItems] = useState(INITIAL_ITEMS);
  const [msg, setMsg] = useState('');

  const confirm = (id: string, student: string) => {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, status: 'مؤكد' } : x)));
    setMsg(`✅ تم تأكيد حجز الطالب ${student} وإشعاره.`);
  };

  const decline = (id: string, student: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    setMsg(`تم الاعتذار عن حجز الطالب ${student}.`);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="حجوزات الطلاب" subtitle="إدارة طلبات الحصص الخاصة" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {msg !== '' ? <StatusBanner tone="success" message={msg} /> : null}
        {items.map((b) => (
          <View key={b.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.title}>{b.student}</Text>
              <View style={[styles.statusPill, b.status === 'مؤكد' ? styles.statusOk : styles.statusNew]}>
                <Text style={[styles.statusText, { color: b.status === 'مؤكد' ? colors.successLight : colors.sky }]}>
                  {b.status}
                </Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={14} color={colors.textDim} />
              <Text style={styles.meta}>{b.meta}</Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cta} onPress={() => confirm(b.id, b.student)} activeOpacity={0.85}>
                <Text style={styles.ctaText}>تأكيد الحجز</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniBtn} onPress={() => decline(b.id, b.student)} activeOpacity={0.78}>
                <Text style={styles.miniBtnText}>اعتذار</Text>
              </TouchableOpacity>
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
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 11,
    ...shadows.card,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  statusPill: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3, borderWidth: 1 },
  statusOk: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
  statusNew: { backgroundColor: colors.skySoft, borderColor: colors.skyBorder },
  statusText: { fontSize: font.sizes.micro, fontWeight: '800' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  meta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cta: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.gold, borderRadius: radii.control, paddingHorizontal: 15 },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  miniBtn: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.dangerBorder, borderRadius: radii.control, paddingHorizontal: 15 },
  miniBtnText: { color: colors.danger, fontSize: font.sizes.small, fontWeight: '800' },
});
