import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Location from 'expo-location';
import { getDeviceLocation, requestLocationPermission } from './location';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  hasServicesEnabledAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));

const position: Location.LocationObject = {
  coords: {
    latitude: -15.3875,
    longitude: 28.3228,
    altitude: null,
    accuracy: 8,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  },
  timestamp: Date.parse('2026-12-03T10:00:00.000Z'),
  mocked: false,
};

const permitted = {
  status: Location.PermissionStatus.GRANTED,
  granted: true,
  canAskAgain: true,
  expires: 'never' as const,
};

describe('device location', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(true);
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(permitted);
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permitted);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position);
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValue([{
      city: 'Lusaka',
      district: 'Matero',
      streetNumber: null,
      street: null,
      region: 'Lusaka Province',
      subregion: null,
      country: 'Zambia',
      postalCode: null,
      name: null,
      isoCountryCode: 'ZM',
      timezone: null,
      formattedAddress: null,
    }]);
  });

  it('does not request permission when device location services are off', async () => {
    jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(false);

    await expect(requestLocationPermission()).resolves.toEqual({ status: 'services-disabled' });
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('accepts a granted native foreground-location permission', async () => {
    await expect(requestLocationPermission()).resolves.toEqual({ status: 'granted' });
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('reports a declined native permission without trying to read coordinates', async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
      expires: 'never',
    });

    await expect(requestLocationPermission()).resolves.toEqual({
      status: 'denied',
      canAskAgain: false,
    });
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('returns the device fix, accuracy, timestamp and available administrative labels', async () => {
    const result = await getDeviceLocation();

    expect(Location.getCurrentPositionAsync).toHaveBeenCalledWith({
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: true,
    });
    expect(result).toMatchObject({
      status: 'located',
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracyMeters: position.coords.accuracy,
      capturedAt: '2026-12-03T10:00:00.000Z',
      province: 'Lusaka Province',
      district: 'Matero',
      label: 'Matero, Lusaka, Lusaka Province',
    });
  });

  it('rejects simulated device coordinates', async () => {
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
      ...position,
      mocked: true,
    });

    await expect(getDeviceLocation()).resolves.toMatchObject({ status: 'unavailable' });
    expect(Location.reverseGeocodeAsync).not.toHaveBeenCalled();
  });

  it('does not retrieve a position after permission has been denied', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: true,
      expires: 'never',
    });

    await expect(getDeviceLocation()).resolves.toEqual({
      status: 'permission-denied',
      canAskAgain: true,
    });
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('returns a visible timeout result when a GPS fix takes too long', async () => {
    jest.useFakeTimers();
    jest.mocked(Location.getCurrentPositionAsync).mockReturnValue(new Promise(() => undefined));

    const result = getDeviceLocation();
    await jest.advanceTimersByTimeAsync(20_000);
    await expect(result).resolves.toEqual({ status: 'timeout' });
    jest.useRealTimers();
  });
});
