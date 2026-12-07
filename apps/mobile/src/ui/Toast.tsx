// One small in-app toast for every message (rules: no react-native-snackbar).
// Later the attendance sheet uses `action` for "Undo".
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { colors, motion, radii, spacing, type } from '@/theme';
import { AppText } from './AppText';

export type ToastTone = 'neutral' | 'error' | 'success';

interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onPress: () => void };
}

interface ToastState {
  current: ToastMessage | null;
  /** Extra space a screen keeps clear at the bottom (a fixed Save bar), in dp. */
  lift: number;
  show: (message: string, options?: { tone?: ToastTone; action?: ToastMessage['action'] }) => void;
  hide: () => void;
}

let nextId = 1;

export const useToast = create<ToastState>((set) => ({
  current: null,
  lift: 0,
  show: (message, options) => set({ current: { id: nextId++, message, tone: options?.tone ?? 'neutral', action: options?.action } }),
  hide: () => set({ current: null }),
}));

/** Show a toast from anywhere (also outside React). */
export const toast = (message: string, options?: Parameters<ToastState['show']>[1]) => useToast.getState().show(message, options);

const barColor: Record<ToastTone, string | undefined> = {
  neutral: undefined,
  error: colors.red,
  success: colors.primary,
};

/** Mount once, in the root layout. */
export function ToastHost() {
  const current = useToast((s) => s.current);
  const lift = useToast((s) => s.lift);
  const hide = useToast((s) => s.hide);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();

  useEffect(() => {
    if (!current) return;
    const ms = current.message.length > 80 || current.action ? motion.toastLongMs : motion.toastMs;
    const timer = setTimeout(hide, ms);
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  const bar = barColor[current.tone];

  return (
    <View pointerEvents="box-none" style={[styles.layer, { bottom: keyboard > 0 ? keyboard + spacing.xl : insets.bottom + spacing.xl + lift }]}>
      <Animated.View
        key={current.id}
        entering={FadeInDown.duration(motion.standard)}
        exiting={FadeOutDown.duration(motion.quick)}
        style={styles.toast}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {bar && <View style={[styles.bar, { backgroundColor: bar }]} />}
        <Pressable onPress={hide} style={styles.body} accessibilityHint="Closes this message">
          <AppText style={type.label}>{current.message}</AppText>
        </Pressable>
        {current.action && (
          <Pressable
            onPress={() => {
              current.action?.onPress();
              hide();
            }}
            accessibilityRole="button"
            style={styles.action}
          >
            <AppText style={[type.label, { color: colors.primary }]}>{current.action.label}</AppText>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: spacing.page, right: spacing.page, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    overflow: 'hidden',
    elevation: 6,
  },
  bar: { width: 4 },
  body: { flex: 1, paddingVertical: spacing.m + 2, paddingHorizontal: spacing.l },
  action: { justifyContent: 'center', paddingHorizontal: spacing.l, minHeight: 48 },
});

/** Height of the on-screen keyboard (0 when hidden), so the toast sits above it. */
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** Keep toasts above a screen's fixed bottom bar while the screen is shown. */
export function useToastLift(height: number): void {
  useEffect(() => {
    useToast.setState({ lift: height });
    return () => useToast.setState({ lift: 0 });
  }, [height]);
}
