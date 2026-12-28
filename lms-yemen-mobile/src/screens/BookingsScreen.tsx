import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatusBanner } from '../components/StateView';

const INITIAL_ITEMS = [
  { id: 'b1', title: 'حصة فيزياء — أ. سارة الحميري', meta: 'مراجعة الوحدة الثانية · اليوم 4:00 م', status: 'مؤكدة' },
  { id: 'b2', title: 'حصة كيمياء — أ. محمد العريقي', meta: 'حل تمارين الوحدة الأولى · الأحد 6:00 م', status: 'بانتظار التأكيد' },
];

export const BookingsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [items, setItems] = useState(INITIAL_ITEMS);
  const [msg, setMsg] = useState('');

  return (
    <View style={styles.root}>
      <ScreenHeader title="حجوزاتي" subtitle="متابعة المواعيد القادمة" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {msg !== '' ? <StatusBanner tone="success" message={msg} /> : null}
        {items.map((b) => (
          <View key={b.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.title}>{b.title}</Text>
              <View style={[styles.statusPill, b.status === 'مؤكدة' ? styles.statusOk : styles.statusPending]}>
                <Text style={[styles.statusText, { color: b.status === 'مؤكدة' ? colors.successLight : colors.gold }]}>{b.status}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={14} color={colors.textDim} />
              <Text style={styles.meta}>{b.meta}</Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cta}
                onPress={() => setMsg(`✅ تمت إعادة جدولة «${b.title}» — سنرسل الموعد الجديد.`)}
                activeOpacity={0.85}
              >
                <Text style={styles.ctaText}>إعادة جدولة</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.miniBtn}
                onPress={() => {
                  setItems((prev) => prev.filter((x) => x.id !== b.id));
                  setMsg(`تم إلغاء حجز «${b.title}».`);
                }}
                activeOpacity={0.78}
              >
                <Text style={styles.miniBtnText}>إلغاء</Text>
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
  title: { flex: 1, color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  statusPill: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3, borderWidth: 1 },
  statusOk: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
  statusPending: { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
  statusText: { fontSize: font.sizes.micro, fontWeight: '800' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  meta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cta: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.gold, borderRadius: radii.control, paddingHorizontal: 15 },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  miniBtn: { minHeight: touch.min, justifyContent: 'center', backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.dangerBorder, borderRadius: radii.control, paddingHorizontal: 15 },
  miniBtnText: { color: colors.danger, fontSize: font.sizes.small, fontWeight: '800' },
});
