import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, categoryLabels } from '@reportsafe/ui-tokens';
import { FormField, Button, Banner, PhotoAttachment } from '../../src/components';
import { StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';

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
          <Text style={styles.stepCount}>STEP 2 OF 4</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Describe what happened</Text>
          <Text style={styles.description}>
            Be specific about the issue, when it occurred, and any observable details.
          </Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Report progress"
          accessibilityValue={{ min: 0, max: 100, now: 50 }}
          style={styles.progressTrack}
        >
          <View style={styles.progressValue} />
        </View>
      </View>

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
        <PhotoAttachment
          photos={draft.photos}
          onPhotosSelected={(photos) => updateDraft({ photos })}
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
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  progressTrack: {
    height: 4,
    borderRadius: radii.full,
    backgroundColor: '#18345A',
    overflow: 'hidden',
  },
  progressValue: {
    width: '50%',
    height: 4,
    borderRadius: radii.full,
    backgroundColor: '#D6E3FF',
  },
  pressed: {
    opacity: 0.75,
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
