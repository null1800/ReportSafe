/**
 * Report flow entry screen — Welcome / start page.
 * Includes prototype notice and national emergency contact numbers.
 */
import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';
import { Banner } from '../../src/components';

export default function ReportWelcomeScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Prototype Notice */}
      <Banner
        variant="warning"
        title="Prototype Notice"
        message="This is a prototype for ReportSafe Lusaka. For life-threatening emergencies or active crimes in progress, call emergency response services immediately."
      />

      {/* Emergency Contacts Banner / Box */}
      <View style={styles.emergencyBox}>
        <Text style={styles.emergencyHeading}>🚨 Immediate Emergency Numbers</Text>
        <View style={styles.emergencyRow}>
          <View style={styles.emergencyItem}>
            <Text style={styles.emergencyNumber}>991</Text>
            <Text style={styles.emergencyLabel}>Police Service</Text>
          </View>
          <View style={styles.emergencyItem}>
            <Text style={styles.emergencyNumber}>993</Text>
            <Text style={styles.emergencyLabel}>Fire Brigade</Text>
          </View>
          <View style={styles.emergencyItem}>
            <Text style={styles.emergencyNumber}>992</Text>
            <Text style={styles.emergencyLabel}>Ambulance</Text>
          </View>
        </View>
      </View>

      <Text style={styles.heading}>Make an anonymous report</Text>

      <View style={styles.pointsList}>
        {POINTS.map((p) => (
          <View key={p.title} style={styles.point}>
            <Text style={styles.pointIcon}>{p.icon}</Text>
            <View style={styles.pointText}>
              <Text style={styles.pointTitle}>{p.title}</Text>
              <Text style={styles.pointBody}>{p.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
        onPress={() => router.push('/report/category')}
        accessibilityRole="button"
        accessibilityLabel="Make a report"
      >
        <Text style={styles.btnText}>Make a report</Text>
      </Pressable>
    </ScrollView>
  );
}

const POINTS = [
  {
    icon: '🔒',
    title: 'No account required',
    body: 'You are identified only by a reference and a grouped base32 recovery secret shown at the end.',
  },
  {
    icon: '📍',
    title: 'You choose your location privacy',
    body: 'Share a general Lusaka area (e.g. Matero) or an exact pin — we never collect location automatically.',
  },
  {
    icon: '🖼️',
    title: 'Photos are re-encoded locally',
    body: 'GPS tags and device metadata are stripped on-device before anything is transmitted.',
  },
  {
    icon: '📋',
    title: 'Save your receipt',
    body: 'Your reference (e.g. RS-XXXX-XXXX) and recovery secret are shown once. Save them now to track status.',
  },
];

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
  emergencyBox: {
    backgroundColor: colors.dangerSubtle,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.lg,
    padding: spacing[4],
    gap: spacing[2],
  },
  emergencyHeading: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.danger,
  },
  emergencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing[1],
  },
  emergencyItem: {
    alignItems: 'center',
    gap: 2,
  },
  emergencyNumber: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.danger,
  },
  emergencyLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
  heading: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  pointsList: { gap: spacing[4] },
  point: { flexDirection: 'row', gap: spacing[3] },
  pointIcon: { fontSize: 24, lineHeight: 32 },
  pointText: { flex: 1, gap: spacing[1] },
  pointTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  pointBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.6,
  },
  btn: {
    marginTop: spacing[4],
    backgroundColor: colors.brandPrimary,
    borderRadius: radii.lg,
    minHeight: tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
  btnText: {
    color: colors.textInverse,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
});
