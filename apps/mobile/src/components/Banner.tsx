import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import type { ColorTokens } from '@reportsafe/ui-tokens';
import { useThemeColors } from '../lib/useThemeColors';

export type BannerVariant = 'info' | 'warning' | 'danger' | 'success';

export interface BannerProps {
  title?: string;
  message: string;
  variant?: BannerVariant;
  icon?: React.ReactElement;
  style?: ViewStyle;
}

const getBannerConfig = (colors: ColorTokens): Record<BannerVariant, { bg: string; border: string; text: string; iconSymbol: string }> => ({
  info: {
    bg: colors.brandPrimarySubtle,
    border: colors.brandPrimary,
    text: colors.brandPrimary,
    iconSymbol: 'ℹ',
  },
  warning: {
    bg: colors.warningSubtle,
    border: colors.warning,
    text: colors.statusInProgress,
    iconSymbol: '⚠',
  },
  danger: {
    bg: colors.dangerSubtle,
    border: colors.danger,
    text: colors.danger,
    iconSymbol: '✕',
  },
  success: {
    bg: colors.successSubtle,
    border: colors.success,
    text: colors.success,
    iconSymbol: '✓',
  },
});

export const Banner: React.FC<BannerProps> = ({
  title,
  message,
  variant = 'info',
  icon,
  style,
}) => {
  const colors = useThemeColors();
  const config = getBannerConfig(colors)[variant];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: config.bg, borderColor: config.border },
        style,
      ]}
      accessibilityRole="alert"
    >
      <View style={styles.iconContainer}>
        {icon ? icon : <Text style={[styles.defaultIcon, { color: config.text }]}>{config.iconSymbol}</Text>}
      </View>
      <View style={styles.content}>
        {title && <Text style={[styles.title, { color: config.text }]}>{title}</Text>}
        <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing[3],
    gap: spacing[3],
    alignItems: 'flex-start',
  },
  iconContainer: {
    marginTop: 2,
  },
  defaultIcon: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  content: {
    flex: 1,
    gap: spacing[1],
  },
  title: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  message: {
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * 1.5,
  },
});
