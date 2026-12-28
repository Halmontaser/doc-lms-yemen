import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { Chip } from '../../components/Chip';
import { EmptyState, StatusBanner } from '../../components/StateView';
import { loadAttendance, saveAttendance } from '../../services/teacherStorage';

const GRADES = ['الكل', 'العاشر', 'الحادي عشر', 'الثاني عشر'];
const CLASSES = [
  { id: 'phy10-a', name: 'فيزياء 10 — شعبة أ', grade: 'العاشر', students: 28, time: 'الأحد · الثلاثاء · الخميس — 12:30' },
  { id: 'phy10-b', name: 'فيزياء 10 — شعبة ب', grade: 'العاشر', students: 26, time: 'الأحد · الثلاثاء · الخميس — 13:15' },
  { id: 'chem11-b', name: 'كيمياء 11 — شعبة ب', grade: 'الحادي عشر', students: 31, time: 'الاثنين · الأربعاء — 14:00' },
];

const STUDENTS = ['أحمد محمد', 'سارة علي', 'عبدالله حسن', 'فاطمة يوسف', 'خالد ناصر'];

export const TeacherClassesScreen: React.FC<{
  onOpenLive?: () => void;
  onOpenReports?: () => void;
}> = ({ onOpenLive, onOpenReports }) => {
  const [grade, setGrade] = useState('الكل');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [banner, setBanner] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CLASSES.filter((c) => {
      const okGrade = grade === 'الكل' || c.grade === grade;
      const okQuery = !q || c.name.toLowerCase().includes(q) || c.time.toLowerCase().includes(q);
      return okGrade && okQuery;
    });
  }, [grade, query]);

  const openRoster = async (className: string) => {
    setSelected(className);
    setBanner('');
    const saved = await loadAttendance(className);
    setAttendance(saved);
  };

  const handleSaveAttendance = async () => {
    if (!selected) return;
    await saveAttendance(selected, attendance);
    const present = Object.values(attendance).filter((v) => v === true).length;
    const absent = Object.values(attendance).filter((v) => v === false).length;
    setBanner(`✅ تم حفظ كشف حضور «${selected}» (${present} حاضر · ${absent} غائب).`);
  };

  if (selected) {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setSelected(null)} activeOpacity={0.78}>
          <Ionicons name="chevron-forward" size={18} color={colors.sky} />
          <Text style={styles.backText}>رجوع للفصول</Text>
        </TouchableOpacity>
        <Text style={styles.sectionTitle}>{selected}</Text>
        <Text style={styles.classMeta}>كشف حضور اليوم — {new Date().toLocaleDateString('ar')}</Text>
        {banner !== '' ? (
          <View style={{ marginTop: 12 }}>
            <StatusBanner tone="success" message={banner} />
          </View>
        ) : null}
        <View style={{ marginTop: 12 }}>
          {STUDENTS.map((s) => {
            const val = attendance[s];
            return (
              <View key={s} style={styles.studentRow}>
                <Text style={styles.studentName}>{s}</Text>
                <View style={styles.attendanceBtns}>
                  <TouchableOpacity
                    style={[styles.attBtn, val === true && styles.attBtnOn]}
                    onPress={() => setAttendance((a) => ({ ...a, [s]: true }))}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.attText, val === true && { color: colors.navyDeep }]}>حاضر</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.attBtn, val === false && styles.attBtnOff]}
                    onPress={() => setAttendance((a) => ({ ...a, [s]: false }))}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.attText, val === false && { color: colors.danger }]}>غائب</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveAttendance} activeOpacity={0.85}>
          <Ionicons name="save-outline" size={18} color={colors.navyDeep} />
          <Text style={styles.saveText}>حفظ الكشف محلياً</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={18} color={colors.textDim} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث عن فصل أو شعبة..."
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
      </View>

      <Text style={styles.sectionTitle}>الصف</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {GRADES.map((g) => (
          <Chip key={g} label={g} active={grade === g} onPress={() => setGrade(g)} />
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>الفصول ({filtered.length})</Text>
      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد فصول مطابقة"
          description="جرّب تغيير الصف أو مسح عبارة البحث."
          actionLabel="عرض جميع الفصول"
          onAction={() => { setGrade('الكل'); setQuery(''); }}
        />
      ) : (
        filtered.map((c) => (
          <View key={c.id} style={styles.classCard}>
            <View style={styles.row1}>
              <Text style={styles.className}>{c.name}</Text>
              <View style={styles.countPill}><Text style={styles.classTime}>{c.students} طالباً</Text></View>
            </View>
            <Text style={styles.classMeta}>{c.time}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.miniBtn} onPress={onOpenLive} activeOpacity={0.8}>
                <Ionicons name="videocam-outline" size={15} color={colors.sky} />
                <Text style={styles.miniBtnText}>بدء حصة</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.miniBtn, styles.miniBtnGold]} onPress={() => openRoster(c.name)} activeOpacity={0.8}>
                <Ionicons name="people-outline" size={15} color={colors.gold} />
                <Text style={[styles.miniBtnText, { color: colors.gold }]}>كشف الحضور</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniBtn} onPress={onOpenReports} activeOpacity={0.8}>
                <Ionicons name="bar-chart-outline" size={15} color={colors.sky} />
                <Text style={styles.miniBtnText}>تقرير</Text>
              </TouchableOpacity>
            </View>
          </View>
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
  },
  input: { flex: 1, color: colors.text, fontSize: font.sizes.body, textAlign: 'right' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { gap: 8, paddingBottom: 4 },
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
  className: { flex: 1, color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  countPill: { backgroundColor: colors.skySoft, borderWidth: 1, borderColor: colors.skyBorder, borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  classTime: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  classMeta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11, flexWrap: 'wrap' },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 12,
    minHeight: touch.min,
  },
  miniBtnGold: { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  backBtn: {
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    paddingHorizontal: 14,
  },
  backText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    padding: 12,
    marginBottom: 8,
  },
  studentName: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  attendanceBtns: { flexDirection: 'row', gap: 7 },
  attBtn: {
    minHeight: touch.min - 4,
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
  },
  attBtnOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  attBtnOff: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
  attText: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '800' },
  saveBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    marginTop: spacing.lg,
    ...shadows.goldGlow,
  },
  saveText: { color: colors.navyDeep, fontSize: font.sizes.body, fontWeight: '800' },
});
