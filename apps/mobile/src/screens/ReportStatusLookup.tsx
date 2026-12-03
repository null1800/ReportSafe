import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';
import type { ColorTokens } from '@reportsafe/ui-tokens';
import type { CitizenReportResponse } from '@reportsafe/api-client';
import { Banner, Button, Card, StatusChip } from '../components';
import { citizenClient } from '../lib/api';
import { useThemeColors } from '../lib/useThemeColors';

export default function ReportStatusLookup() {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const [reference, setReference] = useState('');
  const [secret, setSecret] = useState('');
  const [secretVisible, setSecretVisible] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CitizenReportResponse | null>(null);

  const canSubmit = reference.trim().length >= 4 && secret.trim().length >= 4;

  const handleLookup = async () => {
    if (!canSubmit || loading) return;

    if (failedAttempts >= 3) {
      setError('Too many failed lookup attempts. Requests are throttled for 15 minutes to protect your report.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const ref = reference.trim().toUpperCase();
    const sec = secret.trim();

    try {
      const response = await citizenClient.getReportStatus(ref, sec);
      setResult(response);
    } catch (lookupError) {
      setFailedAttempts((attempts) => attempts + 1);
      setError(
        lookupError instanceof Error
          ? lookupError.message
          : 'Invalid reference or recovery secret. Please check your receipt and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const latestUpdate = result?.statusHistory.at(-1);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go to home"
              onPress={() => router.push('/')}
              style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={18} color={colors.brandPrimary} />
              <Text style={styles.homeLinkText}>Home</Text>
            </Pressable>
            <View style={styles.zeroTraceBadge}>
              <Ionicons name="shield-checkmark-outline" size={14} color={colors.brandPrimary} />
              <Text style={styles.zeroTraceText}>ZERO-TRACE</Text>
            </View>
          </View>
          <View style={styles.heroCopy}>
            <Text accessibilityRole="header" style={styles.heading}>Check a report</Text>
            <Text style={styles.description}>
              Enter the reference and recovery secret you received when you submitted.
            </Text>
          </View>
        </View>

        {error ? (
          <View style={styles.pageMargin}>
          <Banner
            variant="danger"
            title={failedAttempts >= 3 ? 'Lookup Throttled' : 'Could not find report'}
            message={error}
          />
          </View>
        ) : null}

        <Card variant="default" style={styles.formCard}>
          <View style={styles.field}>
            <Text style={styles.label}>Case Reference ID</Text>
            <TextInput
              style={styles.input}
              value={reference}
              onChangeText={(text) => setReference(text.toUpperCase())}
              placeholder="RS-2026-0842"
              placeholderTextColor={colors.textDisabled}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel="Case Reference ID"
              accessibilityHint="Issued on your submission confirmation screen"
              returnKeyType="next"
            />
            <Text style={styles.hint}>Issued on your submission confirmation screen.</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Recovery Secret</Text>
            <View style={styles.secretInputWrap}>
              <TextInput
                style={styles.secretInput}
                value={secret}
                onChangeText={setSecret}
                placeholder="Enter your recovery phrase"
                placeholderTextColor={colors.textDisabled}
                secureTextEntry={!secretVisible}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={handleLookup}
                accessibilityLabel="Recovery Secret"
                accessibilityHint="Never shared with third parties or stored in plain text"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={secretVisible ? 'Hide recovery secret' : 'Show recovery secret'}
                onPress={() => setSecretVisible((visible) => !visible)}
                style={styles.revealButton}
                hitSlop={8}
              >
                <Ionicons
                  name={secretVisible ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
            <Text style={styles.hint}>Never shared with third parties or stored in plain text.</Text>
          </View>

          <Button
            title={loading ? 'Checking report…' : 'View report status'}
            icon={<Ionicons name="search" size={20} color={colors.textInverse} />}
            disabled={!canSubmit || loading}
            loading={loading}
            onPress={handleLookup}
          />
        </Card>

        {result ? (
          <Card variant="default" style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <View>
                <Text style={styles.resultLabel}>Case Reference</Text>
                <Text style={styles.resultReference}>{result.report.publicReference}</Text>
              </View>
              <StatusChip status={result.report.status} />
            </View>
            <Text style={styles.resultBody}>
              {latestUpdate?.reason ??
                `Your report is currently ${result.report.status.replace('_', ' ')}.`}
            </Text>
            <Text style={styles.updatedText}>
              Updated {new Date(result.report.updatedAt).toLocaleString()}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: '/status/[reference]',
                params: {
                  reference: result.report.publicReference,
                  secret: secret.trim(),
                },
              })}
              style={styles.timelineLink}
            >
              <Text style={styles.timelineLinkText}>View full timeline</Text>
              <Ionicons name="arrow-forward" size={17} color={colors.brandPrimary} />
            </Pressable>
          </Card>
        ) : null}

        <View style={styles.guidanceCard}>
          <View style={styles.guidanceIcon}>
            <Ionicons name="key-outline" size={18} color={colors.brandPrimary} />
          </View>
          <View style={styles.guidanceCopy}>
            <Text style={styles.guidanceTitle}>Lost your recovery secret?</Text>
            <Text style={styles.guidanceBody}>
              To protect your anonymity, ReportSafe cannot reset or recover lost secrets. You can submit a new report anytime.
            </Text>
          </View>
        </View>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyIcon}>
            <Ionicons name="call-outline" size={18} color={colors.danger} />
          </View>
          <Text style={styles.emergencyText}>
            Immediate emergency? Call Zambia Police on <Text style={styles.emergencyNumber}>991</Text> or <Text style={styles.emergencyNumber}>999</Text>.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ColorTokens) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgSubtle,
  },
  content: {
    flexGrow: 1,
    gap: spacing[6],
    paddingBottom: spacing[6],
  },
  pageMargin: {
    marginHorizontal: spacing[6],
  },
  hero: {
    backgroundColor: colors.brandPrimarySubtle,
    paddingHorizontal: spacing[6],
    paddingTop: spacing[5],
    paddingBottom: spacing[8],
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    gap: spacing[4],
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  homeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    minHeight: 32,
  },
  homeLinkText: {
    color: colors.brandPrimary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  zeroTraceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  zeroTraceText: {
    color: colors.brandPrimary,
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textPrimary,
    fontSize: fontSize['3xl'],
    fontWeight: fontWeight.bold,
  },
  description: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  formCard: {
    marginHorizontal: spacing[6],
    gap: spacing[4],
  },
  field: {
    gap: spacing[1],
  },
  label: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  input: {
    height: tapTarget,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceDefault,
    paddingHorizontal: spacing[3],
    color: colors.textPrimary,
    fontSize: fontSize.base,
  },
  secretInputWrap: {
    position: 'relative',
  },
  secretInput: {
    height: tapTarget,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceDefault,
    paddingLeft: spacing[3],
    paddingRight: spacing[12],
    color: colors.textPrimary,
    fontSize: fontSize.base,
  },
  revealButton: {
    position: 'absolute',
    right: spacing[3],
    top: 0,
    height: tapTarget,
    justifyContent: 'center',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  resultCard: {
    marginHorizontal: spacing[6],
    gap: spacing[3],
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  resultLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  resultReference: {
    color: colors.brandPrimary,
    fontSize: fontSize.base,
    fontFamily: 'monospace',
    fontWeight: fontWeight.bold,
  },
  resultBody: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  updatedText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  timelineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing[1],
    minHeight: 32,
  },
  timelineLinkText: {
    color: colors.brandPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  guidanceCard: {
    marginHorizontal: spacing[6],
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    padding: spacing[4],
  },
  guidanceIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.brandPrimarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guidanceCopy: {
    flex: 1,
    gap: 3,
  },
  guidanceTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  guidanceBody: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  emergencyCard: {
    marginHorizontal: spacing[6],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    padding: spacing[3],
  },
  emergencyIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  emergencyNumber: {
    color: colors.textPrimary,
    fontWeight: fontWeight.bold,
  },
  pressed: {
    opacity: 0.7,
  },
  });
}
