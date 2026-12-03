import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Linking } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import type { LocationPrivacy } from '@reportsafe/api-client';
import { Button, Banner } from '../../src/components';
import { ChoiceCard, StepFooter } from '../../src/components/layout';
import { useReportContext } from '../../src/context/ReportContext';
import { citizenClient } from '../../src/lib/api';
import { getDeviceLocation, requestLocationPermission } from '../../src/lib/location';

/**
 * Latitudes and longitudes in Lusaka are negative/positive decimals. The
 * decimal-pad keyboard has no minus key on iOS, so use a keyboard that does.
 */
const COORDINATE_KEYBOARD = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

function normalizeAreaName(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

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
  const [areas, setAreas] = useState<Array<{ code: string; name: string; centroidLat: number | null; centroidLng: number | null }>>([]);
  const [areasLoaded, setAreasLoaded] = useState(false);
  const [areaSearch, setAreaSearch] = useState('');
  const [customArea, setCustomArea] = useState(draft.areaCode.startsWith('CUSTOM_') ? draft.areaCode.slice(7) : '');
  const [landmark, setLandmark] = useState(draft.locationLabel ?? '');
  const [gpsLabel, setGpsLabel] = useState(draft.detectedLocation?.label ?? '');
  const [privacy, setPrivacy] = useState<LocationPrivacy>(draft.exactLocation ? 'exact' : 'area');
  const [areaDesc, setAreaDesc] = useState('');
  const [areaPickerOpen, setAreaPickerOpen] = useState(false);
  const [latitude, setLatitude] = useState(draft.exactLocation?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(draft.exactLocation?.longitude?.toString() ?? '');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [requestingLocation, setRequestingLocation] = useState(false);

  useEffect(() => {
    let active = true;
    void citizenClient.getAreas().then((rows) => {
      if (!active) return;
      setAreas(rows);
      setAreaDesc(rows.find((area) => area.code === draft.areaCode)?.name ?? '');
      setAreasLoaded(true);
    }).catch(() => {
      if (active) { setAreasLoaded(false); setLocationError('Could not load supported areas. Check your connection and retry.'); }
    });
    return () => { active = false; };
  }, []);

  const handleSelectPrivacy = (mode: LocationPrivacy) => {
    setPrivacy(mode);
    setLocationError(null);
    if (mode === 'area') {
      updateDraft({ exactLocation: undefined });
    } else if (draft.detectedLocation) {
      setLatitude(draft.detectedLocation.latitude.toString());
      setLongitude(draft.detectedLocation.longitude.toString());
      updateDraft({
        exactLocation: {
          latitude: draft.detectedLocation.latitude,
          longitude: draft.detectedLocation.longitude,
          accuracyMeters: draft.detectedLocation.accuracyMeters ?? undefined,
          capturedAt: draft.detectedLocation.capturedAt,
        },
        locationSource: 'gps',
      });
    }
  };

  const handleSelectArea = (area: string) => {
    setAreaDesc(area);
    const selected = areas.find((item) => item.name === area);
    if (selected) updateDraft({ areaCode: selected.code, locationSource: 'manual' });
    setAreaPickerOpen(false);
  };

  const handleUseCurrentLocation = async () => {
    setRequestingLocation(true);
    setLocationError(null);
    try {
      if (draft.locationPermission !== 'granted') {
        const permission = await requestLocationPermission();
        if (permission.status === 'services-disabled') {
          updateDraft({ locationPermission: 'services-disabled' });
          setLocationError('Location services are off. Enable location services in device settings, then retry GPS detection. You can still select an area manually.');
          return;
        }
        if (permission.status === 'denied') {
          updateDraft({ locationPermission: 'denied' });
          setLocationError(permission.canAskAgain
            ? 'Location permission was denied. Allow access to retry, or select an area manually.'
            : 'Location permission is blocked. Enable it in app settings, or select an area manually.');
          return;
        }
        updateDraft({ locationPermission: 'granted' });
      }
      const location = await getDeviceLocation();
      if (location.status === 'services-disabled') {
        updateDraft({ locationPermission: 'services-disabled' });
        setLocationError('Location services are off. Enable location services in device settings, then retry GPS detection. You can still select an area manually.');
        return;
      }
      if (location.status === 'permission-denied') {
        updateDraft({ locationPermission: 'denied' });
        setLocationError(location.canAskAgain
          ? 'Location permission was denied. Allow access to retry, or select an area manually.'
          : 'Location permission is blocked. Enable it in app settings, or select an area manually.');
        return;
      }
      if (location.status === 'timeout') {
        setLocationError('GPS did not return a fix within 20 seconds. Move to an area with a clearer sky view and retry, or continue with an area selection.');
        return;
      }
      if (location.status === 'unavailable') {
        setLocationError(`${location.message} Retry GPS detection or select an area manually.`);
        return;
      }

      const detectedLocation = location;
      setLatitude(location.latitude.toFixed(7));
      setLongitude(location.longitude.toFixed(7));
      setGpsLabel(location.label ?? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`);

      const matchedArea = areas.find((area) => [location.district, location.label]
        .some((value) => value && normalizeAreaName(value) === normalizeAreaName(area.name)));
      const areaUpdates = !draft.areaCode && matchedArea
        ? { areaCode: matchedArea.code, locationSource: 'gps' as const }
        : {};
      updateDraft({
        detectedLocation,
        ...areaUpdates,
        ...(privacy === 'exact' ? {
          exactLocation: {
            latitude: location.latitude,
            longitude: location.longitude,
            accuracyMeters: location.accuracyMeters ?? undefined,
            capturedAt: location.capturedAt,
          },
          locationSource: 'gps' as const,
        } : {}),
        locationLabel: location.label ?? undefined,
      });

      if (matchedArea && !draft.areaCode) setAreaDesc(matchedArea.name);
      if (location.accuracyMeters !== null && location.accuracyMeters > 100) {
        setLocationError(`GPS fix received, but its estimated uncertainty is ±${Math.round(location.accuracyMeters)} m. Retry for better accuracy or continue with an area-only report.`);
      } else if (location.geocodingUnavailable) {
        setLocationError('GPS coordinates were detected, but the device could not resolve administrative place names. Select the area manually if it is not already known.');
      } else {
        setLocationError(null);
      }
    } catch (error) {
      setLocationError(error instanceof Error
        ? `Could not detect the device location: ${error.message}`
        : 'Could not detect the device location. Retry GPS detection or select an area manually.');
    } finally {
      setRequestingLocation(false);
    }
  };

  useEffect(() => {
    if (draft.locationPermission === 'granted' && !draft.detectedLocation) {
      void handleUseCurrentLocation();
    }
  }, [draft.locationPermission, draft.detectedLocation]);

  useEffect(() => {
    if (!areasLoaded || !draft.detectedLocation || draft.areaCode) return;
    const matchedArea = areas.find((area) => [draft.detectedLocation?.district, draft.detectedLocation?.label]
      .some((value) => value && normalizeAreaName(value) === normalizeAreaName(area.name)));
    if (matchedArea) {
      setAreaDesc(matchedArea.name);
      updateDraft({ areaCode: matchedArea.code, locationSource: 'gps' });
    }
  }, [areasLoaded, areas, draft.detectedLocation, draft.areaCode, updateDraft]);

  const handleOpenMap = async (latitudeValue: number, longitudeValue: number) => {
    const url = `https://www.openstreetmap.org/?mlat=${latitudeValue}&mlon=${longitudeValue}#map=17/${latitudeValue}/${longitudeValue}`;
    try {
      await Linking.openURL(url);
    } catch (error) {
      setLocationError(error instanceof Error
        ? `Could not open the map: ${error.message}`
        : 'Could not open a map for this location.');
    }
  };

  const handleOpenDetectedMap = () => {
    const location = draft.detectedLocation;
    if (location) void handleOpenMap(location.latitude, location.longitude);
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
      if (!areasLoaded || (!draft.areaCode.startsWith('CUSTOM_') && !areas.some((area) => area.code === draft.areaCode))) {
        setLocationError('Select a listed area or enter an unlisted area before continuing.');
        return;
      }
      updateDraft({
        areaCode: draft.areaCode,
        exactLocation: {
          latitude: lat,
          longitude: lng,
          ...(draft.locationSource === 'gps' && draft.detectedLocation &&
              draft.detectedLocation.latitude === lat && draft.detectedLocation.longitude === lng
            ? {
                accuracyMeters: draft.detectedLocation.accuracyMeters ?? undefined,
                capturedAt: draft.detectedLocation.capturedAt,
              }
            : {}),
        },
        locationSource: draft.locationSource ?? 'manual',
        locationLabel: landmark.trim() || customArea.trim() || gpsLabel || undefined,
      });
      router.push('/report/review');
      return;
    }
    if (!areasLoaded || (!draft.areaCode.startsWith('CUSTOM_') && !areas.some((area) => area.code === draft.areaCode))) {
      setLocationError('Select a listed area or enter an unlisted area before continuing.');
      return;
    }
    updateDraft({
      areaCode: draft.areaCode,
      exactLocation: undefined,
      locationLabel: landmark.trim() || customArea.trim() || undefined,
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
            Review your detected reporting location or choose a Lusaka area. Exact coordinates are shared only if you choose them.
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
            GPS is used only after permission. Area-only reports share the selected area without coordinates; exact coordinates are included only when you select that option.
          </Text>
        </View>

        {draft.locationPermission === 'declined' ? (
          <Banner
            variant="info"
            title="GPS not enabled"
            message="No device coordinates were collected. Select a supported area manually to continue; an area-only report will not include GPS coordinates."
          />
        ) : null}
        {draft.locationPermission === 'services-disabled' ? (
          <Banner
            variant="warning"
            title="Location services are off"
            message="Enable location services in device settings and retry GPS detection, or continue with a manually selected area."
          />
        ) : null}
        {draft.locationPermission === 'denied' ? (
          <Banner
            variant="warning"
            title="Location permission not granted"
            message="ReportSafe could not access device location. Retry GPS detection or select a supported area manually."
          />
        ) : null}
        {locationError ? (
          <Banner
            variant={draft.detectedLocation ? 'warning' : 'danger'}
            title="Location detection"
            message={locationError}
          />
        ) : null}
        {!draft.detectedLocation ? (
          <Button
            title={requestingLocation ? 'Detecting GPS location…' : 'Retry GPS detection'}
            variant="secondary"
            onPress={handleUseCurrentLocation}
            loading={requestingLocation}
            disabled={requestingLocation}
          />
        ) : null}

        {draft.detectedLocation ? (
          <View style={styles.gpsCard}>
            <View style={styles.gpsHeader}>
              <View style={styles.gpsIcon}>
                <Ionicons name="location" size={20} color={colors.brandPrimary} />
              </View>
              <View style={styles.gpsHeadingCopy}>
                <Text style={styles.gpsTitle}>GPS pin detected</Text>
                <Text style={styles.gpsLabel}>{gpsLabel}</Text>
              </View>
            </View>
            <Text style={styles.gpsCoordinates}>
              {draft.detectedLocation.latitude.toFixed(7)}, {draft.detectedLocation.longitude.toFixed(7)}
            </Text>
            <Text style={styles.gpsMeta}>
              {draft.detectedLocation.accuracyMeters === null
                ? 'GPS accuracy not provided'
                : `Estimated accuracy ±${Math.round(draft.detectedLocation.accuracyMeters)} m`}
              {' · '}
              {new Date(draft.detectedLocation.capturedAt).toLocaleString()}
            </Text>
            <View style={styles.adminDetails}>
              {[
                ['Province', draft.detectedLocation.province],
                ['District', draft.detectedLocation.district],
                ['Constituency', draft.detectedLocation.constituency],
                ['Ward', draft.detectedLocation.ward],
              ].map(([label, value]) => (
                <Text key={label} style={styles.adminDetail}>
                  {label}: {value || 'Not provided by device geocoder'}
                </Text>
              ))}
            </View>
            {draft.detectedLocation.geocodingUnavailable ? (
              <Text style={styles.geocodeNotice}>
                Place-name lookup is unavailable. The GPS coordinates are still available; verify the area selection below.
              </Text>
            ) : null}
            <View style={styles.gpsActions}>
              <Button
                title="Retry GPS detection"
                variant="secondary"
                onPress={handleUseCurrentLocation}
                loading={requestingLocation}
                disabled={requestingLocation}
              />
              <Pressable
                accessibilityRole="link"
                onPress={handleOpenDetectedMap}
                style={({ pressed }) => [styles.mapPreview, pressed && styles.pressed]}
              >
                <Ionicons name="map-outline" size={20} color={colors.brandPrimary} />
                <Text style={styles.mapPreviewText}>Open map with this pin</Text>
              </Pressable>
              <Text style={styles.mapDisclosure}>
                Opening the map shares these coordinates with OpenStreetMap. This is separate from sharing an exact location with your report.
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.areaCard}>
          <Text style={styles.sectionLabel}>Area / District</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: areaPickerOpen }}
            accessibilityLabel={`Selected area: ${areaDesc || customArea || 'none'}`}
            accessibilityHint="Opens the supported area list"
            onPress={() => setAreaPickerOpen((open) => !open)}
            style={({ pressed }) => [styles.areaPicker, pressed && styles.pressed]}
          >
            <Text style={styles.areaPickerValue}>{areaDesc || customArea || 'Choose a supported area'}</Text>
            <Ionicons
              name={areaPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          {areaPickerOpen ? (
            <View style={styles.areaOptions}>
              {areas.filter((area) => area.name.toLowerCase().includes(areaSearch.toLowerCase())).map((area) => {
                const isSelected = draft.areaCode === area.code;
                return (
                  <Pressable
                    key={area.code}
                    onPress={() => handleSelectArea(area.name)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.areaOption,
                      isSelected && styles.areaOptionSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.areaOptionText, isSelected && styles.areaOptionTextSelected]}>
                      {area.name}
                    </Text>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={18} color={colors.brandPrimary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <TextInput value={areaSearch} onChangeText={setAreaSearch} placeholder="Search supported areas" placeholderTextColor={colors.textDisabled} style={styles.coordinateInput} accessibilityLabel="Search supported areas" />
          <TextInput value={customArea} onChangeText={(value) => { setCustomArea(value); updateDraft({ areaCode: value.trim() ? `CUSTOM_${value.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 55)}` : '', locationSource: 'manual' }); }} placeholder="Area not listed? Enter its name" placeholderTextColor={colors.textDisabled} style={styles.coordinateInput} accessibilityLabel="Unlisted area" />
          <TextInput value={landmark} onChangeText={setLandmark} placeholder="Community, street, or landmark (optional)" placeholderTextColor={colors.textDisabled} style={styles.coordinateInput} accessibilityLabel="Community, street, or landmark" />
          <Text style={styles.locationSource}>{draft.areaCode.startsWith('CUSTOM_') ? `Manual area: ${customArea}` : draft.locationSource === 'gps' ? `Area identified from GPS${gpsLabel ? `: ${gpsLabel}` : ''}` : draft.areaCode ? 'Area selected manually' : 'No area selected'}</Text>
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
            <Banner
              variant="info"
              title="Confirm this is the right incident location"
              message="The GPS pin marks where you are reporting from and may differ from where the incident happened. Choose an area or enter incident coordinates manually if the event occurred elsewhere."
            />
            <CoordinateField
              label="Latitude"
              placeholder="For example -15.3875"
              value={latitude}
              onChangeText={(v) => {
                setLatitude(v);
                updateDraft({ locationSource: 'manual' });
                setLocationError(null);
              }}
            />
            <CoordinateField
              label="Longitude"
              placeholder="For example 28.3228"
              value={longitude}
              onChangeText={(v) => {
                setLongitude(v);
                updateDraft({ locationSource: 'manual' });
                setLocationError(null);
              }}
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
  gpsCard: {
    gap: spacing[3],
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceDefault,
    padding: spacing[4],
  },
  gpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  gpsIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandPrimarySubtle,
  },
  gpsHeadingCopy: {
    flex: 1,
    gap: spacing[1],
  },
  gpsTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  gpsLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  gpsCoordinates: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontFamily: 'monospace',
    fontWeight: fontWeight.semibold,
  },
  gpsMeta: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  adminDetails: {
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    paddingTop: spacing[2],
    gap: spacing[1],
  },
  adminDetail: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  geocodeNotice: {
    color: colors.warning,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  gpsActions: {
    gap: spacing[2],
  },
  mapDisclosure: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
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
  locationSource: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18 },
  mapPreview: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingHorizontal: spacing[3], borderRadius: radii.lg, backgroundColor: colors.brandPrimarySubtle },
  mapPreviewText: { color: colors.brandPrimary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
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
