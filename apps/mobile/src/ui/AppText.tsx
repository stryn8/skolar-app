import { Text, type TextProps } from 'react-native';
import { colors, type, type TypeVariant } from '@/theme';

const tones = {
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
  return <Text {...rest} style={[type[variant], { color: tones[tone] }, style]} maxFontSizeMultiplier={1.6} />;
}
