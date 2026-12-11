import { Linking } from 'react-native';

export function googleMapsPlaceUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

export function googleMapsDirectionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`;
}

export async function openGoogleMaps(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    throw new Error('Google Maps could not be opened on this device.');
  }
}
