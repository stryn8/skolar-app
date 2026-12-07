import { ActivityIndicator, Image, Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import { borders, colors, radii, spacing, touchTarget, type } from '@/theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'danger' | 'secondary' | 'google' | 'link';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: Variant;
  loading?: boolean;
}

const googleIcon = require('../../assets/icons/google.png');

/**
 * primary: green, uppercase label (port spec), the one main action of a step.
 * google: Google's dark button with the "G" (1 px stroke), full width, the main way in.
 * danger: red, for an action that undoes the plan for others (Cancel class).
 * secondary: slate outline, for quiet actions such as Sign out.
 * link: green text, for switching paths ("Use registration number instead", "Back").
 */
export function Button({ label, variant = 'primary', loading = false, disabled, ...rest }: ButtonProps) {
  const inactive = disabled || loading;
  const spinner = variant === 'google' ? colors.googleText : variant === 'primary' || variant === 'danger' ? colors.text : colors.primary;

  return (
    <Pressable
      hitSlop={variant === 'link' ? { top: 8, bottom: 8 } : undefined}
      {...rest}
      disabled={inactive}
      accessibilityRole={variant === 'link' ? 'link' : 'button'}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      android_ripple={variant === 'link' ? undefined : { color: colors.ripple, foreground: true }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && pressedStyles[variant],
        inactive && !loading && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={spinner} />
      ) : (
        <View style={styles.row}>
          {variant === 'google' && <Image source={googleIcon} style={styles.icon} accessibilityIgnoresInvertColors />}
          <AppText
            style={[
              type.button,
              (variant === 'primary' || variant === 'danger') && styles.upper,
              variant === 'google' && { color: colors.googleText },
              (variant === 'link' || variant === 'secondary') && { color: variant === 'link' ? colors.primary : colors.text },
              variant === 'link' && type.label,
            ]}
          >
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  primary: { backgroundColor: colors.primary, paddingVertical: spacing.m, paddingHorizontal: spacing.l },
  danger: { backgroundColor: colors.red, paddingVertical: spacing.m, paddingHorizontal: spacing.l },
  secondary: {
    borderWidth: borders.width,
    borderColor: colors.surface,
    paddingVertical: spacing.m - borders.width,
    paddingHorizontal: spacing.l,
  },
  google: {
    backgroundColor: colors.google,
    borderWidth: 1,
    borderColor: colors.googleStroke,
    paddingVertical: spacing.m - 1,
    paddingHorizontal: spacing.l,
  },
  // Links stay visually compact; hitSlop keeps the touch area at 48 dp.
  link: { alignSelf: 'center', minHeight: 32, paddingHorizontal: spacing.s },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  icon: { width: 20, height: 20 },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: colors.primaryPressed },
  danger: { opacity: 0.85 },
  secondary: { backgroundColor: colors.surface },
  google: { backgroundColor: colors.googlePressed },
  link: { opacity: 0.6 },
});
