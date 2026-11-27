import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.heading}>Report safely,{'\n'}anonymously.</Text>
        <Text style={styles.sub}>
          Your report cannot be linked to you or your device.
          We only ask for what we need.
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Make a new report"
          onPress={() => router.push('/report')}
        >
          <Text style={styles.primaryBtnText}>Make a report</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Check the status of an existing report"
          onPress={() => router.push('/status')}
        >
          <Text style={styles.secondaryBtnText}>Check a report status</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.tertiaryBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Open component gallery"
          onPress={() => router.push('/gallery')}
        >
          <Text style={styles.tertiaryBtnText}>🎨 View Component Gallery</Text>
        </Pressable>
      </View>

      <View style={styles.trustRow}>
        <Text style={styles.trustItem}>🔒 No account needed</Text>
        <Text style={styles.trustItem}>📍 You control location</Text>
        <Text style={styles.trustItem}>🛡️ Device-level privacy</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
    paddingHorizontal: spacing[6],
    paddingTop: spacing[12],
    paddingBottom: spacing[8],
    gap: spacing[8],
  },
  hero: {
    gap: spacing[3],
  },
  heading: {
    fontSize: fontSize['3xl'],
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: fontSize['3xl'] * 1.2,
  },
  sub: {
    fontSize: fontSize.base,
    color: colors.textSecondary,
    lineHeight: fontSize.base * 1.6,
  },
  actions: {
    gap: spacing[3],
  },
  primaryBtn: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radii.lg,
    minHeight: tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
  },
  secondaryBtn: {
    backgroundColor: colors.bgDefault,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.brandPrimary,
    minHeight: tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
  },
  pressed: {
    opacity: 0.75,
  },
  primaryBtnText: {
    color: colors.textInverse,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  secondaryBtnText: {
    color: colors.brandPrimary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  tertiaryBtn: {
    backgroundColor: colors.bgMuted,
    borderRadius: radii.lg,
    minHeight: tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
  },
  tertiaryBtnText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  trustItem: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    backgroundColor: colors.bgMuted,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radii.full,
    overflow: 'hidden',
  },
});
