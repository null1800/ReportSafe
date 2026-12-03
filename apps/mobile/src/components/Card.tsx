import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, ViewProps, Pressable, PressableProps } from 'react-native';
import { spacing, radii } from '@reportsafe/ui-tokens';
import { useThemeColors } from '../lib/useThemeColors';

export interface CardProps {
  children: ViewProps['children'];
  variant?: 'default' | 'raised' | 'outlined';
  style?: StyleProp<ViewStyle>;
  onPress?: PressableProps['onPress'];
  accessibilityLabel?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  style,
  onPress,
  accessibilityLabel,
}) => {
  const colors = useThemeColors();
  const cardStyle = [
    styles.base,
    styles[variant],
    variant === 'default' && { backgroundColor: colors.surfaceDefault, borderColor: colors.borderDefault },
    variant === 'raised' && { backgroundColor: colors.surfaceRaised, shadowColor: colors.textPrimary },
    variant === 'outlined' && { borderColor: colors.borderDefault },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          pressed && styles.pressed,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.xl,
    padding: spacing[4],
  },
  default: {
    borderWidth: 1,
  },
  raised: {
    // Android elevation & iOS shadow
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
  },
  pressed: {
    opacity: 0.85,
  },
});
