import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { signIn, signUp, enterDemoSession, AppSession } from '../services/authService';

export const AuthScreen: React.FC<{ onAuthed: (s: AppSession) => void }> = ({ onAuthed }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async () => {
    if (!identifier.trim() || !password) {
      setMsg('يرجى إدخال المعرف (البريد / كود الطالب / رقم الهاتف) وكلمة المرور.');
      return;
    }
    setLoading(true);
    setMsg('');
    if (mode === 'login') {
      const r = await signIn(identifier.trim(), password);
      setLoading(false);
      if (r.ok && r.session) onAuthed(r.session);
      else setMsg(r.error || 'فشل تسجيل الدخول');
    } else {
      const r = await signUp(identifier.trim(), password, name.trim() || 'طالب جديد');
      setLoading(false);
      setMsg(r.ok ? '✅ تم إنشاء الحساب — تحقق من بريدك ثم سجّل الدخول.' : r.error || 'فشل إنشاء الحساب');
    }
  };

  const quickDemo = async (role: AppSession['role']) => {
    setLoading(true);
    const s = await enterDemoSession(role);
    setLoading(false);
    onAuthed(s);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.glowTop} pointerEvents="none" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.logoFrame}>
            <Image source={require('../../assets/icon.png')} style={styles.logo} resizeMode="cover" />
          </View>
          <View style={styles.versionPill}>
            <Text style={styles.versionText}>الإصدار الجديد V2 · يعمل بالتوازي</Text>
          </View>
          <Text style={styles.title}>المدرسة الذكية V2</Text>
          <Text style={styles.sub}>منهجك التفاعلي بواجهة أسرع وأكثر وضوحاً للطلاب والمعلمين وأولياء الأمور.</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <TouchableOpacity style={[styles.tab, mode === 'login' && styles.tabActive]} onPress={() => { setMode('login'); setMsg(''); }}>
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>تسجيل الدخول</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tab, mode === 'signup' && styles.tabActive]} onPress={() => { setMode('signup'); setMsg(''); }}>
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>حساب جديد</Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' ? (
            <View style={styles.field}>
              <Ionicons name="person-outline" size={18} color={colors.textDim} />
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="الاسم الكامل"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Ionicons name="id-card-outline" size={18} color={colors.textDim} />
            <TextInput
              style={styles.input}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder={mode === 'login' ? 'البريد أو كود الطالب (STU-...) أو رقم الهاتف' : 'البريد الإلكتروني'}
              placeholderTextColor={colors.textMuted}
              textAlign="right"
              keyboardType={mode === 'signup' ? 'email-address' : 'default'}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <TouchableOpacity onPress={() => setShowPass(!showPass)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textDim} />
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="كلمة المرور"
              placeholderTextColor={colors.textMuted}
              textAlign="right"
              secureTextEntry={!showPass}
            />
          </View>

          {msg !== '' ? (
            <View style={styles.msgBox}>
              <Text style={styles.msg}>{msg}</Text>
            </View>
          ) : null}

          <TouchableOpacity style={styles.cta} onPress={submit} disabled={loading} activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color={colors.navyDeep} />
            ) : (
              <Text style={styles.ctaText}>{mode === 'login' ? 'دخول' : 'إنشاء حساب'}</Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>أو تجربة فورية بدون تسجيل</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.demoRow}>
            <TouchableOpacity style={styles.demoBtn} onPress={() => quickDemo('student')} disabled={loading}>
              <Text style={styles.demoBtnText}>🎓 طالب</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.demoBtn} onPress={() => quickDemo('teacher')} disabled={loading}>
              <Text style={styles.demoBtnText}>👨‍🏫 معلم</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.demoBtn} onPress={() => quickDemo('parent')} disabled={loading}>
              <Text style={styles.demoBtnText}>👪 ولي أمر</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.disclaimer}>
          تطبيق تعليمي مستقل غير تابع لأي جهة حكومية. المحتوى مستمد من المناهج الدراسية المتاحة عموماً.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  glowTop: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
  },
  content: { flexGrow: 1, padding: spacing.lg, justifyContent: 'center', paddingVertical: 32 },
  hero: { alignItems: 'center', marginBottom: spacing.xl },
  logoFrame: {
    width: 84,
    height: 84,
    borderRadius: 24,
    padding: 4,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    ...shadows.hero,
  },
  logo: { width: '100%', height: '100%', borderRadius: 20 },
  versionPill: {
    marginTop: 12,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  versionText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  title: { color: colors.text, fontSize: font.sizes.display, fontWeight: '800', textAlign: 'center', marginTop: 10 },
  sub: { color: colors.textSoft, fontSize: font.sizes.small, textAlign: 'center', lineHeight: 21, marginTop: 6, maxWidth: 320 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.hero,
    padding: spacing.lg,
    ...shadows.card,
  },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  tab: {
    flex: 1,
    minHeight: touch.min,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.navyAbyss,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
  },
  tabActive: { backgroundColor: colors.skySoft, borderColor: colors.skyBorder },
  tabText: { color: colors.textDim, fontSize: font.sizes.small, fontWeight: '700' },
  tabTextActive: { color: colors.sky, fontWeight: '800' },
  field: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.navyAbyss,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  input: { flex: 1, color: colors.text, fontSize: font.sizes.body, fontWeight: '600' },
  msgBox: {
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.sm,
    padding: 10,
    marginTop: 12,
  },
  msg: { color: colors.gold, fontSize: font.sizes.micro, fontWeight: '700', textAlign: 'center', lineHeight: 19 },
  cta: {
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.gold,
    borderRadius: radii.control,
    marginTop: spacing.lg,
    ...shadows.goldGlow,
  },
  ctaText: { color: colors.navyDeep, fontSize: font.sizes.title, fontWeight: '800' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.lg, marginBottom: spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700' },
  demoRow: { flexDirection: 'row', gap: 8 },
  demoBtn: {
    flex: 1,
    minHeight: touch.min,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
  },
  demoBtnText: { color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '800' },
  disclaimer: {
    color: colors.textMuted,
    fontSize: font.sizes.micro,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: spacing.lg,
    paddingHorizontal: 10,
  },
});
