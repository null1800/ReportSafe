import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight } from '@reportsafe/ui-tokens';
import { categoryLabels } from '@reportsafe/ui-tokens';
import { Stepper, FormField, Button, Banner } from '../../src/components';
import { useReportContext } from '../../src/context/ReportContext';

const steps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];

export default function ReportDetailsScreen() {
  const { draft, updateDraft } = useReportContext();
  const [description, setDescription] = useState(draft.description);
  const [touched, setTouched] = useState(false);

  const isValid = description.trim().length >= 10 && description.trim().length <= 2000;
  const errorMsg =
    touched && description.trim().length < 10
      ? 'Description must be at least 10 characters.'
      : undefined;

  const handleNext = () => {
    setTouched(true);
    if (isValid) {
      updateDraft({ description: description.trim() });
      router.push('/report/location');
    }
  };

  return (
    <View style={styles.container}>
      <Stepper steps={steps} currentStep={1} style={styles.stepper} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.categoryBadge}>
            Category: {draft.category ? categoryLabels[draft.category] : 'None'}
          </Text>
          <Text style={styles.heading}>Describe what happened</Text>
          <Text style={styles.subheading}>
            Be as specific as possible about the issue, when it occurred, and any observable details.
            Do not include names or personal details if you want complete anonymity.
          </Text>
        </View>

        <Banner
          variant="info"
          title="Privacy reminder"
          message="Descriptions are reviewed by verified officers only. Any contact information you provide here is optional."
        />

        <FormField
          label="Detailed description"
          required
          multiline
          placeholder="For example: There has been continuous loud noise coming from the commercial premise behind North Quay since 11 PM..."
          hint={`${description.length} / 2000 characters (minimum 10)`}
          value={description}
          onChangeText={(text) => {
            setDescription(text);
            updateDraft({ description: text });
          }}
          onBlur={() => setTouched(true)}
          error={errorMsg}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Continue to Location"
          disabled={!isValid}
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
  categoryBadge: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.brandPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  footer: {
    padding: spacing[6],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
