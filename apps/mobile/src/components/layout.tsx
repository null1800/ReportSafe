/**
 * Small layout primitives shared by the citizen screens.
 * Built only from existing @reportsafe/ui-tokens values so the visual language
 * stays in one place. Import directly from this file; no change to the
 * components barrel (index.ts) is required.
 */
import type { ComponentProps } from 'react';
import { View, Text, Pressable, StyleSheet, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ------------------------------------------------------------------ */
/* ScreenHeader: one title/description treatment for every screen      */
/* ------------------------------------------------------------------ */

type ScreenHeaderProps = {
  title: string;
  description?: string;
  style?: StyleProp<ViewStyle>;
};

export function ScreenHeader({ title, description, style }: ScreenHeaderProps) {
  return (
    <View style={[styles.header, style]}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* InfoRow: icon + short statement, used for privacy/trust points      */
/* ------------------------------------------------------------------ */

type InfoRowProps = {
  icon: IconName;
  title: string;
  body?: string;
};

export function InfoRow({ icon, title, body }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={22} color={colors.brandPrimary} style={styles.infoIcon} />
      <View style={styles.infoText}>
        <Text style={styles.infoTitle}>{title}</Text>
        {body ? <Text style={styles.infoBody}>{body}</Text> : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* ChoiceCard: single-select option (category, location privacy)       */
/* ------------------------------------------------------------------ */

type ChoiceCardProps = {
  title: string;
  description: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
  badge?: string;
};

export function ChoiceCard({ title, description, icon, selected, onPress, badge }: ChoiceCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={`${title}. ${description}`}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconTile, selected && styles.iconTileSelected]}>
        <Ionicons
          name={icon}
          size={20}
          color={selected ? colors.textInverse : colors.textSecondary}
        />
      </View>

      <View style={styles.choiceText}>
        <Text style={styles.choiceTitle}>{title}</Text>
        {badge ? <Text style={styles.choiceBadge}>{badge}</Text> : null}
        <Text style={styles.choiceDescription}>{description}</Text>
      </View>

      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* StepFooter: pinned action area that respects the home indicator     */
/* ------------------------------------------------------------------ */

export function StepFooter({ children }: Pick<ViewProps, 'children'>) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: spacing[4] + insets.bottom }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing[2],
  },
  title: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: fontSize['2xl'] * 1.25,
  },
  description: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
  },
  infoIcon: {
    marginTop: 1,
    width: 24,
  },
  infoText: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  infoBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },

  choice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    minHeight: tapTarget,
    padding: spacing[4],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
  choiceSelected: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimarySubtle,
  },
  pressed: {
    opacity: 0.75,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSubtle,
  },
  iconTileSelected: {
    backgroundColor: colors.brandPrimary,
  },
  choiceText: {
    flex: 1,
    gap: 2,
  },
  choiceTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  choiceBadge: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.success,
  },
  choiceDescription: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.4,
  },
  radio: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.brandPrimary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
    backgroundColor: colors.brandPrimary,
  },

  footer: {
    paddingHorizontal: spacing[6],
    paddingTop: spacing[4],
    gap: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
