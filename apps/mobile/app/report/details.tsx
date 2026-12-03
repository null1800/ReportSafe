import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii, categoryLabels } from '@reportsafe/ui-tokens';
import { Stepper, FormField, Button, Banner } from '../../src/components';
import { ScreenHeader, StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';

const steps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];

const MIN_LENGTH = 10;
const MAX_LENGTH = 2000;

export default function ReportDetailsScreen() {
  const { draft, updateDraft } = useReportContext();
  const [description, setDescription] = useState(draft.description);
  const [touched, setTouched] = useState(false);

  const length = description.trim().length;
  const isValid = length >= MIN_LENGTH && length <= MAX_LENGTH;

  let errorMsg: string | undefined;
  if (length > MAX_LENGTH) {
    errorMsg = `Description must be ${MAX_LENGTH} characters or fewer.`;
  } else if (touched && length < MIN_LENGTH) {
    errorMsg = `Description must be at least ${MIN_LENGTH} characters.`;
  }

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

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.categoryRow}>
          <Text style={styles.categoryLabel}>Reporting</Text>
          <Text style={styles.categoryValue} numberOfLines={1}>
            {draft.category ? categoryLabels[draft.category] : 'No category selected'}
          </Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Change category"
          >
            <Text style={styles.changeLink}>Change</Text>
          </Pressable>
        </View>

        <ScreenHeader
          title="Describe what happened"
          description="Be as specific as possible about the issue, when it occurred, and any observable details."
        />

        <Banner
          variant="info"
          title="Privacy reminder"
          message="Descriptions are reviewed by verified officers only. Leave out names, phone numbers and anything else that could identify you."
        />

        <FormField
          label="Detailed description"
          required
          multiline
          placeholder="For example: Around 11 PM, two people broke the lock on the shop behind North Quay and carried out boxes…"
          hint={`${description.length} / ${MAX_LENGTH} characters (minimum ${MIN_LENGTH})`}
          value={description}
          onChangeText={(text) => {
            setDescription(text);
            updateDraft({ description: text });
          }}
          onBlur={() => setTouched(true)}
          error={errorMsg}
        />
      </ScrollView>

      <StepFooter>
        <Button title="Continue to Location" disabled={!isValid} onPress={handleNext} />
      </StepFooter>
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
    paddingBottom: spacing[8],
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radii.md,
    backgroundColor: colors.bgSubtle,
  },
  categoryLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  categoryValue: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  changeLink: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.brandPrimary,
  },
});
