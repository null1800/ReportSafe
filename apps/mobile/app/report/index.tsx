/**
 * Report flow entry screen: privacy summary, prototype notice and
 * national emergency contact numbers.
 */
import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Linking, Alert } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';
import { Banner } from '../../src/components';
import { StepFooter, type IconName } from '../../src/components/layout';

const EMERGENCY_NUMBERS = [
  { number: '991', label: 'Police' },
  { number: '993', label: 'Fire brigade' },
  { number: '992', label: 'Ambulance' },
];

const POINTS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'lock-closed-outline',
    title: 'No account required',
    body: 'You are identified only by a reference and a grouped base32 recovery secret shown at the end.',
  },
  {
    icon: 'location-outline',
    title: 'You choose your location privacy',
    body: 'Share a general Lusaka area or an exact pin. Location is never collected automatically.',
  },
  {
    icon: 'image-outline',
    title: 'Photos are re-encoded locally',
    body: 'GPS tags and device metadata are stripped on-device before anything is transmitted.',
  },
  {
    icon: 'receipt-outline',
    title: 'Save your receipt',
    body: 'Your reference and recovery secret are shown once. Save them to track status.',
  },
];

export default function ReportWelcomeScreen() {
  const handleEmergencyCall = async (label: string, number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      Alert.alert(
        'Unable to open phone app',
        `Please dial ${number} to contact ${label}.`
      );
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
          <View style={styles.privacyBadge}>
            <Ionicons name="shield-checkmark-outline" size={14} color="#D6E3FF" />
            <Text style={styles.privacyBadgeText}>NO ACCOUNT</Text>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>
            Make an anonymous report
          </Text>
          <Text style={styles.subheading}>
            Review emergency numbers and how your identity stays protected before starting.
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.emergencyBox}>
          <View style={styles.emergencyTitleRow}>
            <Ionicons name="call-outline" size={18} color={colors.danger} />
            <Text style={styles.emergencyHeading}>In immediate danger? Call now</Text>
          </View>
          <View style={styles.emergencyRow}>
            {EMERGENCY_NUMBERS.map(({ number, label }) => (
              <Pressable
                key={number}
                style={({ pressed }) => [styles.emergencyItem, pressed && styles.pressed]}
                onPress={() => {
                  void handleEmergencyCall(label, number);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Call ${label}, ${number}`}
              >
                <Text style={styles.emergencyNumber}>{number}</Text>
                <Text style={styles.emergencyLabel}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View
          style={styles.privacyCard}
          accessibilityLabel="Privacy guarantees"
        >
          {POINTS.map((point, index) => (
            <View
              key={point.title}
              style={[
                styles.privacyRow,
                index < POINTS.length - 1 && styles.privacyRowDivider,
              ]}
            >
              <View style={styles.privacyIcon}>
                <Ionicons name={point.icon} size={18} color={colors.textPrimary} />
              </View>
              <View style={styles.privacyCopy}>
                <Text style={styles.privacyTitle}>{point.title}</Text>
                <Text style={styles.privacyDescription}>{point.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <Banner
          variant="warning"
          title="Prototype Notice"
          message="This is a prototype for ReportSafe Lusaka. For active crimes in progress or life-threatening emergencies, call emergency response services immediately."
        />
      </ScrollView>

      <StepFooter>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Make a report"
          onPress={() => router.push('/report/category')}
          style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
        >
          <Text style={styles.continueText}>Make a report</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.textInverse} />
        </Pressable>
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
    paddingBottom: spacing[5],
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    gap: spacing[3],
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  privacyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderWidth: 1,
    borderColor: '#4A6485',
    borderRadius: radii.full,
    backgroundColor: '#18345A',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  privacyBadgeText: {
    color: '#D6E3FF',
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    lineHeight: 32,
  },
  subheading: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  content: {
    padding: spacing[6],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  emergencyBox: {
    backgroundColor: colors.dangerSubtle,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.xl,
    padding: spacing[4],
    gap: spacing[3],
  },
  emergencyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  emergencyHeading: {
    color: colors.danger,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  emergencyRow: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  emergencyItem: {
    flex: 1,
    minHeight: tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[2],
    borderRadius: radii.md,
    backgroundColor: colors.surfaceDefault,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  emergencyNumber: {
    color: colors.danger,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  emergencyLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  privacyCard: {
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceDefault,
    overflow: 'hidden',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    padding: spacing[4],
  },
  privacyRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  privacyIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandPrimarySubtle,
  },
  privacyCopy: {
    flex: 1,
    gap: 2,
  },
  privacyTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  privacyDescription: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  continueButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    borderRadius: radii.lg,
    backgroundColor: '#0B1F3A',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  continueText: {
    color: colors.textInverse,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  pressed: {
    opacity: 0.75,
  },
});
