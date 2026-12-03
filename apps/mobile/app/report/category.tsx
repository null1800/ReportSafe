import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, categoryLabels } from '@reportsafe/ui-tokens';
import type { ReportCategory } from '@reportsafe/api-client';
import { StepFooter } from '../../src/components/layout';
import type { IconName } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';

const categoryIcons: Record<ReportCategory, IconName> = {
  theft: 'lock-open-outline',
  assault: 'warning-outline',
  drugs: 'medical-outline',
  vandalism: 'hammer-outline',
  suspicious_activity: 'eye-outline',
  gender_based_violence: 'shield-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

const categoryDescriptions: Record<ReportCategory, string> = {
  theft: 'Burglary, robbery, bag snatching, or stolen property',
  assault: 'Physical violence, attacks, or direct threats of harm',
  drugs: 'Illegal drug sales, distribution, or open substance trafficking',
  vandalism: 'Damage to public or private property, broken fixtures',
  suspicious_activity: 'Suspicious persons, loitering around homes, or prowling',
  gender_based_violence: 'Domestic violence, sexual abuse, or intimidation',
  other: 'Other crime or safety incidents not listed above',
};

export default function ReportCategoryScreen() {
  const { draft, updateDraft } = useReportContext();

  const handleNext = () => {
    if (draft.category) {
      router.push('/report/details');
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
          <Text style={styles.stepCount}>STEP 1 OF 4</Text>
        </View>

        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Choose a category</Text>
          <Text style={styles.description}>
            Select the type of incident so it reaches the right Lusaka unit.
          </Text>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Report progress"
          accessibilityValue={{ min: 0, max: 100, now: 25 }}
          style={styles.progressTrack}
        >
          <View style={styles.progressValue} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View accessibilityRole="radiogroup" style={styles.categoryList}>
          {(Object.keys(categoryLabels) as ReportCategory[]).map((category) => {
            const selected = draft.category === category;

            return (
              <Pressable
                key={category}
                accessibilityRole="radio"
                accessibilityState={{ selected, checked: selected }}
                accessibilityLabel={`${categoryLabels[category]}. ${categoryDescriptions[category]}`}
                onPress={() => updateDraft({ category })}
                style={({ pressed }) => [
                  styles.categoryCard,
                  selected && styles.categoryCardSelected,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.categoryIcon, selected && styles.categoryIconSelected]}>
                  <Ionicons
                    name={categoryIcons[category]}
                    size={20}
                    color={selected ? colors.textInverse : colors.textPrimary}
                  />
                </View>

                <View style={styles.categoryCopy}>
                  <Text style={styles.categoryTitle}>{categoryLabels[category]}</Text>
                  <Text style={styles.categoryDescription}>
                    {categoryDescriptions[category]}
                  </Text>
                </View>

                <Ionicons
                  name={selected ? 'checkmark-circle' : 'radio-button-off'}
                  size={21}
                  color={selected ? colors.brandPrimary : colors.borderDefault}
                />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <StepFooter>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue to details"
          accessibilityState={{ disabled: !draft.category }}
          disabled={!draft.category}
          onPress={handleNext}
          style={({ pressed }) => [
            styles.continueButton,
            !draft.category && styles.continueButtonDisabled,
            pressed && draft.category && styles.pressed,
          ]}
        >
          <Text style={styles.continueText}>Continue to Details</Text>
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
    paddingBottom: spacing[4],
    gap: spacing[4],
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  stepCount: {
    color: '#D6E3FF',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    lineHeight: 28,
  },
  description: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.full,
    backgroundColor: '#18345A',
    overflow: 'hidden',
  },
  progressValue: {
    width: '25%',
    height: '100%',
    borderRadius: radii.full,
    backgroundColor: colors.textInverse,
  },
  content: {
    padding: spacing[6],
    paddingBottom: spacing[8],
  },
  categoryList: {
    gap: spacing[2],
  },
  categoryCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[4],
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceDefault,
  },
  categoryCardSelected: {
    borderWidth: 2,
    borderColor: colors.brandPrimary,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandPrimarySubtle,
  },
  categoryIconSelected: {
    backgroundColor: '#0B1F3A',
  },
  categoryCopy: {
    flex: 1,
    gap: 2,
  },
  categoryTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  categoryDescription: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 17,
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
  continueButtonDisabled: {
    opacity: 0.5,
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
