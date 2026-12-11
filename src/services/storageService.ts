import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  bookings: 'playmore.bookings.v1',
  user: 'playmore.user.v1',
  preferences: 'playmore.preferences.v1',
  reviews: 'playmore.reviews.v1',
} as const;

export type StorageRead<T> =
  | { status: 'missing' }
  | { status: 'ok'; value: T }
  | { status: 'error' };

export async function readStored<T>(key: string): Promise<StorageRead<T>> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) {
      return { status: 'missing' };
    }
    return { status: 'ok', value: JSON.parse(raw) as T };
  } catch {
    return { status: 'error' };
  }
}

export async function writeStored(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('Device storage is unavailable. Please try again.');
  }
}
