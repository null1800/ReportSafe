import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { categoryLabels } from '@reportsafe/ui-tokens';
import type { ReportCategory } from '@reportsafe/api-client';
import { Stepper, Card, Button } from '../../src/components';
import { useReportContext } from '../../src/context/ReportContext';

const steps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];

const categoryIcons: Record<ReportCategory, string> = {
  theft: '🔓',
  assault: '⚠️',
  drugs: '💊',
  vandalism: '🏚️',
  suspicious_activity: '👁️',
  gender_based_violence: '🛡️',
  other: '📝',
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

  const handleSelectCategory = (cat: ReportCategory) => {
    updateDraft({ category: cat });
  };

  const handleNext = () => {
    if (draft.category) {
      router.push('/report/details');
    }
  };

  return (
    <View style={styles.container}>
      <Stepper steps={steps} currentStep={0} style={styles.stepper} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.heading}>What are you reporting?</Text>
          <Text style={styles.subheading}>
            Select the category that best matches the crime or safety issue. This helps route your report to the appropriate station officers.
          </Text>
        </View>

        <View style={styles.grid}>
          {(Object.keys(categoryLabels) as ReportCategory[]).map((cat) => {
            const isSelected = draft.category === cat;
            return (
              <Card
                key={cat}
                variant={isSelected ? 'raised' : 'default'}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => handleSelectCategory(cat)}
                accessibilityLabel={`${categoryLabels[cat]}: ${categoryDescriptions[cat]}`}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.icon}>{categoryIcons[cat]}</Text>
                  <Text style={[styles.cardTitle, isSelected && styles.titleSelected]}>
                    {categoryLabels[cat]}
                  </Text>
                  {isSelected && <Text style={styles.checkIcon}>✓</Text>}
                </View>
                <Text style={styles.cardDescription}>{categoryDescriptions[cat]}</Text>
              </Card>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Continue to Details"
          disabled={!draft.category}
          onPress={handleNext}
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
  stepper: {
    paddingHorizontal: spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
  content: {
    padding: spacing[6],
    gap: spacing[6],
    paddingBottom: spacing[12],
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
  grid: {
    gap: spacing[3],
  },
  card: {
    gap: spacing[2],
    borderRadius: radii.xl,
  },
  cardSelected: {
    borderColor: colors.brandPrimary,
    borderWidth: 2,
    backgroundColor: colors.brandPrimarySubtle,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  icon: {
    fontSize: 24,
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    flex: 1,
  },
  titleSelected: {
    color: colors.brandPrimary,
  },
  checkIcon: {
    fontSize: fontSize.base,
    color: colors.brandPrimary,
    fontWeight: fontWeight.bold,
  },
  cardDescription: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.4,
    paddingLeft: 36,
  },
  footer: {
    padding: spacing[6],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
