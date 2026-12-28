import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Chip } from '../../components/Chip';
import { StatusBanner } from '../../components/StateView';
import { saveLessonPlan } from '../../services/teacherStorage';

const SUBJECTS = ['الفيزياء', 'الكيمياء', 'الأحياء', 'الرياضيات'];
const GRADES = ['الصف العاشر', 'الحادي عشر', 'الثاني عشر'];
const STRATEGIES = ['التعلم النشط', 'العمل الجماعي', 'الاستقصاء', 'التقويم التكويني', 'حل المشكلات'];

export const TeacherLessonPlanScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [subject, setSubject] = useState('الفيزياء');
  const [grade, setGrade] = useState('الصف العاشر');
  const [title, setTitle] = useState('الحركة في خط مستقيم — السرعة');
  const [objectives, setObjectives] = useState('1. أن يعرّف الطالب السرعة المتوسطة واللحظية.\n2. أن يحسب السرعة من المعادلة ع = ف ÷ ز.\n3. أن يميز بين المسافة والإزاحة.');
  const [activities, setActivities] = useState('تهيئة: سؤال عن سرعة سيارة.\nعرض: شرح قانون السرعة مع أمثلة.\nتطبيق: حل تمارين الكتاب.\nتقويم: اختبار قصير من 3 أسئلة.');
  const [assessment, setAssessment] = useState('ورقة عمل: 3 مسائل حسابية + سؤال مفهومي.');
  const [activeStrategies, setActiveStrategies] = useState<string[]>(['التعلم النشط', 'العمل الجماعي']);
  const [statusMsg, setStatusMsg] = useState('');
  const [preview, setPreview] = useState(false);

  const toggleStrategy = (s: string) => {
    setActiveStrategies((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setStatusMsg('يرجى كتابة عنوان الدرس أولاً.');
      return;
    }
    await saveLessonPlan({
      id: `plan-${Date.now()}`,
      title: title.trim(),
      subject,
      grade,
      objectives,
      strategies: activeStrategies,
      activities,
      assessment,
      status: 'جاهز',
      updatedAt: new Date().toISOString(),
    });
    setStatusMsg('✅ تم حفظ خطة الدرس محلياً وظهرت في قائمة التحضير.');
  };

  const handleShare = async () => {
    const text = `خطة درس: ${title}\nالمادة: ${subject} · ${grade}\n\nالأهداف:\n${objectives}\n\nالاستراتيجيات: ${activeStrategies.join(' · ')}\n\nالأنشطة:\n${activities}\n\nالتقويم:\n${assessment}`;
    await Share.share({ title, message: text }).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="استوديو خطة الدرس"
        subtitle="إعداد ومعاينة A4"
        onBack={onBack}
        rightAction={
          <TouchableOpacity style={styles.iconBtn} onPress={handleShare} accessibilityLabel="مشاركة الخطة">
            <Ionicons name="share-outline" size={20} color={colors.sky} />
          </TouchableOpacity>
        }
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.label}>المادة</Text>
        <View style={styles.chipsRow}>
          {SUBJECTS.map((s) => (
            <Chip key={s} label={s} active={subject === s} onPress={() => setSubject(s)} />
          ))}
        </View>
        <Text style={styles.label}>الصف</Text>
        <View style={styles.chipsRow}>
          {GRADES.map((g) => (
            <Chip key={g} label={g} active={grade === g} onPress={() => setGrade(g)} />
          ))}
        </View>
        <Text style={styles.label}>عنوان الدرس</Text>
        <TextInput style={styles.input} value={title} onChangeText={setTitle} textAlign="right" />
        <Text style={styles.label}>الأهداف التعليمية</Text>
        <TextInput style={[styles.input, styles.area]} value={objectives} onChangeText={setObjectives} multiline textAlign="right" />
        <Text style={styles.label}>الاستراتيجيات</Text>
        <View style={styles.chipsRow}>
          {STRATEGIES.map((s) => (
            <Chip key={s} label={s} active={activeStrategies.includes(s)} onPress={() => toggleStrategy(s)} />
          ))}
        </View>
        <Text style={styles.label}>الأنشطة والإجراءات</Text>
        <TextInput style={[styles.input, styles.area]} value={activities} onChangeText={setActivities} multiline textAlign="right" />
        <Text style={styles.label}>التقويم والواجب</Text>
        <TextInput style={[styles.input, styles.area]} value={assessment} onChangeText={setAssessment} multiline textAlign="right" />

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cta} onPress={handleSave} activeOpacity={0.85}>
            <Ionicons name="save-outline" size={18} color={colors.navyDeep} />
            <Text style={styles.ctaText}>حفظ الخطة</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.miniBtn} onPress={() => setPreview(!preview)} activeOpacity={0.8}>
            <Ionicons name={preview ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.sky} />
            <Text style={styles.miniBtnText}>{preview ? 'إخفاء المعاينة' : 'معاينة A4'}</Text>
          </TouchableOpacity>
        </View>

        {statusMsg !== '' ? (
          <View style={{ marginTop: spacing.md }}>
            <StatusBanner tone="success" message={statusMsg} />
          </View>
        ) : null}

        {preview ? (
          <View style={styles.printPreview}>
            <Text style={styles.ppMeta}>خطة درس يومية · المدرسة الذكية V2</Text>
            <View style={styles.ppDivider} />
            <Text style={styles.ppTitle}>{title}</Text>
            <Text style={styles.ppMeta}>{subject} · {grade}</Text>
            <Text style={styles.ppSection}><Text style={styles.ppLabel}>الأهداف التعليمية:{'\n'}</Text>{objectives}</Text>
            <Text style={styles.ppSection}><Text style={styles.ppLabel}>الاستراتيجيات: </Text>{activeStrategies.join(' · ')}</Text>
            <Text style={styles.ppSection}><Text style={styles.ppLabel}>الأنشطة والإجراءات:{'\n'}</Text>{activities}</Text>
            <Text style={styles.ppSection}><Text style={styles.ppLabel}>التقويم والواجب:{'\n'}</Text>{assessment}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  iconBtn: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.control,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  label: { color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '800', marginTop: spacing.lg, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    color: colors.text,
    fontSize: font.sizes.small,
    fontWeight: '600',
    padding: 13,
  },
  area: { minHeight: 92, lineHeight: 22, textAlignVertical: 'top' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  printPreview: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 20,
    marginTop: spacing.lg,
    ...shadows.card,
  },
  ppDivider: { height: 2, backgroundColor: '#0369A1', marginVertical: 8 },
  ppMeta: { color: '#475569', fontSize: 12, fontWeight: '700', marginBottom: 4, textAlign: 'right' },
  ppTitle: { color: '#0f172a', fontSize: 18, fontWeight: '800', marginBottom: 4, textAlign: 'right' },
  ppSection: { color: '#1e293b', fontSize: 13, lineHeight: 22, marginTop: 10, textAlign: 'right' },
  ppLabel: { color: '#0369A1', fontWeight: '800' },
});
