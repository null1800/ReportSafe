import * as Location from 'expo-location';

const LOCATION_TIMEOUT_MS = 20_000;

export type LocationPermissionResult =
  | { status: 'granted' }
  | { status: 'services-disabled' }
  | { status: 'denied'; canAskAgain: boolean };

export type DeviceLocationResult =
  | {
      status: 'located';
      latitude: number;
      longitude: number;
      accuracyMeters: number | null;
      capturedAt: string;
      province: string | null;
      district: string | null;
      constituency: string | null;
      ward: string | null;
      label: string | null;
      geocodingUnavailable: boolean;
    }
  | { status: 'services-disabled' }
  | { status: 'permission-denied'; canAskAgain: boolean }
  | { status: 'timeout' }
  | { status: 'unavailable'; message: string };

export type DetectedLocation = Extract<DeviceLocationResult, { status: 'located' }>;

export async function requestLocationPermission(): Promise<LocationPermissionResult> {
  if (!(await Location.hasServicesEnabledAsync())) {
    return { status: 'services-disabled' };
  }

  const permission = await Location.requestForegroundPermissionsAsync();
  return permission.granted
    ? { status: 'granted' }
    : { status: 'denied', canAskAgain: permission.canAskAgain };
}

function getLocationWithTimeout(): Promise<Location.LocationObject> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('LOCATION_TIMEOUT'));
    }, LOCATION_TIMEOUT_MS);

    Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: true,
    }).then(
      (position) => {
        clearTimeout(timeout);
        resolve(position);
      },
      (error: unknown) => {
        clearTimeout(timeout);
        reject(error);
      }
    );
  });
}

export async function getDeviceLocation(): Promise<DeviceLocationResult> {
  if (!(await Location.hasServicesEnabledAsync())) {
    return { status: 'services-disabled' };
  }

  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    return { status: 'permission-denied', canAskAgain: permission.canAskAgain };
  }

  try {
    const position = await getLocationWithTimeout();
    if (position.mocked) {
      return {
        status: 'unavailable',
        message: 'The device marked this position as simulated. Use a live GPS reading or select an area manually.',
      };
    }

    let place: Location.LocationGeocodedAddress | undefined;
    let geocodingUnavailable = false;
    try {
      [place] = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    } catch {
      geocodingUnavailable = true;
    }

    const province = place?.region ?? null;
    const district = place?.district ?? place?.subregion ?? null;
    const label = [district, place?.city, province]
      .filter((value, index, values): value is string => Boolean(value) && values.indexOf(value) === index)
      .join(', ') || null;

    return {
      status: 'located',
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracyMeters: position.coords.accuracy,
      capturedAt: new Date(position.timestamp).toISOString(),
      province,
      district,
      constituency: null,
      ward: null,
      label,
      geocodingUnavailable,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'LOCATION_TIMEOUT') {
      return { status: 'timeout' };
    }
    return {
      status: 'unavailable',
      message: error instanceof Error ? error.message : 'The device could not determine a location.',
    };
  }
}
