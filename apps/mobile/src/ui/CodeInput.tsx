import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { borders, colors, radii, type } from '@/theme';
import { AppText } from './AppText';

const LENGTH = 6;

export interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
  /** Called once the sixth digit is in. */
  onComplete?: (code: string) => void;
  autoFocus?: boolean;
}

/**
 * Six cells over one hidden input, so paste and Android's code autofill both work.
 * Filled cells take a green border; the cell waiting for the next digit is white.
 */
export function CodeInput({ value, onChange, onComplete, autoFocus }: CodeInputProps) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: LENGTH }, (_, i) => {
          const digit = value[i];
          const current = focused && i === Math.min(value.length, LENGTH - 1);
          return (
            <View key={i} style={[styles.cell, digit !== undefined && styles.filled, current && !digit && styles.current]}>
              <AppText variant="code">{digit ?? ''}</AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, '').slice(0, LENGTH);
          onChange(digits);
          if (digits.length === LENGTH) onComplete?.(digits);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={LENGTH}
        caretHidden
        accessibilityLabel="6-digit code"
        accessibilityHint="Enter the code from the email"
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  cell: {
    flex: 1,
    aspectRatio: 0.82,
    maxHeight: 60,
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { borderColor: colors.primary },
  current: { borderColor: colors.text },
  hidden: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent', fontSize: type.code.fontSize },
});
