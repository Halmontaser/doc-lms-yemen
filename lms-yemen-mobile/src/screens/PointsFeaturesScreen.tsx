import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radii, shadows, spacing, touch } from '../theme/tokens';
import { ScreenHeader } from '../components/ScreenHeader';
import { getSyncedFeatures, getLiveGracePeriod, syncFeaturesFromServer, canAccessFeature, FeatureInfo } from '../services/featureService';
import { POINTS_RULES } from '../services/pointsService';

export const PointsFeaturesScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [points] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [features, setFeatures] = useState<FeatureInfo[]>(getSyncedFeatures());
  const [grace, setGrace] = useState<boolean>(getLiveGracePeriod());

  useEffect(() => {
    syncFeaturesFromServer().then(() => {
      setFeatures([...getSyncedFeatures()]);
      setGrace(getLiveGracePeriod());
    }).catch(() => {});
  }, []);

  return (
    <View style={styles.root}>
      <ScreenHeader title="الميزات والنقاط" subtitle="اقتصاد النقاط وإدارة الصلاحيات" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.pointsCard}>
          <Ionicons name="star" size={28} color={colors.gold} />
          <Text style={styles.pointsValue}>{points.toLocaleString('en-US')}</Text>
          <Text style={styles.pointsLabel}>رصيدك الحالي من النقاط</Text>
          {grace ? (
            <View style={styles.gracePill}>
              <Text style={styles.graceText}>🎁 الفترة الترويجية مفعّلة — لا تُخصم نقاط الآن</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>كيف تكسب النقاط</Text>
        {POINTS_RULES.filter((r) => r.kind === 'earn').map((r) => (
          <View key={r.id} style={styles.ruleRow}>
            <Text style={styles.ruleLabel}>{r.labelAr}</Text>
            <Text style={[styles.rulePoints, { color: colors.successLight }]}>+{r.points}</Text>
          </View>
        ))}

        <Text style={styles.subTitle}>استخدام النقاط</Text>
        {POINTS_RULES.filter((r) => r.kind === 'spend').map((r) => (
          <View key={r.id} style={styles.ruleRow}>
            <Text style={styles.ruleLabel}>{r.labelAr}</Text>
            <Text style={[styles.rulePoints, { color: colors.gold }]}>{r.points}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>حالة الميزات</Text>
        {features.map((f) => {
          const allowed = canAccessFeature(f.id, { points, subscribed });
          return (
            <View key={f.id} style={[styles.featureRow, !allowed && styles.featureLocked]}>
              <Text style={styles.featureIcon}>{f.icon}</Text>
              <View style={styles.featureMeta}>
                <Text style={styles.featureName}>{f.nameAr}</Text>
                <Text style={styles.featureDesc}>{f.descriptionAr}</Text>
              </View>
              <View style={[styles.stateBadge, allowed ? styles.stateOk : styles.stateLock]}>
                <Text style={[styles.featureState, { color: allowed ? colors.successLight : colors.gold }]}>
                  {allowed ? 'مفعّلة' : 'مقفلة'}
                </Text>
              </View>
            </View>
          );
        })}
        <View style={styles.toggleRow}>
          <Text style={styles.ruleLabel}>معاينة اشتراك بريميوم</Text>
          <TouchableOpacity style={[styles.toggleBtn, subscribed && styles.toggleBtnOn]} onPress={() => setSubscribed(!subscribed)}>
            <Text style={[styles.toggleText, subscribed && { color: colors.navyDeep }]}>{subscribed ? 'مفعّل' : 'غير مفعّل'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  pointsCard: {
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radii.hero,
    padding: 20,
    alignItems: 'center',
    ...shadows.hero,
  },
  pointsValue: { color: colors.gold, fontSize: 34, fontWeight: '800', marginTop: 4 },
  pointsLabel: { color: colors.textSoft, fontSize: font.sizes.small, fontWeight: '700', marginTop: 2 },
  gracePill: {
    marginTop: 10,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  graceText: { color: colors.successLight, fontSize: font.sizes.micro, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.section, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.sm },
  subTitle: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800', marginTop: spacing.md, marginBottom: 6 },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    padding: 13,
    marginBottom: 8,
  },
  ruleLabel: { color: colors.text, fontSize: font.sizes.small, fontWeight: '700' },
  rulePoints: { fontSize: font.sizes.small, fontWeight: '800' },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.card,
    padding: 13,
    marginBottom: 9,
    ...shadows.card,
  },
  featureLocked: { opacity: 0.78, borderColor: colors.goldBorder },
  featureIcon: { fontSize: 22 },
  featureMeta: { flex: 1, minWidth: 0 },
  featureName: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  featureDesc: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '600', marginTop: 3, lineHeight: 18 },
  stateBadge: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1 },
  stateOk: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
  stateLock: { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
  featureState: { fontSize: font.sizes.micro, fontWeight: '800' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    padding: 13,
    marginTop: spacing.md,
  },
  toggleBtn: {
    minHeight: touch.min - 4,
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
  },
  toggleBtnOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  toggleText: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '800' },
});
