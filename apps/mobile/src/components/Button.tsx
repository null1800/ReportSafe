import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  PressableProps,
} from 'react-native';
import { spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';
import { useThemeColors } from '../lib/useThemeColors';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon,
  onPress,
  ...rest
}) => {
  const theme = useThemeColors();
  const isDisabled = disabled || loading;
  const variantColor =
    variant === 'primary' ? theme.brandPrimary :
    variant === 'secondary' || variant === 'outline' || variant === 'ghost' ? theme.brandPrimary :
    theme.danger;
  const backgroundColor =
    variant === 'secondary' ? theme.brandPrimarySubtle :
    variant === 'primary' ? theme.brandPrimary :
    variant === 'danger' ? theme.danger :
    'transparent';
  const textColor = variant === 'primary' || variant === 'danger' ? theme.textInverse : theme.brandPrimary;

  const containerStyles = [
    styles.base,
    styles[variant],
    ...(variant === 'outline' ? [{ borderColor: variantColor }] : []),
    { backgroundColor },
    styles[`size_${size}`],
    isDisabled && styles.disabled,
    style,
  ];

  const textStyles = [
    styles.textBase,
    styles[`text_${variant}`],
    { color: textColor },
    styles[`textSize_${size}`],
    isDisabled && { color: theme.textDisabled },
    textStyle,
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        containerStyles,
        pressed && !isDisabled && styles.pressed,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={textColor}
        />
      ) : (
        <>
          {icon ? <>{icon}</> : null}
          <Text style={textStyles}>{title}</Text>
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    minHeight: tapTarget,
    gap: spacing[2],
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
  // Variants
  primary: {},
  secondary: {},
  outline: {
    borderWidth: 1.5,
  },
  danger: {},
  ghost: {
    backgroundColor: 'transparent',
  },
  // Sizes
  size_sm: {
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[3],
    minHeight: 36,
  },
  size_md: {
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    minHeight: tapTarget,
  },
  size_lg: {
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[6],
    minHeight: 56,
  },
  // Text
  textBase: {
    fontWeight: fontWeight.semibold,
    textAlign: 'center',
  },
  text_primary: {},
  text_secondary: {},
  text_outline: {},
  text_danger: {},
  text_ghost: {},
  textSize_sm: {
    fontSize: fontSize.sm,
  },
  textSize_md: {
    fontSize: fontSize.base,
  },
  textSize_lg: {
    fontSize: fontSize.lg,
  },
});
