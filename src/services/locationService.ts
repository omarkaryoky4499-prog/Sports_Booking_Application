import * as Location from 'expo-location';

export interface DeviceCoordinates {
  latitude: number;
  longitude: number;
}

const LOCATION_TIMEOUT_MS = 12000;

export async function readDeviceLocation(): Promise<DeviceCoordinates> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Location permission was denied. You can still search by name, sport, or area.');
    }

    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      throw new Error('Location is turned off on this device. Turn it on, or search by area.');
    }

    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      rejectAfter(LOCATION_TIMEOUT_MS, 'Location timed out. Try again, or search by area.'),
    ]);
    const { latitude, longitude } = position.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error('A usable location could not be read from this device.');
    }
    return { latitude, longitude };
  } catch (error) {
    if (error instanceof Error && isLocationMessage(error.message)) {
      throw error;
    }
    throw new Error('Location could not be read. You can still search by name, sport, or area.');
  }
}

function isLocationMessage(message: string): boolean {
  return (
    message.includes('permission') ||
    message.includes('turned off') ||
    message.includes('timed out') ||
    message.includes('usable location')
  );
}

function rejectAfter(milliseconds: number, message: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(message)), milliseconds);
  });
}
