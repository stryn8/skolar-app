import { Pressable, StyleSheet } from 'react-native';
import { colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';

/** Subject filter chip (port spec): selected is filled green, others outlined. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, selected ? styles.selected : styles.idle, pressed && !selected && styles.pressed]}
    >
      <AppText variant="label" style={{ color: selected ? colors.background : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: radii.card, paddingVertical: spacing.s + 2, paddingHorizontal: spacing.l + 2 },
  selected: { backgroundColor: colors.primary },
  idle: { borderWidth: 1, borderColor: colors.surface },
  pressed: { backgroundColor: colors.surface },
});
