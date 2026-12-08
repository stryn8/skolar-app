import type { Zone } from '@skolar/shared';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { formatPercent } from '@/lib/format';
import { colors, motion, zoneColors } from '@/theme';
import { AppText } from './AppText';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface RingProps {
  /** 0 to 100, or null before the first class. */
  percent: number | null;
  zone: Zone | null;
  /** Outer diameter in dp. */
  size: number;
  stroke: number;
  /** Small line under the value, such as "Overall". */
  label?: string;
  /** Grade rings: text in the centre in place of the percentage (such as "8.33" or "A"). */
  display?: string;
  /** Grade rings: arc colour in place of the zone colour. */
  color?: string;
  /** Grade rings: what a screen reader says in place of the attendance wording. */
  accessibilityLabel?: string;
}

/**
 * Attendance ring (port spec): zone-coloured arc over a faint track, value with 2 decimals.
 * The arc fills from 0 once per value; reduce motion shows it filled at once.
 */
export function Ring({ percent, zone, size, stroke, label, display, color: colorOverride, accessibilityLabel }: RingProps) {
  const reduceMotion = useReducedMotion();
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const target = Math.max(0, Math.min(100, percent ?? 0)) / 100;
  const progress = useSharedValue(reduceMotion ? target : 0);

  useEffect(() => {
    progress.value = reduceMotion
      ? target
      : withTiming(target, { duration: motion.ring, easing: Easing.out(Easing.cubic) });
  }, [target, reduceMotion, progress]);

  const arc = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - progress.value) }));
  const color = colorOverride ?? (zone ? zoneColors[zone] : colors.muted);
  const valueSize = Math.round(size * 0.15);

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        accessibilityLabel ?? `${label ? `${label} ` : ''}attendance ${percent === null ? 'not started' : `${percent.toFixed(2)} percent`}`
      }
    >
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeOpacity={0.1} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={arc}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.centre} pointerEvents="none">
        <AppText style={{ fontSize: valueSize, lineHeight: Math.round(valueSize * 1.25) }} maxFontSizeMultiplier={1.2}>
          {display ?? formatPercent(percent)}
        </AppText>
        {label ? (
          <AppText variant="caption" tone="muted" maxFontSizeMultiplier={1.2}>
            {label}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
