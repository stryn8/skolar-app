import { StyleSheet, View } from 'react-native';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';

/** The dashboard card's left half from the old app: label in light white, value in green. */
export function ProfilePanel({ title, rows }: { title: string; rows: Array<[label: string, value: string]> }) {
  return (
    <View style={styles.panel}>
      <AppText variant="title">{title}</AppText>
      <View style={styles.rows}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
            <AppText variant="bodyLight">{label}</AppText>
            <AppText tone="primary">{value}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.panel,
    padding: spacing.l,
    gap: spacing.m,
  },
  rows: { gap: spacing.s },
  row: { gap: 0 },
});
