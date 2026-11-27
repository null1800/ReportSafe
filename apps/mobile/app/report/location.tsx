import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, fontSize, fontWeight, radii, lusakaAreas } from '@reportsafe/ui-tokens';
import type { LocationPrivacy } from '@reportsafe/api-client';
import { Stepper, Card, Button, Banner } from '../../src/components';
import { useReportContext } from '../../src/context/ReportContext';

const steps = [
  { title: 'Category' },
  { title: 'Details' },
  { title: 'Location' },
  { title: 'Review' },
];
const AREA_CODES: Record<string, string> = {
  Matero: 'MATERO', Kalingalinga: 'KALINGALINGA', Woodlands: 'WOODLANDS', Chawama: 'CHAWAMA',
  Chelstone: 'CHELSTONE', Kabwata: 'KABWATA', Emmasdale: 'EMMASDALE', Munali: 'MUNALI', 'Rhodes Park': 'RHODES_PARK',
};

export default function ReportLocationScreen() {
  const { draft, updateDraft } = useReportContext();
  const [privacy, setPrivacy] = useState<LocationPrivacy>(draft.exactLocation ? 'exact' : 'area');
  const [areaDesc, setAreaDesc] = useState(Object.keys(AREA_CODES).find((name) => AREA_CODES[name] === draft.areaCode) ?? 'Matero');

  const handleSelectPrivacy = (mode: LocationPrivacy) => {
    setPrivacy(mode);
    if (mode === 'area') updateDraft({ exactLocation: undefined });
  };

  const handleSelectArea = (area: string) => {
    setAreaDesc(area);
    updateDraft({ areaCode: AREA_CODES[area] ?? 'MATERO' });
  };

  const handleNext = () => {
    updateDraft({
      areaCode: AREA_CODES[areaDesc] ?? 'MATERO',
      exactLocation: privacy === 'exact' ? (draft.exactLocation ?? { latitude: -15.3875, longitude: 28.3228 }) : undefined,
    });
    router.push('/report/review');
  };

  return (
    <View style={styles.container}>
      <Stepper steps={steps} currentStep={2} style={styles.stepper} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.heading}>Location privacy</Text>
          <Text style={styles.subheading}>
            You control how much geographic detail to share. Your choice cannot be overridden.
          </Text>
        </View>

        {/* Choice 1: Rough Area (Recommended) */}
        <Card
          variant={privacy === 'area' ? 'raised' : 'default'}
          style={[styles.card, privacy === 'area' && styles.cardSelected]}
          onPress={() => handleSelectPrivacy('area')}
          accessibilityLabel="General Area: Share a rough Lusaka area or neighbourhood without GPS coordinates"
        >
          <View style={styles.cardHeader}>
            <Text style={styles.icon}>🏘️</Text>
            <View style={styles.cardHeaderText}>
              <Text style={[styles.cardTitle, privacy === 'area' && styles.titleSelected]}>
                General area (Recommended)
              </Text>
              <Text style={styles.recommendedBadge}>Highest privacy</Text>
            </View>
            {privacy === 'area' && <Text style={styles.checkIcon}>✓</Text>}
          </View>
          <Text style={styles.cardDescription}>
            Share an area name in Lusaka (e.g. Matero, Woodlands) without device GPS coordinates.
          </Text>
        </Card>

        {/* Choice 2: Exact Location */}
        <Card
          variant={privacy === 'exact' ? 'raised' : 'default'}
          style={[styles.card, privacy === 'exact' && styles.cardSelected]}
          onPress={() => handleSelectPrivacy('exact')}
          accessibilityLabel="Exact Pin: Share precise GPS coordinates"
        >
          <View style={styles.cardHeader}>
            <Text style={styles.icon}>📍</Text>
            <View style={styles.cardHeaderText}>
              <Text style={[styles.cardTitle, privacy === 'exact' && styles.titleSelected]}>
                Exact location
              </Text>
              <Text style={styles.precisionBadge}>More precise</Text>
            </View>
            {privacy === 'exact' && <Text style={styles.checkIcon}>✓</Text>}
          </View>
          <Text style={styles.cardDescription}>
            Shares precise geographic coordinates. Only select this if the exact spot is critical for response.
          </Text>
        </Card>

        {privacy === 'area' ? (
          <View style={styles.areaSection}>
            <Text style={styles.sectionLabel}>Select Lusaka Area</Text>
            <View style={styles.pillsWrap}>
              {lusakaAreas.map((area) => {
                const isSelected = areaDesc.toLowerCase().includes(area.toLowerCase());
                return (
                  <Pressable
                    key={area}
                    style={[styles.areaPill, isSelected && styles.areaPillSelected]}
                    onPress={() => handleSelectArea(area)}
                  >
                    <Text style={[styles.areaPillText, isSelected && styles.areaPillTextSelected]}>
                      {area}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

          </View>
        ) : (
          <Banner
            variant="warning"
            title="Location permission"
            message="Your device GPS coordinates will be attached to this report. You can switch back to 'General area' at any time."
          />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Continue to Review"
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
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  icon: {
    fontSize: 24,
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  titleSelected: {
    color: colors.brandPrimary,
  },
  recommendedBadge: {
    fontSize: fontSize.xs,
    color: colors.success,
    fontWeight: fontWeight.medium,
  },
  precisionBadge: {
    fontSize: fontSize.xs,
    color: colors.brandPrimary,
    fontWeight: fontWeight.medium,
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
  areaSection: {
    gap: spacing[3],
  },
  sectionLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  areaPill: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  areaPillSelected: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  areaPillText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  areaPillTextSelected: {
    color: colors.textInverse,
    fontWeight: fontWeight.semibold,
  },
  footer: {
    padding: spacing[6],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
});
