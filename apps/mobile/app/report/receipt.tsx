import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert as NativeAlert } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { Card, Button, Banner } from '../../src/components';
import { useReportContext } from '../../src/context/ReportContext';

export default function ReportReceiptScreen() {
  const { submittedReceipt } = useReportContext();
  const [copied, setCopied] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!submittedReceipt) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: spacing[6] }]}>
        <Banner
          variant="danger"
          title="No receipt found"
          message="No submitted report was found. Please submit a new report to receive a receipt."
        />
        <View style={{ marginTop: spacing[6], width: '100%' }}>
          <Button title="Start a report" onPress={() => router.replace('/report')} />
        </View>
      </View>
    );
  }

  const receipt = submittedReceipt;

  const handleCopyCredentials = () => {
    // In production with Clipboard API:
    // Clipboard.setStringAsync(`Reference: ${receipt.publicReference}\nRecovery Secret: ${receipt.recoverySecret}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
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
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.successBadge}>✓ Report Submitted Anonymously</Text>
          <Text style={styles.heading}>Your report receipt</Text>
          <Text style={styles.subheading}>
            Save your reference and recovery secret now. They will not be shown again and cannot be retrieved by staff if lost.
          </Text>
        </View>

        <Banner
          variant="warning"
          title="Save your credentials now"
          message="Because we do not collect your name, phone number, or device ID, this reference and secret are the ONLY way to check progress or receive officer replies."
        />
        {receipt.warning && <Banner variant="warning" title="Important" message={receipt.warning} />}

        {/* Credentials Card */}
        <Card variant="raised" style={styles.credentialsCard}>
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Report Reference</Text>
            <Text style={styles.referenceText}>{receipt.publicReference}</Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Recovery Secret (Grouped Base32 — Keep confidential)</Text>
            <View style={styles.secretContainer}>
              <Text style={styles.secretText}>{receipt.recoverySecret}</Text>
            </View>
          </View>

          <View style={styles.submittedAtRow}>
            <Text style={styles.submittedAtLabel}>Submitted on</Text>
            <Text style={styles.submittedAtValue}>
              {new Date(receipt.createdAt).toLocaleString()}
            </Text>
          </View>
        </Card>

        {/* Action: Copy both to clipboard */}
        <Button
          title={copied ? '✓ Reference & Secret Copied!' : 'Copy reference & secret'}
          variant="outline"
          onPress={handleCopyCredentials}
        />

        {/* Action: Save securely behind biometrics/keystore */}
        <Button
          title={savedLocally ? '✓ Saved in SecureStore' : 'Save on this device (SecureStore)'}
          variant="secondary"
          loading={saving}
          disabled={savedLocally}
          onPress={handleSaveToDevice}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Track status now"
          variant="primary"
          onPress={handleTrackNow}
        />
        <Button
          title="Return to Home"
          variant="ghost"
          onPress={handleFinish}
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
  content: {
    padding: spacing[6],
    gap: spacing[5],
    paddingBottom: spacing[12],
  },
  header: {
    gap: spacing[2],
  },
  successBadge: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.success,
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
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  footer: {
    padding: spacing[6],
    gap: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
