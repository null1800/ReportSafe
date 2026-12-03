import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import {
  Button,
  Card,
  StatusChip,
  Banner,
  FormField,
  Stepper,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../src/components';

const stepperSteps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];
const MIN_DESCRIPTION_LENGTH = 10;
const MAX_DESCRIPTION_LENGTH = 2000;

export default function ComponentGalleryScreen() {
  const [currentStep, setCurrentStep] = useState(1);
  const [inputText, setInputText] = useState('');
  const [buttonPreviewMessage, setButtonPreviewMessage] = useState<string | null>(null);
  const [feedbackPreviewMessage, setFeedbackPreviewMessage] = useState<string | null>(null);

  const descriptionLength = inputText.trim().length;
  const descriptionError =
    descriptionLength > 0 && descriptionLength < MIN_DESCRIPTION_LENGTH
      ? `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters long.`
      : descriptionLength > MAX_DESCRIPTION_LENGTH
        ? `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`
        : undefined;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Button
              title="Home"
              variant="ghost"
              size="sm"
              icon={<Ionicons name="arrow-back" size={18} color="#D6E3FF" />}
              onPress={() => router.replace('/(tabs)')}
              style={styles.homeButton}
              textStyle={styles.homeButtonText}
            />
            <Text style={styles.devBadge}>DEV · PHASE F1</Text>
          </View>
          <View style={styles.heroCopy}>
            <Text accessibilityRole="header" style={styles.heroTitle}>UI Component Gallery</Text>
            <Text style={styles.heroSubtitle}>
              Reusable tokens and mobile primitives for ReportSafe. Examples are previews, not live report data.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle title="Buttons" />
          <View style={styles.gridRow}>
            <Button
              title="Primary"
              variant="primary"
              size="sm"
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Primary button preview pressed.')}
            />
            <Button
              title="Secondary"
              variant="secondary"
              size="sm"
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Secondary button preview pressed.')}
            />
          </View>
          <View style={styles.gridRow}>
            <Button
              title="Outline"
              variant="outline"
              size="sm"
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Outline button preview pressed.')}
            />
            <Button
              title="Danger"
              variant="danger"
              size="sm"
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Danger button preview pressed.')}
            />
          </View>
          <View style={styles.gridRow}>
            <Button
              title="Loading"
              variant="primary"
              size="sm"
              loading
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Loading button preview pressed.')}
            />
            <Button
              title="Disabled"
              variant="primary"
              size="sm"
              disabled
              style={styles.gridButton}
              onPress={() => setButtonPreviewMessage('Disabled button preview pressed.')}
            />
          </View>
          {buttonPreviewMessage ? <Text style={styles.previewMessage}>{buttonPreviewMessage}</Text> : null}
        </View>

        <View style={styles.section}>
          <SectionTitle title="Status Chips" />
          <View style={styles.chipRow}>
            <StatusChip status="new" />
            <StatusChip status="in_progress" />
            <StatusChip status="resolved" />
            <StatusChip status="rejected" />
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle title="Banners" />
          <Banner
            variant="info"
            title="Privacy First"
            message="Reports do not require your name or contact details."
          />
          <Banner
            variant="warning"
            title="Connection Warning"
            message="Reconnect before submitting. ReportSafe does not queue reports for offline sync."
          />
          <Banner
            variant="danger"
            title="Submission Failed"
            message="Please check the required fields and try submitting again."
          />
          <Banner
            variant="success"
            title="Report Submitted"
            message="A reference and recovery secret are shown after a successful submission."
          />
        </View>

        <View style={styles.section}>
          <SectionTitle title="Form Fields" />
          <FormField
            label="Report Description"
            required
            placeholder="Describe what occurred…"
            hint={
              descriptionError
                ? undefined
                : `Minimum ${MIN_DESCRIPTION_LENGTH} characters required. ${inputText.length}/${MAX_DESCRIPTION_LENGTH}`
            }
            error={descriptionError}
            value={inputText}
            maxLength={MAX_DESCRIPTION_LENGTH}
            onChangeText={setInputText}
            multiline
          />
        </View>

        <View style={styles.section}>
          <SectionTitle title="Stepper (4-Step Report Flow)" />
          <Card variant="default" style={styles.stepperCard}>
            <Stepper steps={stepperSteps} currentStep={currentStep} />
            <View style={styles.gridRow}>
              <Button
                title="Previous Step"
                variant="outline"
                size="sm"
                disabled={currentStep === 0}
                style={styles.gridButton}
                onPress={() => setCurrentStep((step) => Math.max(0, step - 1))}
              />
              <Button
                title="Next Step"
                variant="primary"
                size="sm"
                disabled={currentStep === stepperSteps.length - 1}
                style={styles.gridButton}
                onPress={() => setCurrentStep((step) => Math.min(stepperSteps.length - 1, step + 1))}
              />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionTitle title="Cards" />
          <Card variant="default" style={styles.sampleCard}>
            <Text style={styles.cardHeading}>Default Outlined Card</Text>
            <Text style={styles.cardBody}>
              Standard card with a 1px border and neutral surface background.
            </Text>
          </Card>
          <Card variant="raised" style={styles.sampleCard}>
            <Text style={styles.cardHeading}>Raised Card</Text>
            <Text style={styles.cardBody}>
              Elevated card with a subtle platform shadow.
            </Text>
          </Card>
        </View>

        <View style={[styles.section, styles.feedbackSection]}>
          <SectionTitle title="Feedback States" />
          <Card variant="default" style={styles.loadingCard}>
            <LoadingState message="Connecting to secure report repository…" />
          </Card>
          <Card variant="default" style={styles.feedbackCard}>
            <EmptyState
              title="No Active Notices"
              description="There are currently no public notices for the selected area."
              icon="🔕"
              actionTitle="Preview Refresh"
              onAction={() => setFeedbackPreviewMessage('Refresh is a UI preview; no live alerts request was made.')}
            />
          </Card>
          <Card variant="default" style={styles.feedbackCard}>
            <ErrorState
              title="Network Error"
              message="Could not reach the server. Please check your data connection."
              retryTitle="Preview Retry"
              onRetry={() => setFeedbackPreviewMessage('Retry is a UI preview; no network request was made.')}
            />
          </Card>
          {feedbackPreviewMessage ? (
            <Text style={styles.previewMessage}>{feedbackPreviewMessage}</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  content: {
    padding: spacing[6],
    gap: spacing[6],
    paddingBottom: spacing[12],
  },
  hero: {
    backgroundColor: '#0B1F3A',
    borderRadius: radii.xl,
    padding: spacing[5],
    gap: spacing[4],
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing[2],
  },
  homeButton: {
    minHeight: 32,
    paddingHorizontal: 0,
    paddingVertical: spacing[1],
  },
  homeButtonText: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
  },
  devBadge: {
    overflow: 'hidden',
    borderRadius: radii.sm,
    backgroundColor: '#18345A',
    color: '#D6E3FF',
    fontSize: 10,
    fontFamily: 'monospace',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  heroCopy: {
    gap: spacing[1],
  },
  heroTitle: {
    color: colors.textInverse,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
  },
  heroSubtitle: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  section: {
    gap: spacing[3],
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    paddingBottom: spacing[1],
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  gridButton: {
    flex: 1,
  },
  previewMessage: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing[2],
  },
  stepperCard: {
    gap: spacing[4],
  },
  sampleCard: {
    gap: spacing[1],
  },
  cardHeading: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  cardBody: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  feedbackSection: {
    paddingBottom: spacing[2],
  },
  loadingCard: {
    alignItems: 'center',
  },
  feedbackCard: {
    padding: spacing[3],
  },
});
