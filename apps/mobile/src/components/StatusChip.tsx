import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import type { ReportStatus } from '@reportsafe/ui-tokens';
import { statusLabels } from '@reportsafe/ui-tokens';

export interface StatusChipProps {
  status: ReportStatus;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const statusConfig: Record<
  ReportStatus,
  { bg: string; text: string; icon: string }
> = {
  new: {
    bg: colors.statusNewBg,
    text: colors.statusNew,
    icon: '●',
  },
  in_progress: {
    bg: colors.statusInProgressBg,
    text: colors.statusInProgress,
    icon: '◐',
  },
  resolved: {
    bg: colors.statusResolvedBg,
    text: colors.statusResolved,
    icon: '✓',
  },
  rejected: {
    bg: colors.statusRejectedBg,
    text: colors.statusRejected,
    icon: '✕',
  },
};

export const StatusChip: React.FC<StatusChipProps> = ({
  status,
  style,
  textStyle,
}) => {
  const config = statusConfig[status] ?? statusConfig.new;
  const label = statusLabels[status] ?? status;

  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: config.bg },
        style,
      ]}
      accessibilityRole="text"
      accessibilityLabel={`Status: ${label}`}
    >
      <Text style={[styles.dot, { color: config.text }]}>{config.icon}</Text>
      <Text style={[styles.label, { color: config.text }, textStyle]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[3],
    borderRadius: radii.full,
    gap: spacing[1],
  },
  dot: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
});
