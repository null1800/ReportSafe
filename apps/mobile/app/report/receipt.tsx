import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, Alert as NativeAlert } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { Card, Button, Banner } from '../../src/components';
import { StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';

export default function ReportReceiptScreen() {
  const { submittedReceipt } = useReportContext();
  const [savedLocally, setSavedLocally] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!submittedReceipt) {
    return (
      <View style={[styles.container, styles.emptyContainer]}>
        <Banner
          variant="danger"
          title="No receipt found"
          message="No submitted report was found. Please submit a new report to receive a receipt."
        />
        <Button title="Start a report" onPress={() => router.replace('/report')} />
      </View>
    );
  }

  const receipt = submittedReceipt;

  // Opens the system share sheet, which includes "Copy". Nothing is reported as
  // done unless the sheet actually opens.
  const handleShareCredentials = async () => {
    try {
      await Share.share({
        message: `ReportSafe reference: ${receipt.publicReference}\nRecovery secret: ${receipt.recoverySecret}`,
      });
    } catch {
      NativeAlert.alert(
        'Could not open sharing',
        'Write the reference and recovery secret down by hand instead.'
      );
    }
  };

  const handleSaveToDevice = async () => {
    NativeAlert.alert(
      'Security Warning',
      'Saving your secret key on this device allows anyone with access to your unlocked phone to view your report status. Do you wish to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save securely',
          style: 'default',
          onPress: async () => {
            setSaving(true);
            try {
              await SecureStore.setItemAsync(
                `report_${receipt.publicReference}`,
                receipt.recoverySecret
              );
              setSavedLocally(true);
            } catch (err) {
              NativeAlert.alert('Storage error', 'Could not save credentials securely to keystore.');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const handleFinish = () => {
    router.replace('/(tabs)');
  };

  const handleTrackNow = () => {
    router.push({
      pathname: '/status/[reference]',
      params: {
        reference: receipt.publicReference,
        secret: receipt.recoverySecret,
      },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.successRow}>
          <Ionicons name="checkmark-circle" size={20} color="#A8E6C1" />
          <Text style={styles.successText}>Report submitted anonymously</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Your report receipt</Text>
          <Text style={styles.description}>
            Save your reference and recovery secret now. They cannot be retrieved if lost.
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Banner
          variant="warning"
          title="Save your credentials now"
          message="Because we do not collect your name, phone number, or device ID, this reference and secret are the ONLY way to check progress or receive officer replies."
        />
        {receipt.warning && <Banner variant="warning" title="Important" message={receipt.warning} />}

        <Card variant="default" style={styles.credentialsCard}>
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Report reference</Text>
            <Text selectable style={styles.referenceText}>
              {receipt.publicReference}
            </Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Recovery secret (keep confidential)</Text>
            <View style={styles.secretContainer}>
              <Text selectable style={styles.secretText}>
                {receipt.recoverySecret}
              </Text>
            </View>
          </View>

          <View style={styles.submittedAtRow}>
            <Text style={styles.submittedAtLabel}>Submitted on</Text>
            <Text style={styles.submittedAtValue}>
              {new Date(receipt.createdAt).toLocaleString()}
            </Text>
          </View>
        </Card>

        <Button
          title="Copy or share credentials"
          variant="outline"
          onPress={handleShareCredentials}
        />
        <Button
          title={savedLocally ? 'Saved on this device' : 'Save on this device'}
          variant="secondary"
          loading={saving}
          disabled={savedLocally}
          onPress={handleSaveToDevice}
        />
      </ScrollView>

      <StepFooter>
        <Button title="Track status now" variant="primary" onPress={handleTrackNow} />
        <Button title="Return to Home" variant="ghost" onPress={handleFinish} />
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
    paddingTop: spacing[5],
    paddingBottom: spacing[6],
    gap: spacing[3],
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
  },
  description: {
    color: '#D6E3FF',
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  emptyContainer: {
    justifyContent: 'center',
    padding: spacing[6],
    gap: spacing[6],
  },
  content: {
    padding: spacing[6],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  header: {
    gap: spacing[3],
    marginBottom: spacing[2],
  },
  successRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  successText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.success,
  },
  credentialsCard: {
    gap: spacing[4],
    padding: spacing[5],
    backgroundColor: colors.surfaceDefault,
  },
  fieldBlock: {
    gap: spacing[1],
  },
  fieldLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  referenceText: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    fontFamily: 'monospace',
    color: colors.brandPrimary,
  },
  secretContainer: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    padding: spacing[3],
  },
  secretText: {
    fontSize: fontSize.sm,
    fontFamily: 'monospace',
    color: colors.textPrimary,
    letterSpacing: 1.5,
    fontWeight: fontWeight.semibold,
  },
  submittedAtRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    paddingTop: spacing[3],
  },
  submittedAtLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  submittedAtValue: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
});
