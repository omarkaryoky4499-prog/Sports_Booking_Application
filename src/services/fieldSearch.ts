import { FieldModel, FieldSearchFilters } from '../models/FieldModel';

export const DEFAULT_NEARBY_RADIUS_KM = 40;

type SearchableField = Pick<FieldModel, 'name' | 'area' | 'city' | 'address' | 'sport' | 'surface' | 'pricePerHour'>;

export interface NearbySelection<T> {
  fields: T[];
  fallback: boolean;
}

export function filterFields<T extends SearchableField>(fields: T[], filters: FieldSearchFilters): T[] {
  const query = filters.query.trim().toLowerCase();

  return fields.filter((field) => {
    const haystack = [field.name, field.area, field.city, field.address, field.sport, field.surface]
      .join(' ')
      .toLowerCase();
    const matchesQuery = query.length === 0 || haystack.includes(query);
    const matchesSport = filters.sport === 'All' || field.sport === filters.sport;
    const matchesArea = filters.area === 'All' || field.area === filters.area;
    const matchesPrice = filters.maxPrice == null || field.pricePerHour <= filters.maxPrice;
    return matchesQuery && matchesSport && matchesArea && matchesPrice;
  });
}

export function distanceKm(latitudeA: number, longitudeA: number, latitudeB: number, longitudeB: number): number {
  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(latitudeB - latitudeA);
  const longitudeDelta = toRadians(longitudeB - longitudeA);
  const startLatitude = toRadians(latitudeA);
  const endLatitude = toRadians(latitudeB);
  const a =
    Math.sin(latitudeDelta / 2) * Math.sin(latitudeDelta / 2) +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) * Math.sin(longitudeDelta / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function selectNearbyFields<T extends { latitude: number; longitude: number }>(
  fields: T[],
  latitude: number,
  longitude: number,
  radiusKm: number,
): NearbySelection<T & { distanceKm: number }> {
  const ranked = fields
    .map((field) => ({
      ...field,
      distanceKm: distanceKm(latitude, longitude, field.latitude, field.longitude),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.latitude - b.latitude);

  const withinRadius = ranked.filter((field) => field.distanceKm <= radiusKm);
  if (withinRadius.length > 0) {
    return { fields: withinRadius, fallback: false };
  }
  return { fields: ranked, fallback: ranked.length > 0 };
}
