import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows } from '../theme/tokens';

export interface CourseCardData {
  id: string;
  slug?: string;
  emoji: string;
  tint: string;
  name: string;
  meta: string;
  progress: number;
  grade?: string;
  offlineReady?: boolean;
}

export const CourseCard: React.FC<{ data: CourseCardData; onPress?: (id: string) => void }> = ({ data, onPress }) => {
  const pct = Math.max(0, Math.min(100, Math.round(data.progress || 0)));
  const isComplete = pct >= 100;
  const barColor = isComplete ? colors.successLight : pct >= 70 ? colors.gold : colors.sky;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress?.(data.slug || data.id)}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={`${data.name} - ${pct}% مكتمل`}
    >
      <View style={[styles.icon, { backgroundColor: data.tint, borderColor: 'rgba(255,255,255,0.12)' }]}>
        <Text style={styles.emoji}>{data.emoji}</Text>
      </View>
      <View style={styles.meta}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>{data.name}</Text>
          {data.offlineReady ? (
            <View style={styles.offlineBadge}>
              <Ionicons name="cloud-done" size={12} color={colors.successLight} />
            </View>
          ) : null}
        </View>
        <Text style={styles.sub} numberOfLines={1}>{data.meta}</Text>
        <View style={styles.progressRow}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%`, backgroundColor: barColor }]} />
          </View>
          <Text style={[styles.pct, { color: barColor }]}>{pct}%</Text>
        </View>
      </View>
      <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 11,
    ...shadows.card,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 24 },
  meta: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, fontSize: font.sizes.body, fontWeight: '800', color: colors.text },
  offlineBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: { fontSize: font.sizes.micro, color: colors.textDim, fontWeight: '600', marginTop: 3 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  track: { flex: 1, height: 7, borderRadius: radii.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill },
  pct: { fontSize: font.sizes.micro, fontWeight: '800', minWidth: 34, textAlign: 'left' },
});
