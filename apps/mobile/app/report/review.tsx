import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { categoryLabels } from '@reportsafe/ui-tokens';
import { Stepper, Card, Button, Banner } from '../../src/components';
import { useReportContext } from '../../src/context/ReportContext';
import { citizenClient } from '../../src/lib/api';

const steps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];

export default function ReportReviewScreen() {
  const { draft, resetDraft, setSubmittedReceipt } = useReportContext();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!draft.category || !draft.description) {
      setError('Please complete all required fields before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const receipt = await citizenClient.submitReport({
        category: draft.category,
        description: draft.description,
        areaCode: draft.areaCode,
        exactLocation: draft.exactLocation,
      });

      setSubmittedReceipt(receipt);
      resetDraft();
      router.replace('/report/receipt');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit report to server. Please check your network connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stepper steps={steps} currentStep={3} style={styles.stepper} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.heading}>Review your report</Text>
          <Text style={styles.subheading}>
            Check your submission before sending. Once submitted, your reference and recovery secret will be generated.
          </Text>
        </View>

        {error && (
          <Banner
            variant="danger"
            title="Submission failed"
            message={error}
          />
        )}

        {/* Category summary */}
        <Card variant="default">
          <View style={styles.summaryItem}>
            <Text style={styles.label}>Category</Text>
            <Text style={styles.value}>
              {draft.category ? categoryLabels[draft.category] : 'Not selected'}
            </Text>
          </View>
        </Card>

        {/* Location summary */}
        <Card variant="default">
          <View style={styles.summaryItem}>
            <Text style={styles.label}>Location privacy</Text>
            <Text style={styles.value}>
              {draft.exactLocation
                ? 'Exact coordinates (Shared)'
                : `General area code: ${draft.areaCode || 'Unspecified area'}`}
            </Text>
          </View>
        </Card>

        {/* Description summary */}
        <Card variant="default">
          <View style={styles.summaryItem}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.descriptionValue}>{draft.description}</Text>
          </View>
        </Card>

        <Banner
          variant="info"
          title="Important receipt notice"
          message="After submitting, you will receive an RS-XXXX-XXXX reference and grouped base32 recovery secret. These are shown once and cannot be retrieved by staff if lost."
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={submitting ? 'Submitting anonymously…' : error ? 'Retry submission' : 'Submit report'}
          loading={submitting}
          disabled={submitting}
          onPress={handleSubmit}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  stepper: {
    paddingHorizontal: spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
  content: {
    padding: spacing[6],
    gap: spacing[4],
    paddingBottom: spacing[12],
  },
  header: {
    gap: spacing[2],
  },
  heading: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  subheading: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },
  summaryItem: {
    gap: spacing[1],
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  value: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  descriptionValue: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: fontSize.sm * 1.5,
    marginTop: 2,
  },
  footer: {
    padding: spacing[6],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
