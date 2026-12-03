import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii, lusakaAreas } from '@reportsafe/ui-tokens';
import type { LocationPrivacy } from '@reportsafe/api-client';
import { Button, Banner } from '../../src/components';
import { ChoiceCard, StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';

const AREA_CODES: Record<string, string> = {
  Matero: 'MATERO', Kalingalinga: 'KALINGALINGA', Woodlands: 'WOODLANDS', Chawama: 'CHAWAMA',
  Chelstone: 'CHELSTONE', Kabwata: 'KABWATA', Emmasdale: 'EMMASDALE', Munali: 'MUNALI', 'Rhodes Park': 'RHODES_PARK',
};

/**
 * Latitudes and longitudes in Lusaka are negative/positive decimals. The
 * decimal-pad keyboard has no minus key on iOS, so use a keyboard that does.
 */
const COORDINATE_KEYBOARD = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

type CoordinateFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
};

function CoordinateField({ label, value, placeholder, onChangeText }: CoordinateFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={COORDINATE_KEYBOARD}
        placeholder={placeholder}
        placeholderTextColor={colors.textDisabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.coordinateInput, focused && styles.coordinateInputFocused]}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function ReportLocationScreen() {
  const { draft, updateDraft } = useReportContext();
  const [privacy, setPrivacy] = useState<LocationPrivacy>(draft.exactLocation ? 'exact' : 'area');
  const [areaDesc, setAreaDesc] = useState(Object.keys(AREA_CODES).find((name) => AREA_CODES[name] === draft.areaCode) ?? 'Matero');
  const [areaPickerOpen, setAreaPickerOpen] = useState(false);
  const [latitude, setLatitude] = useState(draft.exactLocation?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(draft.exactLocation?.longitude?.toString() ?? '');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [requestingLocation, setRequestingLocation] = useState(false);

  const handleSelectPrivacy = (mode: LocationPrivacy) => {
    setPrivacy(mode);
    setLocationError(null);
    if (mode === 'area') updateDraft({ exactLocation: undefined });
  };

  const handleSelectArea = (area: string) => {
    setAreaDesc(area);
    updateDraft({ areaCode: AREA_CODES[area] ?? 'MATERO' });
    setAreaPickerOpen(false);
  };

  const handleUseCurrentLocation = async () => {
    setRequestingLocation(true);
    setLocationError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationError('Location permission was declined. You can enter the incident coordinates manually or select a general area.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLatitude(position.coords.latitude.toFixed(7));
      setLongitude(position.coords.longitude.toFixed(7));
      updateDraft({
        exactLocation: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy ?? undefined,
        },
      });
    } catch {
      setLocationError('The device could not determine a location. Enter the incident coordinates manually or choose a general area.');
    } finally {
      setRequestingLocation(false);
    }
  };

  const handleNext = () => {
    if (privacy === 'exact') {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!latitude.trim() || !longitude.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        setLocationError('Enter a valid incident latitude and longitude. Coordinates must describe the incident location, not your current position.');
        return;
      }
      setLocationError(null);
      updateDraft({
        areaCode: AREA_CODES[areaDesc] ?? 'MATERO',
        exactLocation: { latitude: lat, longitude: lng },
      });
      router.push('/report/review');
      return;
    }
    updateDraft({
      areaCode: AREA_CODES[areaDesc] ?? 'MATERO',
      exactLocation: undefined,
    });
    router.push('/report/review');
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
          <Text style={styles.stepCount}>STEP 3 OF 4</Text>
        </View>

        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Location privacy</Text>
          <Text style={styles.subheading}>
            Choose a Lusaka area. Exact incident coordinates are optional and shared only if you choose them.
          </Text>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Report progress"
          accessibilityValue={{ min: 0, max: 100, now: 75 }}
          style={styles.progressTrack}
        >
          <View style={styles.progressValue} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.privacyCallout}>
          <Ionicons name="shield-checkmark-outline" size={19} color={colors.brandPrimary} />
          <Text style={styles.privacyCalloutText}>
            Area-only reports share the selected area without GPS coordinates. Exact coordinates are included only when you select that option.
          </Text>
        </View>

        <View style={styles.areaCard}>
          <Text style={styles.sectionLabel}>Lusaka Area / District</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: areaPickerOpen }}
            accessibilityLabel={`Selected area: ${areaDesc}`}
            accessibilityHint="Opens the Lusaka area list"
            onPress={() => setAreaPickerOpen((open) => !open)}
            style={({ pressed }) => [styles.areaPicker, pressed && styles.pressed]}
          >
            <Text style={styles.areaPickerValue}>{areaDesc}</Text>
            <Ionicons
              name={areaPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          {areaPickerOpen ? (
            <View style={styles.areaOptions}>
              {lusakaAreas.map((area) => {
                const isSelected = areaDesc === area;
                return (
                  <Pressable
                    key={area}
                    onPress={() => handleSelectArea(area)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.areaOption,
                      isSelected && styles.areaOptionSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.areaOptionText, isSelected && styles.areaOptionTextSelected]}>
                      {area}
                    </Text>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={18} color={colors.brandPrimary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <View accessibilityRole="radiogroup" style={styles.precisionSection}>
          <Text style={styles.precisionHeading}>Precision Level</Text>
          <ChoiceCard
            icon="map-outline"
            title="Area-level only"
            badge="Recommended"
            description="Shares the selected area only. No GPS coordinates are included."
            selected={privacy === 'area'}
            onPress={() => handleSelectPrivacy('area')}
          />
          <ChoiceCard
            icon="location-outline"
            title="Exact incident location"
            description="Includes precise coordinates with your report. Choose this only if the exact spot is important for the response."
            selected={privacy === 'exact'}
            onPress={() => handleSelectPrivacy('exact')}
          />
        </View>

        {privacy === 'exact' ? (
          <View style={styles.section}>
            {locationError && (
              <Banner variant="danger" title="Check the location" message={locationError} />
            )}
            <Banner
              variant="info"
              title="Incident location only"
              message="Enter the location where the incident happened, not your current position. You can switch back to general area at any time."
            />
            <CoordinateField
              label="Latitude"
              placeholder="For example -15.3875"
              value={latitude}
              onChangeText={(v) => {
                setLatitude(v);
                setLocationError(null);
              }}
            />
            <CoordinateField
              label="Longitude"
              placeholder="For example 28.3228"
              value={longitude}
              onChangeText={(v) => {
                setLongitude(v);
                setLocationError(null);
              }}
            />
            <Button
              title={requestingLocation ? 'Getting location…' : 'Use my current location'}
              variant="secondary"
              onPress={handleUseCurrentLocation}
              disabled={requestingLocation}
            />
          </View>
        ) : null}
      </ScrollView>

      <StepFooter>
        <Button title="Continue to Review" onPress={handleNext} />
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
  subheading: {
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
    width: '75%',
    height: '100%',
    borderRadius: radii.full,
    backgroundColor: colors.textInverse,
  },
  content: {
    padding: spacing[6],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  privacyCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radii.xl,
    backgroundColor: colors.brandPrimarySubtle,
    padding: spacing[4],
  },
  privacyCalloutText: {
    flex: 1,
    color: colors.brandPrimary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  areaCard: {
    gap: spacing[2],
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceDefault,
    padding: spacing[4],
  },
  sectionLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  areaPicker: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceDefault,
    paddingHorizontal: spacing[3],
  },
  areaPickerValue: {
    color: colors.textPrimary,
    fontSize: fontSize.base,
  },
  areaOptions: {
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    paddingTop: spacing[1],
  },
  areaOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.md,
    paddingHorizontal: spacing[3],
  },
  areaOptionSelected: {
    backgroundColor: colors.brandPrimarySubtle,
  },
  areaOptionText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
  },
  areaOptionTextSelected: {
    color: colors.brandPrimary,
    fontWeight: fontWeight.semibold,
  },
  precisionSection: {
    gap: spacing[2],
  },
  precisionHeading: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  section: {
    gap: spacing[3],
  },
  field: {
    gap: spacing[1],
  },
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  coordinateInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceDefault,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: fontSize.base,
    color: colors.textPrimary,
  },
  coordinateInputFocused: {
    borderColor: colors.brandPrimary,
    borderWidth: 2,
    paddingHorizontal: spacing[3] - 1,
    paddingVertical: spacing[3] - 1,
  },
  pressed: {
    opacity: 0.75,
  },
});
