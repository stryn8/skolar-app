import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';

/** "Hello" above the first name in green (old dashboard header). */
export function HomeHeader({ name }: { name: string }) {
  const first = name.trim().split(/\s+/)[0] ?? name;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`Hello ${first}`}>
      <AppText>Hello</AppText>
      <AppText variant="name" tone="primary" style={styles.name}>
        {first}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // Lexend leaves more space before a letter at the larger name size, so it sat about 1 dp
  // right of "Hello"; pull it back so both left edges line up.
  name: { marginTop: -7, marginLeft: -1 },
});
