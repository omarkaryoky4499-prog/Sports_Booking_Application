import { roundRating } from '../constants/format';
import { FieldModel, FieldSearchFilters, SportType } from '../models/FieldModel';
import { DEFAULT_NEARBY_RADIUS_KM, filterFields, selectNearbyFields } from './fieldSearch';
import { localDataStore } from './localDataStore';

export interface FieldSearchOutcome {
  results: FieldModel[];
  nearbyFallback: boolean;
  nearbyRadiusKm: number;
}

export class FieldService {
  getAll(): FieldModel[] {
    return localDataStore.fields
      .map((field) => this.withRating(field))
      .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  }

  getById(id: string): FieldModel | undefined {
    return this.getAll().find((field) => field.id === id);
  }

  getFeatured(): FieldModel[] {
    return this.getAll();
  }

  search(filters: FieldSearchFilters, radiusKm = DEFAULT_NEARBY_RADIUS_KM): FieldModel[] {
    return this.searchWithMeta(filters, radiusKm).results;
  }

  searchWithMeta(filters: FieldSearchFilters, radiusKm = DEFAULT_NEARBY_RADIUS_KM): FieldSearchOutcome {
    const matched = filterFields(this.getAll(), filters);
    if (!filters.nearby || filters.latitude == null || filters.longitude == null) {
      return { results: matched, nearbyFallback: false, nearbyRadiusKm: radiusKm };
    }
    if (!Number.isFinite(filters.latitude) || !Number.isFinite(filters.longitude)) {
      return { results: matched, nearbyFallback: false, nearbyRadiusKm: radiusKm };
    }

    const nearby = selectNearbyFields(matched, filters.latitude, filters.longitude, radiusKm);
    return {
      results: nearby.fields,
      nearbyFallback: nearby.fallback,
      nearbyRadiusKm: radiusKm,
    };
  }

  getSports(): SportType[] {
    const sports: SportType[] = [];
    localDataStore.fields.forEach((field) => {
      if (!sports.includes(field.sport)) {
        sports.push(field.sport);
      }
    });
    return sports;
  }

  getAreas(): string[] {
    const areas: string[] = [];
    localDataStore.fields.forEach((field) => {
      if (!areas.includes(field.area)) {
        areas.push(field.area);
      }
    });
    return areas;
  }

  private withRating(field: (typeof localDataStore.fields)[number]): FieldModel {
    const ratings = localDataStore.reviews
      .filter((review) => review.fieldId === field.id)
      .map((review) => review.rating);
    const rating =
      ratings.length === 0 ? 0 : roundRating(ratings.reduce((sum, value) => sum + value, 0) / ratings.length);

    return {
      ...field,
      rating,
      reviewCount: ratings.length,
    };
  }
}

export const fieldService = new FieldService();
