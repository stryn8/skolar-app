// Bottom sheet for short tasks (peek card, student info, class changes). Built on Modal;
// tapping outside or the back button closes it.
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';
import { Chip } from './Chip';

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title?: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.fill}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.l }]} accessibilityViewIsModal>
          <View style={styles.grabber} />
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
            {title ? (
              <AppText variant="heading" accessibilityRole="header">
                {title}
              </AppText>
            ) : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** A labelled row of choice chips that scrolls sideways. */
export function ChoiceRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string; disabled?: boolean; a11y?: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.choice}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {options.map((o) => (
          <Chip
            key={String(o.value)}
            label={o.label}
            selected={o.value === value}
            disabled={o.disabled}
            accessibilityLabel={o.a11y}
            onPress={() => onChange(o.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.panel,
    borderTopRightRadius: radii.panel,
    borderTopWidth: borders.width,
    borderColor: colors.surface,
    maxHeight: '88%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.surface, marginTop: spacing.s },
  body: { padding: spacing.page, paddingTop: spacing.m, gap: spacing.l },
  choice: { gap: spacing.s },
  chips: { gap: spacing.s, paddingRight: spacing.page },
});
