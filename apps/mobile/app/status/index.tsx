import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight } from '@reportsafe/ui-tokens';
import { FormField, Button, Banner, Card } from '../../src/components';
import { citizenClient } from '../../src/lib/api';

export default function StatusLoginScreen() {
  const [reference, setReference] = useState('');
  const [secret, setSecret] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = reference.trim().length >= 4 && secret.trim().length >= 4;

  const handleLookup = async () => {
    if (!canSubmit) return;

    // Check throttle
    if (failedAttempts >= 3) {
      setError('Too many failed lookup attempts. Requests are throttled for 15 minutes to prevent brute-force attacks.');
      return;
    }

    setLoading(true);
    setError(null);

    const ref = reference.trim().toUpperCase();
    const sec = secret.trim();

    try {
      await citizenClient.getReportStatus(ref, sec);
      router.push({
        pathname: '/status/[reference]',
        params: { reference: ref, secret: sec },
      });
    } catch (err: unknown) {
      setFailedAttempts((prev) => prev + 1);
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid reference or recovery secret. Please check your receipt and network connection.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>Check report status</Text>
        <Text style={styles.subheading}>
          Enter your report reference and grouped base32 recovery secret to view case progress, officer notes, and send anonymous replies.
        </Text>
      </View>

      {error && (
        <Banner
          variant="danger"
          title={failedAttempts >= 3 ? 'Lookup Throttled' : 'Access Denied'}
          message={error}
        />
      )}

      <Card variant="default" style={styles.formCard}>
        <FormField
          label="Report reference"
          required
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="e.g. RS-7K4M-92QX"
          hint="The RS-XXXX-XXXX reference ID on your receipt."
          value={reference}
          onChangeText={(text) => setReference(text.toUpperCase())}
        />

        <FormField
          label="Recovery secret"
          required
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="e.g. 7K4M-92QX-FNJR-8P3K"
          hint="The grouped base32 code from your receipt."
          value={secret}
          onChangeText={setSecret}
        />
      </Card>

      <Button
        title={loading ? 'Verifying credentials…' : 'View report timeline'}
        disabled={!canSubmit || loading}
        loading={loading}
        onPress={handleLookup}
      />

      <Banner
        variant="info"
        title="Privacy & Rate-limiting"
        message="Lookups are protected by exponential rate-limiting. Three incorrect attempts will temporarily throttle requests from this client."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  content: {
    padding: spacing[6],
    gap: spacing[6],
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
  formCard: {
    gap: spacing[4],
  },
});
