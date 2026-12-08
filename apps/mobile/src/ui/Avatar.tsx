import { Pressable, StyleSheet } from 'react-native';
import { colors } from '@/theme';
import { AppText } from './AppText';

/** Round profile button with the first letter (photos come later as signed URLs). */
export function Avatar({ name, size = 38, onPress }: { name: string; size?: number; onPress?: () => void }) {
  const letter = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Profile"
      hitSlop={5}
      style={({ pressed }) => [styles.circle, { width: size, height: size, borderRadius: size / 2 }, pressed && styles.pressed]}
    >
      <AppText variant="label" tone="primary">
        {letter}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
