import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { borders, colors, radii, spacing, type } from '@/theme';
import { AppText } from './AppText';

export interface TextFieldProps extends TextInputProps {
  label: string;
  ref?: Ref<TextInputInstance>;
}

/** Label above a slate-bordered input; the border turns green while it has focus. */
export function TextField({ label, ref, onFocus, onBlur, style, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <AppText variant="label" nativeID={`${label}-label`}>
        {label}
      </AppText>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityLabelledBy={`${label}-label`}
        placeholderTextColor={colors.muted}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        maxFontSizeMultiplier={1.6}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.focused, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.s },
  input: {
    ...type.body,
    color: colors.text,
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.control,
    paddingHorizontal: spacing.m - 2,
    paddingVertical: spacing.m - 2,
    minHeight: 48,
  },
  focused: { borderColor: colors.primary },
});
