import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, categoryLabels } from '@reportsafe/ui-tokens';
import { Card, Button, Banner, PhotoAttachment } from '../../src/components';
import { StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';
import { citizenClient } from '../../src/lib/api';
import { formatAreaCode } from '../../src/lib/format';

export default function ReportReviewScreen() {
  const { draft, resetDraft, setSubmittedReceipt } = useReportContext();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evidenceProgress, setEvidenceProgress] = useState('');
  const [pendingEvidence, setPendingEvidence] = useState<Awaited<ReturnType<typeof citizenClient.submitReport>> | null>(null);
  const [uploadedPhotoCount, setUploadedPhotoCount] = useState(0);

  const handleSubmit = async () => {
    if (!draft.category || !draft.description) {
      setError('Please complete all required fields before submitting.');
      return;
    }
    if (!draft.areaCode) {
      setError('Select a supported reporting area before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const isRetryingEvidence = pendingEvidence !== null;
      const receipt = pendingEvidence ?? await citizenClient.submitReport({
        category: draft.category,
        description: draft.description,
        areaCode: draft.areaCode,
        locationLabel: draft.locationLabel,
        exactLocation: draft.exactLocation,
      });
      setPendingEvidence(receipt);

      for (let index = isRetryingEvidence ? uploadedPhotoCount : 0; index < draft.photos.length; index += 1) {
        const photo = draft.photos[index]!;
        setEvidenceProgress(`Uploading photo ${index + 1} of ${draft.photos.length}…`);
        await citizenClient.uploadEvidence(receipt.publicReference, receipt.recoverySecret, {
          uri: photo.uri,
          name: `report-photo-${index + 1}.jpg`,
          type: 'image/jpeg',
        });
        setUploadedPhotoCount(index + 1);
      }
      setEvidenceProgress('');

      setSubmittedReceipt(receipt);
      setPendingEvidence(null);
      setUploadedPhotoCount(0);
      resetDraft();
      router.replace('/report/receipt');
    } catch (err: unknown) {
      if (err instanceof Error) {
        if (err.message === 'Network request failed' || err.message.toLowerCase().includes('fetch')) {
          setError(pendingEvidence
            ? `The report was created, but a photo could not upload. Tap retry to continue attaching it. ${err.message}`
            : 'Cannot reach the ReportSafe server. Start the API on port 3001 and check that the app uses a reachable API address.');
        } else {
          setError(pendingEvidence
            ? `The report was created, but a photo could not upload. Tap retry to continue attaching it. ${err.message}`
            : err.message);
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
      <View style={styles.hero}>
        <View style={styles.heroTopRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={18} color="#D6E3FF" />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.stepCount}>STEP 4 OF 4</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Review your report</Text>
          <Text style={styles.heroDescription}>
            Check your submission before sending. Once submitted, a reference and recovery secret will be generated.
          </Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Report progress"
          accessibilityValue={{ min: 0, max: 100, now: 100 }}
          style={styles.progressTrack}
        >
          <View style={styles.progressValue} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {error && <Banner variant="danger" title="Submission failed" message={error} />}
        {evidenceProgress ? <Banner variant="info" title="Uploading evidence" message={evidenceProgress} /> : null}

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
                ? `Exact coordinates shared: ${draft.exactLocation.latitude.toFixed(7)}, ${draft.exactLocation.longitude.toFixed(7)}${draft.locationLabel ? ` · ${draft.locationLabel}` : ''}${draft.exactLocation.accuracyMeters != null ? ` · ±${Math.round(draft.exactLocation.accuracyMeters)} m` : ''}${draft.exactLocation.capturedAt ? ` · Captured ${new Date(draft.exactLocation.capturedAt).toLocaleString()}` : ''}`
                : `General area: ${formatAreaCode(draft.areaCode)}`}
            </Text>
          </View>

          <View style={[styles.row, styles.rowDivider]}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.description}>{draft.description}</Text>
          </View>
          {draft.photos.map((photo, index) => (
            <View key={`${photo.uri}-${index}`} style={[styles.row, styles.rowDivider]}>
              <Text style={styles.label}>Evidence photo {index + 1}</Text>
              <PhotoAttachment photos={[photo]} onPhotosSelected={() => undefined} readOnly />
            </View>
          ))}
        </Card>

        <Banner
          variant="info"
          title="Important receipt notice"
          message="After submitting, you will receive an RS-XXXX-XXXX reference and grouped base32 recovery secret. These are shown once and cannot be retrieved by staff if lost."
        />
      </ScrollView>

      <StepFooter>
        <Button
          title={submitting ? (evidenceProgress || 'Submitting anonymously…') : error ? 'Retry' : 'Submit report'}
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
  hero: {
    backgroundColor: '#0B1F3A',
    paddingHorizontal: spacing[6],
    paddingTop: spacing[4],
    paddingBottom: spacing[4],
    gap: spacing[4],
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    minHeight: 32,
  },
  backText: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  stepCount: {
    color: '#D6E3FF',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    lineHeight: 28,
  },
  heroDescription: {
    color: '#D6E3FF',
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  progressTrack: {
    height: 4,
    borderRadius: radii.full,
    backgroundColor: '#18345A',
    overflow: 'hidden',
  },
  progressValue: {
    width: '100%',
    height: 4,
    borderRadius: radii.full,
    backgroundColor: '#D6E3FF',
  },
  pressed: {
    opacity: 0.75,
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
