import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors, spacing, fontSize, fontWeight } from '@reportsafe/ui-tokens';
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

export default function ComponentGalleryScreen() {
  const [currentStep, setCurrentStep] = useState(1);
  const [inputText, setInputText] = useState('');
  const [hasError, setHasError] = useState(false);

  const stepperSteps = [
    { title: 'Category' },
    { title: 'Details' },
    { title: 'Location' },
    { title: 'Review' },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>UI Component Gallery</Text>
        <Text style={styles.subtitle}>
          Visual showcase of all reusable tokens and mobile primitives for Phase F1.
        </Text>
      </View>

      {/* 1. Buttons */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Buttons</Text>
        <View style={styles.row}>
          <Button title="Primary" variant="primary" onPress={() => {}} />
          <Button title="Secondary" variant="secondary" onPress={() => {}} />
        </View>
        <View style={styles.row}>
          <Button title="Outline" variant="outline" onPress={() => {}} />
          <Button title="Danger" variant="danger" onPress={() => {}} />
        </View>
        <View style={styles.row}>
          <Button title="Loading" variant="primary" loading onPress={() => {}} />
          <Button title="Disabled" variant="primary" disabled onPress={() => {}} />
        </View>
      </View>

      {/* 2. Status Chips */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Status Chips</Text>
        <View style={styles.chipRow}>
          <StatusChip status="new" />
          <StatusChip status="in_progress" />
          <StatusChip status="resolved" />
          <StatusChip status="rejected" />
        </View>
      </View>

      {/* 3. Banners */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Banners</Text>
        <Banner
          variant="info"
          title="Privacy First"
          message="Your report does not record your device ID or contact details."
        />
        <Banner
          variant="warning"
          title="Weak Connection"
          message="Your report draft is saved offline and will sync once reconnected."
        />
        <Banner
          variant="danger"
          title="Submission Failed"
          message="Please ensure all required fields are filled out."
        />
        <Banner
          variant="success"
          title="Report Submitted"
          message="Your reference and secret key have been generated."
        />
      </View>

      {/* 4. Form Fields */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Form Fields</Text>
        <FormField
          label="Report Description"
          required
          placeholder="Describe what occurred…"
          hint="Minimum 10 characters required."
          value={inputText}
          onChangeText={(txt: string) => {
            setInputText(txt);
            setHasError(txt.length > 0 && txt.length < 10);
          }}
          error={hasError ? 'Description must be at least 10 characters long' : undefined}
          multiline
        />
      </View>

      {/* 5. Stepper */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Stepper (4-Step Report Flow)</Text>
        <Stepper steps={stepperSteps} currentStep={currentStep} />
        <View style={styles.row}>
          <Button
            title="Previous Step"
            variant="outline"
            size="sm"
            disabled={currentStep === 0}
            onPress={() => setCurrentStep((s) => Math.max(0, s - 1))}
          />
          <Button
            title="Next Step"
            variant="primary"
            size="sm"
            disabled={currentStep === stepperSteps.length - 1}
            onPress={() => setCurrentStep((s) => Math.min(stepperSteps.length - 1, s + 1))}
          />
        </View>
      </View>

      {/* 6. Cards */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cards</Text>
        <Card variant="default">
          <Text style={styles.cardHeading}>Default Outlined Card</Text>
          <Text style={styles.cardBody}>Standard card with 1px border and neutral surface background.</Text>
        </Card>
        <Card variant="raised">
          <Text style={styles.cardHeading}>Raised Card</Text>
          <Text style={styles.cardBody}>Elevated card with subtle platform drop shadow.</Text>
        </Card>
      </View>

      {/* 7. Loading / Empty / Error States */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Feedback States</Text>
        <Card variant="default">
          <LoadingState message="Connecting to secure report repository…" />
        </Card>
        <Card variant="default">
          <EmptyState
            title="No Alerts in Your Area"
            description="There are currently no active public notices for North Quay."
            actionTitle="Refresh Alerts"
            onAction={() => {}}
          />
        </Card>
        <Card variant="default">
          <ErrorState
            title="Network Error"
            message="Could not reach the server. Please check your data connection."
            onRetry={() => {}}
          />
        </Card>
      </View>
    </ScrollView>
  );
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
  header: {
    gap: spacing[2],
  },
  title: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },
  section: {
    gap: spacing[3],
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    paddingBottom: spacing[1],
  },
  row: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  cardHeading: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    marginBottom: spacing[1],
  },
  cardBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },
});
