import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, font } from '../theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const ProgressRing: React.FC<{ value: number; size?: number; stroke?: number; label?: string }> = ({
  value,
  size = 168,
  stroke = 13,
  label = 'إتقان عام',
}) => {
  const safeVal = Math.max(0, Math.min(100, Math.round(value || 0)));
  const progress = useRef(new Animated.Value(0)).current;
  const display = useRef(new Animated.Value(0)).current;

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ringColor = safeVal >= 85 ? colors.successLight : safeVal >= 60 ? colors.sky : colors.gold;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(progress, { toValue: safeVal, duration: 850, useNativeDriver: false }),
      Animated.timing(display, { toValue: safeVal, duration: 850, useNativeDriver: false }),
    ]).start();
  }, [safeVal, progress, display]);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 100],
    outputRange: [c, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.track} strokeWidth={stroke} />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={strokeDashoffset}
        />
      </Svg>
      <View style={styles.center}>
        <AnimatedText value={display} suffix="%" style={[styles.value, { color: ringColor }]} />
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
};

const AnimatedText: React.FC<{ value: Animated.Value; suffix: string; style: any }> = ({ value, suffix, style }) => {
  const [text, setText] = React.useState('0');
  useEffect(() => {
    const id = value.addListener((v) => setText(String(Math.round(v.value))));
    return () => value.removeListener(id);
  }, [value]);
  return <Text style={style}>{text}{suffix}</Text>;
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(14, 165, 233, 0.05)',
  },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 32, fontWeight: '800' },
  label: { fontSize: font.sizes.micro, color: colors.textDim, fontWeight: '700', marginTop: 2 },
});
