// Floating bottom tab bar (port spec section 3.6): centred, 55 high, radius 10, slate, about 6%
// of the screen above the bottom, icons only (green when active). Screens under it add
// useTabBarSpace() to their bottom padding so the last item is never hidden.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type PressableProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';
import { TabIcon, type TabIconName } from './TabIcon';

const HEIGHT = 55;

/** Distance from the bottom of the screen to the bar. */
function useBarBottom() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return Math.max(Math.round(height * 0.06) - spacing.l, insets.bottom + spacing.s);
}

/** Bottom padding for a scrolling screen that sits under the bar. */
export function useTabBarSpace() {
  return useBarBottom() + HEIGHT + spacing.l;
}

export function FloatingTabBar({ children }: { children: ReactNode }) {
  const bottom = useBarBottom();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <View style={[styles.bar, { width: Math.min(width - 2 * spacing.page, 360) }]} accessibilityRole="tablist">
        {children}
      </View>
    </View>
  );
}

export type TabButtonProps = Omit<PressableProps, 'children'> & { icon: TabIconName; label: string; isFocused?: boolean; badge?: boolean };

/** One icon in the bar. TabTrigger (asChild) passes isFocused and the press handlers. */
export function TabButton({ icon, label, isFocused, badge, ...rest }: TabButtonProps) {
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <TabIcon name={icon} color={isFocused ? colors.primary : colors.muted} />
      {badge ? <View style={styles.badge} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    height: HEIGHT,
    borderRadius: 10,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.s,
    elevation: 8,
  },
  button: { flex: 1, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  badge: { position: 'absolute', top: 12, right: '28%', width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
});
