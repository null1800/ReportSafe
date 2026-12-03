import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, categoryLabels } from '@reportsafe/ui-tokens';
import { Stepper, Card, Button, Banner } from '../../src/components';
import { ScreenHeader, StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';
import { citizenClient } from '../../src/lib/api';
import { formatAreaCode } from '../../src/lib/format';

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
      if (err instanceof Error) {
        if (err.message === 'Network request failed' || err.message.toLowerCase().includes('fetch')) {
          setError('Cannot reach the ReportSafe server. Start the API on port 3001 and check that the app uses a reachable API address.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Failed to submit report to server. Please check your network connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stepper steps={steps} currentStep={3} style={styles.stepper} />

      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title="Review your report"
          description="Check your submission before sending. Once submitted, your reference and recovery secret will be generated."
        />

        {error && <Banner variant="danger" title="Submission failed" message={error} />}

        <Card variant="default" style={styles.summary}>
          <View style={styles.row}>
            <Text style={styles.label}>Category</Text>
            <Text style={styles.value}>
              {draft.category ? categoryLabels[draft.category] : 'Not selected'}
            </Text>
          </View>

          <View style={[styles.row, styles.rowDivider]}>
            <Text style={styles.label}>Location</Text>
            <Text style={styles.value}>
              {draft.exactLocation
                ? 'Exact coordinates shared'
                : `General area: ${formatAreaCode(draft.areaCode)}`}
            </Text>
          </View>

          <View style={[styles.row, styles.rowDivider]}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.description}>{draft.description}</Text>
          </View>
        </Card>

        <Banner
          variant="info"
          title="Important receipt notice"
          message="After submitting, you will receive an RS-XXXX-XXXX reference and grouped base32 recovery secret. These are shown once and cannot be retrieved by staff if lost."
        />
      </ScrollView>

      <StepFooter>
        <Button
          title={submitting ? 'Submitting anonymously…' : error ? 'Retry submission' : 'Submit report'}
          loading={submitting}
          disabled={submitting}
          onPress={handleSubmit}
        />
      </StepFooter>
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
    gap: spacing[5],
    paddingBottom: spacing[8],
  },
  summary: {
    gap: 0,
  },
  row: {
    gap: spacing[1],
    paddingVertical: spacing[3],
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  value: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  description: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: fontSize.sm * 1.5,
  },
});
