import { Pressable, StyleSheet } from 'react-native';
import { colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';

/** Choice chip (port spec): selected is filled green, others outlined; disabled ones are faded. */
export function Chip({
  label,
  selected,
  onPress,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, selected ? styles.selected : styles.idle, pressed && !selected && styles.pressed, disabled && styles.disabled]}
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
  disabled: { opacity: 0.3 },
});
