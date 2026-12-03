import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';

const privacyPoints = [
  {
    icon: 'lock-closed-outline' as const,
    title: 'No account needed',
    body: 'Use the reference and recovery secret on your receipt to check progress.',
  },
  {
    icon: 'location-outline' as const,
    title: 'Choose your location detail',
    body: 'Share a general Lusaka area, or choose an exact pin during your report.',
  },
  {
    icon: 'phone-portrait-outline' as const,
    title: 'Privacy at each step',
    body: 'You decide whether to allow GPS access and whether to share an exact pin.',
  },
];

function ActionCard({
  title,
  description,
  icon,
  primary,
  onPress,
}: {
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  primary?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionCard, primary ? styles.primaryCard : styles.secondaryCard, pressed && styles.pressed]}
    >
      <View style={[styles.actionIcon, primary ? styles.primaryIcon : styles.secondaryIcon]}>
        <Ionicons name={icon} size={22} color={primary ? colors.textInverse : colors.brandPrimary} />
      </View>
      <View style={styles.actionCopy}>
        <Text style={[styles.actionTitle, primary && styles.primaryText]}>{title}</Text>
        <Text style={[styles.actionDescription, primary && styles.primaryDescription]}>{description}</Text>
      </View>
      <Ionicons name={primary ? 'arrow-forward' : 'chevron-forward'} size={20} color={primary ? '#D6E3FF' : colors.textSecondary} />
    </Pressable>
  );
}

export default function HomeScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.brandRow}>
          <Image source={require('../../assets/images/reportsafe-logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="ReportSafe" />
          <View style={styles.zeroTrace}>
            <Ionicons name="shield-checkmark-outline" size={15} color="#D6E3FF" />
            <Text style={styles.zeroTraceText}>PRIVATE REPORTING</Text>
          </View>
        </View>
        <Text accessibilityRole="header" style={styles.heading}>Report safely, anonymously.</Text>
        <Text style={styles.heroDescription}>Share a concern with ReportSafe Lusaka. You can choose what information to include.</Text>
      </View>

      <View style={styles.actions}>
        <ActionCard title="Make a report" description="About 2 minutes · No sign-in required" icon="create-outline" primary onPress={() => router.push('/report')} />
        <ActionCard title="Check a report status" description="Use your report reference and recovery secret" icon="search-outline" onPress={() => router.push('/status')} />
      </View>

      <View style={styles.privacyCard}>
        <View style={styles.privacyHeader}>
          <Text style={styles.privacyHeading}>YOUR PRIVACY</Text>
          <Ionicons name="shield-checkmark-outline" size={17} color={colors.brandPrimary} />
        </View>
        {privacyPoints.map((point, index) => (
          <View key={point.title} style={[styles.privacyRow, index < privacyPoints.length - 1 && styles.privacyDivider]}>
            <View style={styles.privacyIcon}><Ionicons name={point.icon} size={19} color={colors.brandPrimary} /></View>
            <View style={styles.privacyCopy}>
              <Text style={styles.privacyTitle}>{point.title}</Text>
              <Text style={styles.privacyDescription}>{point.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.emergencyCard}>
        <View style={styles.emergencyIcon}><Ionicons name="call-outline" size={18} color="#9F2626" /></View>
        <Text style={styles.emergencyText}>Immediate danger? Call Zambia emergency services: Police <Text style={styles.emergencyNumber}>991</Text>, Fire <Text style={styles.emergencyNumber}>993</Text>, Ambulance <Text style={styles.emergencyNumber}>992</Text>.</Text>
      </View>
      <Text style={styles.prototype}>ReportSafe Lusaka · Demonstration</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FB' },
  content: { flexGrow: 1, paddingHorizontal: spacing[5], paddingTop: spacing[4], paddingBottom: spacing[6], gap: spacing[5] },
  hero: { backgroundColor: '#0B1F3A', borderRadius: radii.xl, padding: spacing[5], gap: spacing[4] },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] },
  logo: { width: 158, height: 24 },
  zeroTrace: { flexDirection: 'row', alignItems: 'center', gap: spacing[1], paddingHorizontal: spacing[2], paddingVertical: spacing[2], borderRadius: radii.full, backgroundColor: '#18345A' },
  zeroTraceText: { color: '#D6E3FF', fontSize: 9, fontWeight: fontWeight.bold, letterSpacing: 0.5 },
  heading: { color: '#FFFFFF', fontSize: fontSize['3xl'], fontWeight: fontWeight.bold, lineHeight: 37, maxWidth: 310 },
  heroDescription: { color: '#D6E3FF', fontSize: fontSize.sm, lineHeight: 21 },
  actions: { gap: spacing[3] },
  actionCard: { minHeight: 82, borderRadius: radii.xl, padding: spacing[4], flexDirection: 'row', alignItems: 'center', gap: spacing[3], borderWidth: 1 },
  primaryCard: { backgroundColor: '#0B1F3A', borderColor: '#0B1F3A' },
  secondaryCard: { backgroundColor: colors.surfaceDefault, borderColor: colors.borderDefault },
  actionIcon: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  primaryIcon: { backgroundColor: '#18345A' },
  secondaryIcon: { backgroundColor: '#E8EDF6' },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: { color: colors.textPrimary, fontSize: fontSize.base, fontWeight: fontWeight.semibold },
  primaryText: { color: '#FFFFFF' },
  actionDescription: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 17 },
  primaryDescription: { color: '#D6E3FF' },
  pressed: { opacity: 0.78 },
  privacyCard: { backgroundColor: colors.surfaceDefault, borderWidth: 1, borderColor: colors.borderDefault, borderRadius: radii.xl, overflow: 'hidden' },
  privacyHeader: { backgroundColor: '#F1F3F7', paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.borderDefault, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  privacyHeading: { color: colors.textPrimary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, letterSpacing: 0.7 },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], padding: spacing[4] },
  privacyDivider: { borderBottomWidth: 1, borderBottomColor: colors.borderDefault },
  privacyIcon: { width: 36, height: 36, borderRadius: radii.md, backgroundColor: '#E8EDF6', alignItems: 'center', justifyContent: 'center' },
  privacyCopy: { flex: 1, gap: 3 },
  privacyTitle: { color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  privacyDescription: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 17 },
  emergencyCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: '#FFF5F4', borderWidth: 1, borderColor: '#F0D1CE', borderRadius: radii.lg, padding: spacing[3] },
  emergencyIcon: { width: 34, height: 34, borderRadius: radii.md, backgroundColor: '#FFE3E0', alignItems: 'center', justifyContent: 'center' },
  emergencyText: { flex: 1, color: '#5D4543', fontSize: fontSize.xs, lineHeight: 18 },
  emergencyNumber: { color: '#78241F', fontWeight: fontWeight.bold },
  prototype: { color: colors.textSecondary, fontSize: 11, textAlign: 'center' },
});
