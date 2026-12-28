import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';

const POSTS = [
  { author: 'أحمد محمد', time: 'منذ 10 د', body: 'ملخص قوانين الحركة للوحدة الثانية — شاركته للجميع للمراجعة قبل الاختبار.', likes: 12, liked: false },
  { author: 'سارة علي', time: 'منذ ساعة', body: 'سؤال: ما الفرق بين السرعة المتوسطة واللحظية مع مثال بسيط؟', likes: 5, liked: false },
];

export const SocialScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [posts, setPosts] = useState(POSTS);

  const toggleLike = (index: number) => {
    setPosts((prev) =>
      prev.map((p, i) => (i === index ? { ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 } : p))
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="ملتقى الطلاب" subtitle="تبادل الملخصات والأسئلة" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {posts.map((p, i) => (
          <View key={i} style={styles.card}>
            <View style={styles.authorRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{p.author[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.author}>{p.author}</Text>
                <Text style={styles.time}>{p.time}</Text>
              </View>
            </View>
            <Text style={styles.body}>{p.body}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.miniBtn, p.liked && styles.miniBtnLiked]} onPress={() => toggleLike(i)} activeOpacity={0.78}>
                <Ionicons name={p.liked ? 'heart' : 'heart-outline'} size={16} color={p.liked ? colors.danger : colors.sky} />
                <Text style={[styles.miniBtnText, p.liked && { color: colors.danger }]}>{p.likes}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniBtn} activeOpacity={0.78}>
                <Ionicons name="chatbubble-outline" size={16} color={colors.sky} />
                <Text style={styles.miniBtnText}>تعليق</Text>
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
    padding: 15,
    marginBottom: 11,
    ...shadows.card,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.sky, fontSize: font.sizes.body, fontWeight: '800' },
  author: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800' },
  time: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600' },
  body: { color: colors.textSoft, fontSize: font.sizes.small, lineHeight: 22, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  miniBtn: {
    minHeight: touch.min - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.skySoft,
    borderWidth: 1,
    borderColor: colors.skyBorder,
    borderRadius: radii.control,
    paddingHorizontal: 14,
  },
  miniBtnLiked: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
});
