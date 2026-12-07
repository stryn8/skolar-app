import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ApiError, NetworkError } from '@/lib/api';
import { colors, spacing } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

/** First load: a spinner with a line that explains a slow start (the free server wakes up). */
export function Loading({ message = 'Loading your attendance…' }: { message?: string }) {
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.primary} />
      <AppText variant="small" tone="muted" style={styles.center}>
        {message}
      </AppText>
    </View>
  );
}

/** Load failed and nothing is cached: say what happened and offer a retry. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message =
    error instanceof NetworkError
      ? 'Cannot reach Skolar. Check your connection and try again.'
      : error instanceof ApiError
        ? error.message
        : 'Something went wrong while loading.';
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <AppText style={styles.center}>{message}</AppText>
      <Button variant="secondary" label="Try again" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingVertical: spacing.xxl, gap: spacing.l, alignItems: 'stretch' },
  center: { textAlign: 'center' },
});
