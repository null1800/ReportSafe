import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';

export interface StepItem {
  title: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentStep: number; // 0-indexed
  style?: ViewStyle;
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStep,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.stepsRow}>
        {steps.map((step, idx) => {
          const isCompleted = idx < currentStep;
          const isCurrent = idx === currentStep;

          return (
            <React.Fragment key={step.title}>
              {/* Connector line between steps */}
              {idx > 0 && (
                <View
                  style={[
                    styles.connector,
                    (isCompleted || isCurrent) && styles.connectorActive,
                  ]}
                />
              )}

              {/* Step indicator node */}
              <View style={styles.stepNodeContainer}>
                <View
                  style={[
                    styles.stepCircle,
                    isCompleted && styles.circleCompleted,
                    isCurrent && styles.circleCurrent,
                  ]}
                  accessibilityLabel={`Step ${idx + 1} of ${steps.length}: ${step.title}`}
                  accessibilityState={{ selected: isCurrent }}
                >
                  <Text
                    style={[
                      styles.stepNumber,
                      (isCompleted || isCurrent) && styles.stepNumberActive,
                    ]}
                  >
                    {isCompleted ? '✓' : idx + 1}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    isCurrent && styles.stepLabelCurrent,
                  ]}
                  numberOfLines={1}
                >
                  {step.title}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing[3],
    width: '100%',
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepNodeContainer: {
    alignItems: 'center',
    gap: spacing[1],
    minWidth: 48,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCurrent: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  circleCompleted: {
    borderColor: colors.success,
    backgroundColor: colors.success,
  },
  stepNumber: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  stepNumberActive: {
    color: colors.textInverse,
  },
  stepLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    maxWidth: 72,
    textAlign: 'center',
  },
  stepLabelCurrent: {
    color: colors.textPrimary,
    fontWeight: fontWeight.semibold,
  },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: colors.borderDefault,
    marginHorizontal: spacing[1],
    marginBottom: 16,
  },
  connectorActive: {
    backgroundColor: colors.brandPrimary,
  },
});
