// One student on the attendance sheet. Gestures (CLAUDE.md, Gesture Handler 3 hook API):
// double tap = toggle absent (or "not submitted" on the Submissions tab), single tap = peek card,
// long press = student info. useExclusiveGestures lets the double tap win over the single tap.
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, useLongPressGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText } from '@/ui';

export interface RowProps {
  studentId: string;
  name: string;
  regNo: string;
  /** Green (present / submitted) or red (absent / not submitted). */
  good: boolean;
  goodText: string;
  badText: string;
  onToggle: (studentId: string) => void;
  onPeek: (studentId: string) => void;
  onInfo: (studentId: string) => void;
}

function Row({ studentId, name, regNo, good, goodText, badText, onToggle, onPeek, onInfo }: RowProps) {
  const doubleTap = useTapGesture({ numberOfTaps: 2, maxDelay: 280, runOnJS: true, onActivate: () => onToggle(studentId) });
  const singleTap = useTapGesture({ runOnJS: true, onActivate: () => onPeek(studentId) });
  const hold = useLongPressGesture({ minDuration: 450, runOnJS: true, onActivate: () => onInfo(studentId) });
  const gesture = useExclusiveGestures(hold, doubleTap, singleTap);
  const state = good ? goodText : badText;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[styles.row, good ? styles.good : styles.bad]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${regNo}, ${state}`}
        accessibilityHint="Open the actions menu to change the mark or see details."
        accessibilityActions={[
          { name: 'toggle', label: good ? `Mark ${badText.toLowerCase()}` : `Mark ${goodText.toLowerCase()}` },
          { name: 'activate', label: 'Show attendance so far' },
          { name: 'longpress', label: 'Show student info' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'toggle') onToggle(studentId);
          else if (e.nativeEvent.actionName === 'longpress') onInfo(studentId);
          else onPeek(studentId);
        }}
      >
        <View style={[styles.bar, { backgroundColor: good ? colors.primary : colors.red }]} />
        <View style={styles.text}>
          <AppText numberOfLines={1}>{name}</AppText>
          <AppText variant="caption" tone="muted">
            {regNo}
          </AppText>
        </View>
        <AppText variant="label" tone={good ? 'primary' : 'red'}>
          {state}
        </AppText>
      </Animated.View>
    </GestureDetector>
  );
}

export const StudentRow = memo(Row);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.m,
    paddingRight: spacing.l,
    borderRadius: radii.card,
    borderWidth: borders.width,
    overflow: 'hidden',
    minHeight: 64,
  },
  good: { borderColor: colors.surface },
  bad: { borderColor: colors.red, backgroundColor: colors.redTint },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2, marginLeft: spacing.s },
  text: { flex: 1 },
});
