import React from 'react';
import { View, Text, StyleSheet, ViewStyle, ActivityIndicator } from 'react-native';
import { spacing, fontSize, fontWeight } from '@reportsafe/ui-tokens';
import { Button } from './Button';
import { useThemeColors } from '../lib/useThemeColors';

// 1. Loading State
export interface LoadingStateProps {
  message?: string;
  style?: ViewStyle;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message = 'Loading…', style }) => {
  const colors = useThemeColors();
  return (
    <View style={[styles.stateContainer, style]} accessibilityRole="progressbar" accessibilityLabel={message}>
      <ActivityIndicator size="large" color={colors.brandPrimary} />
      <Text style={[styles.stateMessage, { color: colors.textSecondary }]}>{message}</Text>
    </View>
  );
};

// 2. Empty State
export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: string;
  actionTitle?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon = '📭',
  actionTitle,
  onAction,
  style,
}) => {
  const colors = useThemeColors();
  return (
    <View style={[styles.stateContainer, style]}>
      <Text style={styles.stateIcon}>{icon}</Text>
      <Text style={[styles.stateTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.stateDescription, { color: colors.textSecondary }]}>{description}</Text>
      {actionTitle && onAction && (
        <Button title={actionTitle} variant="outline" size="sm" onPress={onAction} style={styles.actionBtn} />
      )}
    </View>
  );
};

// 3. Error State
export interface ErrorStateProps {
  title?: string;
  message: string;
  retryTitle?: string;
  onRetry?: () => void;
  style?: ViewStyle;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  retryTitle = 'Try again',
  onRetry,
  style,
}) => {
  const colors = useThemeColors();
  return (
    <View style={[styles.stateContainer, style]} accessibilityRole="alert">
      <Text style={styles.stateIcon}>⚠️</Text>
      <Text style={[styles.errorTitle, { color: colors.danger }]}>{title}</Text>
      <Text style={[styles.stateDescription, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry && <Button title={retryTitle} variant="primary" size="sm" onPress={onRetry} style={styles.actionBtn} />}
    </View>
  );
};

const styles = StyleSheet.create({
  stateContainer: {
    padding: spacing[8],
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  stateIcon: {
    fontSize: 40,
    marginBottom: spacing[2],
  },
  stateTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  stateMessage: {
    fontSize: fontSize.base,
    textAlign: 'center',
    marginTop: spacing[2],
  },
  stateDescription: {
    fontSize: fontSize.sm,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: fontSize.sm * 1.5,
  },
  actionBtn: {
    marginTop: spacing[4],
  },
});
