import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';

const CONTACTS = [
  { name: 'أ. سارة الحميري', role: 'معلمة الفيزياء', online: true },
  { name: 'أحمد محمد', role: 'زميل الصف العاشر', online: true },
  { name: 'دعم المنصة', role: 'مساعدة تقنية', online: false },
];

export const ChatScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [room, setRoom] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ text: string; mine: boolean }[]>([
    { text: '👋 أهلاً! كيف أقدر أساعدك اليوم؟', mine: false },
  ]);
  const [input, setInput] = useState('');

  const open = (name: string) => {
    setRoom(name);
    setMessages([{ text: `👋 أهلاً! أنا ${name}. كيف أقدر أساعدك؟`, mine: false }]);
  };

  const send = () => {
    const q = input.trim();
    if (!q) return;
    setMessages((m) => [
      ...m,
      { text: q, mine: true },
      { text: 'تم استلام رسالتك وسيتم الرد قريباً.', mine: false },
    ]);
    setInput('');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={room || 'المحادثات'}
        subtitle={room ? 'محادثة مباشرة' : 'جهات الاتصال'}
        onBack={() => (room ? setRoom(null) : onBack())}
      />
      {!room ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {CONTACTS.map((c) => (
            <TouchableOpacity key={c.name} style={styles.contact} onPress={() => open(c.name)} activeOpacity={0.8}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{c.name[0]}</Text>
                <View style={[styles.dot, { backgroundColor: c.online ? colors.successLight : colors.textMuted }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactText}>{c.name}</Text>
                <Text style={styles.contactSub}>{c.role}</Text>
              </View>
              <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.room}>
          <ScrollView style={styles.messages} contentContainerStyle={{ padding: spacing.lg }}>
            {messages.map((m, i) => (
              <View key={i} style={[styles.bubble, m.mine ? styles.bubbleUser : styles.bubbleAi]}>
                <Text style={styles.bubbleText}>{m.text}</Text>
              </View>
            ))}
          </ScrollView>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="اكتب رسالة..."
              placeholderTextColor={colors.textMuted}
              textAlign="right"
            />
            <TouchableOpacity style={styles.sendBtn} onPress={send} activeOpacity={0.85}>
              <Ionicons name="send" size={18} color={colors.navyDeep} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg },
  contact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 10,
    ...shadows.card,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: { color: colors.sky, fontSize: font.sizes.title, fontWeight: '800' },
  dot: { position: 'absolute', bottom: -1, left: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.surface },
  contactText: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  contactSub: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 2 },
  room: { flex: 1 },
  messages: { flex: 1 },
  bubble: { maxWidth: '84%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 10 },
  bubbleAi: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignSelf: 'flex-start' },
  bubbleUser: { backgroundColor: colors.skySoft, borderWidth: 1, borderColor: colors.skyBorder, alignSelf: 'flex-end' },
  bubbleText: { color: colors.text, fontSize: font.sizes.small, lineHeight: 21 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.md,
    backgroundColor: colors.navyAbyss,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    color: colors.text,
    paddingHorizontal: 14,
    minHeight: touch.min + 2,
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
