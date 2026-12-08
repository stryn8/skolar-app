import { StyleSheet, View, type ViewProps } from 'react-native';
import { borders, cardMaxWidth, colors, radii } from '@/theme';

/** The login card: 85% wide, 2 px slate border, radius 12, padding 24. */
export function Card({ style, ...rest }: ViewProps) {
  return <View {...rest} style={[styles.card, style]} />;
}

const styles = StyleSheet.create({
  card: {
    width: '85%',
    maxWidth: cardMaxWidth,
    padding: 24,
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.card,
    backgroundColor: colors.background,
  },
});
