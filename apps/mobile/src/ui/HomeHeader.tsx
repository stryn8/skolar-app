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
  name: { marginTop: -7 },
});
