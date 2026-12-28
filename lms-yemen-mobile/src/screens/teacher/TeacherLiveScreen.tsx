import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../../theme/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { StatusBanner } from '../../components/StateView';

const UPCOMING = [
  { name: 'فيزياء 10 — شعبة أ', time: '12:30', students: '28 طالباً' },
  { name: 'كيمياء 11 — شعبة ب', time: '14:00', students: '31 طالباً' },
];

const fmt = (s: number) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

export const TeacherLiveScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [inRoom, setInRoom] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<string[]>(['👩‍🎓 سارة: أستاذ، هل يمكن إعادة مثال السرعة؟']);
  const [summary, setSummary] = useState('');

  useEffect(() => {
    if (!inRoom) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [inRoom]);

  const start = () => {
    setInRoom(true);
    setSeconds(0);
    setSummary('');
  };

  const end = () => {
    setInRoom(false);
    setSummary(`✅ انتهت الحصة (${fmt(seconds)}) — تم حفظ الحضور (24 حاضر · 4 متأخر).`);
  };

  const shareScreen = () => {
    setChatLog((prev) => [...prev, '🖥️ تمت مشاركة شاشة الكتاب المدرسي مع الطلاب.']);
  };

  const sendChat = () => {
    const t = chatInput.trim();
    if (!t) return;
    setChatLog((prev) => [...prev, `👨‍🏫 أنت: ${t}`]);
    setChatInput('');
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={inRoom ? 'الحصة المباشرة' : 'الحصص المباشرة'}
        subtitle={inRoom ? `مباشر · ${fmt(seconds)}` : 'جدول القاعات الافتراضية'}
        onBack={onBack}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!inRoom ? (
          <View>
            {summary !== '' ? <StatusBanner tone="success" message={summary} /> : null}
            <View style={styles.session}>
              <View style={styles.kicker}>
                <View style={styles.liveDot} />
                <Text style={styles.kickerText}>حصة اليوم</Text>
              </View>
              <Text style={styles.sessionTitle}>فيزياء 10 — الحركة على خط مستقيم</Text>
              <Text style={styles.sessionBody}>الصف العاشر (أ) · 12:30 ظهراً · 28 طالباً · القاعة جاهزة</Text>
              <TouchableOpacity style={styles.cta} onPress={start} activeOpacity={0.85}>
                <Ionicons name="play" size={16} color={colors.navyDeep} />
                <Text style={styles.ctaText}>بدء الحصة الآن</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>الحصص القادمة</Text>
            {UPCOMING.map((c) => (
              <View key={c.name} style={styles.classCard}>
                <View style={styles.betweenRow}>
                  <Text style={styles.className}>{c.name}</Text>
                  <View style={styles.timePill}><Text style={styles.time}>{c.time}</Text></View>
                </View>
                <Text style={styles.meta}>{c.students} · القاعة الافتراضية</Text>
                <View style={styles.rowGap}>
                  <TouchableOpacity style={styles.miniBtn} onPress={start} activeOpacity={0.8}>
                    <Ionicons name="videocam-outline" size={15} color={colors.sky} />
                    <Text style={styles.miniBtnText}>بدء الحصة</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View>
            <View style={styles.grid}>
              {[
                ['👩‍🏫', 'المعلم — أنت'],
                ['🧑‍🎓', 'أحمد'],
                ['👩‍🎓', 'سارة'],
                ['🧑‍🎓', 'خالد'],
              ].map(([emoji, name], i) => (
                <View key={name} style={[styles.tile, i === 0 && styles.tileTeacher]}>
                  <Text style={styles.tileEmoji}>{emoji}</Text>
                  <Text style={styles.tileName}>{name}</Text>
                </View>
              ))}
            </View>

            <View style={styles.controls}>
              <TouchableOpacity style={[styles.controlBtn, mic && styles.controlOn]} onPress={() => setMic(!mic)}>
                <Ionicons name={mic ? 'mic' : 'mic-off'} size={17} color={mic ? colors.sky : colors.textDim} />
                <Text style={[styles.controlText, mic && { color: colors.sky }]}>الميكروفون</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.controlBtn, cam && styles.controlOn]} onPress={() => setCam(!cam)}>
                <Ionicons name={cam ? 'videocam' : 'videocam-off'} size={17} color={cam ? colors.sky : colors.textDim} />
                <Text style={[styles.controlText, cam && { color: colors.sky }]}>الكاميرا</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.controlBtn} onPress={shareScreen}>
                <Ionicons name="desktop-outline" size={17} color={colors.text} />
                <Text style={styles.controlText}>مشاركة الشاشة</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.controlBtn, styles.dangerBtn]} onPress={end}>
                <Ionicons name="stop-circle-outline" size={17} color={colors.danger} />
                <Text style={[styles.controlText, { color: colors.danger }]}>إنهاء الحصة</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>الحضور (28)</Text>
            <View style={styles.chipsRow}>
              {['✅ 24 حاضر', '⏳ 4 متأخر', '✋ 2 طلبوا الكلمة'].map((c) => (
                <View key={c} style={styles.chip}><Text style={styles.chipText}>{c}</Text></View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>الدردشة المباشرة</Text>
            <View style={styles.chatBox}>
              {chatLog.map((line, i) => (
                <Text key={i} style={styles.chatText}>{line}</Text>
              ))}
            </View>
            <View style={styles.chatInputRow}>
              <TextInput
                style={styles.chatInput}
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="أرسل ملاحظة للطلاب..."
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />
              <TouchableOpacity style={styles.sendBtn} onPress={sendChat} activeOpacity={0.85}>
                <Ionicons name="send" size={17} color={colors.navyDeep} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  session: {
    borderRadius: radii.hero,
    padding: 18,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    ...shadows.hero,
  },
  kicker: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.successLight },
  kickerText: { color: colors.successLight, fontSize: font.sizes.micro, fontWeight: '800' },
  sessionTitle: { color: colors.text, fontSize: font.sizes.hero, fontWeight: '800', marginTop: 10, lineHeight: 32 },
  sessionBody: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 21, marginTop: 4 },
  cta: {
    minHeight: touch.min + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    marginTop: 14,
    alignSelf: 'flex-start',
    ...shadows.goldGlow,
  },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.sm },
  classCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
    ...shadows.card,
  },
  betweenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  className: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  timePill: { backgroundColor: colors.skySoft, borderWidth: 1, borderColor: colors.skyBorder, borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  time: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  meta: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 4 },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 10 },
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
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48%',
    aspectRatio: 1.25,
    borderRadius: 18,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileTeacher: { borderColor: colors.goldBorder },
  tileEmoji: { fontSize: 30 },
  tileName: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 14 },
  controlBtn: {
    minHeight: touch.min + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    paddingHorizontal: 13,
  },
  controlOn: { backgroundColor: colors.skySoft, borderColor: colors.skyBorder },
  dangerBtn: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
  controlText: { color: colors.text, fontSize: font.sizes.micro, fontWeight: '800' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { color: colors.textSoft, fontSize: font.sizes.micro, fontWeight: '700' },
  chatBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    gap: 7,
  },
  chatText: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 21 },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  chatInput: {
    flex: 1,
    minHeight: touch.min + 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    color: colors.text,
    paddingHorizontal: 13,
  },
  sendBtn: {
    width: touch.min + 2,
    height: touch.min + 2,
    borderRadius: radii.control,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
