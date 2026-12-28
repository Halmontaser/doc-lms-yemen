import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { StatusBanner } from '../../components/StateView';
import { saveTeacherQuiz, StudioQuestion } from '../../services/teacherStorage';

const INITIAL_QUESTIONS: StudioQuestion[] = [
  { q: 'ما وحدة قياس السرعة في النظام الدولي؟', opts: ['كم/ساعة', 'م/ث', 'نيوتن', 'جول'], correct: 1 },
  { q: 'السرعة = المسافة ÷ الزمن', opts: ['صح', 'خطأ', 'لا ينطبق', 'غير ذلك'], correct: 0 },
];

export const TeacherQuizStudioScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [title, setTitle] = useState('اختبار الحركة على خط مستقيم');
  const [question, setQuestion] = useState('ما وحدة قياس التسارع؟');
  const [options, setOptions] = useState(['م/ث²', 'نيوتن', 'جول', 'واط']);
  const [correct, setCorrect] = useState(0);
  const [questions, setQuestions] = useState<StudioQuestion[]>(INITIAL_QUESTIONS);
  const [feedback, setFeedback] = useState('');
  const [isError, setIsError] = useState(false);

  const updateOption = (i: number, value: string) => {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  };

  const addQuestion = () => {
    const q = question.trim();
    if (!q || options.some((o) => !o.trim())) {
      setIsError(true);
      setFeedback('أكمل نص السؤال وجميع الخيارات الأربعة أولاً.');
      return;
    }
    setQuestions((prev) => [...prev, { q, opts: options.map((o) => o.trim()), correct }]);
    setQuestion('');
    setIsError(false);
    setFeedback('✅ تمت إضافة السؤال إلى الاختبار.');
  };

  const removeQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const saveDraft = async () => {
    if (!title.trim()) {
      setIsError(true);
      setFeedback('يرجى كتابة عنوان الاختبار.');
      return;
    }
    await saveTeacherQuiz({
      id: `quiz-${Date.now()}`,
      title: title.trim(),
      meta: 'مسودة محفوظة محلياً',
      status: 'مسودة',
      questions,
      updatedAt: new Date().toISOString(),
    });
    setIsError(false);
    setFeedback('✅ تم حفظ المسودة في قائمة الاختبارات.');
  };

  const publish = async () => {
    if (questions.length === 0) {
      setIsError(true);
      setFeedback('أضف سؤالاً واحداً على الأقل قبل النشر.');
      return;
    }
    await saveTeacherQuiz({
      id: `quiz-${Date.now()}`,
      title: title.trim() || 'اختبار جديد',
      meta: '28 طالباً · جاهز للحل',
      status: 'منشور',
      questions,
      updatedAt: new Date().toISOString(),
    });
    setIsError(false);
    setFeedback(`🚀 تم نشر الاختبار وحفظه (${questions.length} أسئلة).`);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="استوديو الاختبارات"
        subtitle={`${questions.length} أسئلة جاهزة`}
        onBack={onBack}
        rightAction={
          <TouchableOpacity style={styles.iconBtn} onPress={saveDraft} accessibilityLabel="حفظ كمسودة">
            <Ionicons name="bookmark-outline" size={19} color={colors.sky} />
          </TouchableOpacity>
        }
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.label}>عنوان الاختبار</Text>
        <TextInput style={styles.input} value={title} onChangeText={setTitle} textAlign="right" />
        <Text style={styles.label}>نص السؤال الجديد</Text>
        <TextInput style={[styles.input, styles.area]} value={question} onChangeText={setQuestion} multiline textAlign="right" />
        <Text style={styles.label}>الخيارات (حدّد الإجابة الصحيحة)</Text>
        {options.map((opt, i) => {
          const isCorrect = correct === i;
          return (
            <View key={i} style={styles.optionRow}>
              <TouchableOpacity
                style={[styles.radio, isCorrect && styles.radioActive]}
                onPress={() => setCorrect(i)}
                accessibilityLabel={`تحديد الخيار ${i + 1} كإجابة صحيحة`}
              >
                <Ionicons name={isCorrect ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isCorrect ? colors.successLight : colors.textDim} />
              </TouchableOpacity>
              <TextInput style={[styles.input, { flex: 1 }]} value={opt} onChangeText={(v) => updateOption(i, v)} textAlign="right" />
            </View>
          );
        })}

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cta} onPress={addQuestion} activeOpacity={0.85}>
            <Ionicons name="add-circle-outline" size={18} color={colors.navyDeep} />
            <Text style={styles.ctaText}>إضافة سؤال</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.miniBtn} onPress={publish} activeOpacity={0.8}>
            <Ionicons name="rocket-outline" size={18} color={colors.sky} />
            <Text style={styles.miniBtnText}>حفظ ونشر</Text>
          </TouchableOpacity>
        </View>

        {feedback !== '' ? (
          <View style={{ marginTop: spacing.md }}>
            <StatusBanner tone={isError ? 'offline' : 'success'} message={feedback} />
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>أسئلة الاختبار ({questions.length})</Text>
        {questions.map((q, i) => (
          <View key={i} style={styles.questionItem}>
            <View style={styles.questionHeader}>
              <Text style={styles.questionText}>{i + 1}. {q.q}</Text>
              <TouchableOpacity onPress={() => removeQuestion(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="حذف السؤال">
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
            </View>
            <Text style={styles.questionMeta}>الإجابة الصحيحة: {q.opts[q.correct]}</Text>
          </View>
        ))}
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
  area: { minHeight: 84, lineHeight: 22, textAlignVertical: 'top' },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  radio: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  radioActive: { borderColor: colors.successBorder, backgroundColor: colors.successSoft },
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
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  questionItem: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 9,
    ...shadows.card,
  },
  questionHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  questionText: { flex: 1, color: colors.text, fontSize: font.sizes.small, fontWeight: '800', lineHeight: 22 },
  questionMeta: { color: colors.successLight, fontSize: font.sizes.micro, fontWeight: '700', marginTop: 6 },
});
