import { Text, type TextProps } from 'react-native';
import { colors, type, type TypeVariant } from '@/theme';

const tones = {
  red: colors.red,
  amber: colors.amber,
  default: colors.text,
  muted: colors.muted,
  primary: colors.primary,
} as const;

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: keyof typeof tones;
}

/** The only text component: Lexend from the type scale, white by default. */
export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  return <Text maxFontSizeMultiplier={1.6} {...rest} style={[type[variant], { color: tones[tone] }, style]} />;
}
