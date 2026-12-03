import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, ViewProps, Pressable, PressableProps } from 'react-native';
import { colors, spacing, radii } from '@reportsafe/ui-tokens';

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
  const cardStyle = [
    styles.base,
    styles[variant],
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
    backgroundColor: colors.surfaceDefault,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  raised: {
    backgroundColor: colors.surfaceRaised,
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
    borderColor: colors.borderDefault,
  },
  pressed: {
    opacity: 0.85,
  },
});
