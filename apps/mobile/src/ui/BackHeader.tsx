import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, touchTarget } from '@/theme';
import { AppText } from './AppText';

const backIcon = require('../../assets/icons/back.png');

/** Back button and the screen title, for screens opened from a home screen. */
export function BackHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.s }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Image source={backIcon} style={styles.icon} tintColor={colors.text} />
      </Pressable>
      <AppText variant="heading" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.s, paddingBottom: spacing.s, gap: spacing.xs },
  back: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: touchTarget / 2 },
  pressed: { backgroundColor: colors.surface },
  icon: { width: 18, height: 18 },
  title: { flex: 1 },
});
