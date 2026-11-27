import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { colors, spacing, fontSize, fontWeight } from '@reportsafe/ui-tokens';

export default function StatusTab() {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Check a report</Text>
      <Text style={styles.body}>
        Enter the reference and recovery secret you received when you submitted.
      </Text>
      <Link href="/status" style={styles.link}>
        Enter credentials →
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[6],
    gap: spacing[4],
  },
  heading: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  body: {
    fontSize: fontSize.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: fontSize.base * 1.6,
  },
  link: {
    color: colors.brandPrimary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
});
