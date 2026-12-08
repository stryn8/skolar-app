import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '@/theme';
import { AppText } from './AppText';

/** Two thin lines with "OR" between them (old login screen). */
export function OrDivider() {
  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel="or">
      <View style={styles.line} />
      <AppText variant="caption" style={styles.text}>
        OR
      </AppText>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  line: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.dividerLine, opacity: 0.25 },
  text: { color: colors.dividerText },
});
