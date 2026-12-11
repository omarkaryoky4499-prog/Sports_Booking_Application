import { useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { FieldModel, FieldSearchFilters, isSportType, PriceOption, SportType } from '../models/FieldModel';
import { fieldService } from '../services/fieldService';
import { readDeviceLocation } from '../services/locationService';
import { googleMapsDirectionsUrl, googleMapsPlaceUrl, openGoogleMaps } from '../services/mapsService';
import { userService } from '../services/userService';
import { useViewModelSubscription } from './useViewModelSubscription';
import { ViewModel } from './ViewModel';

export const PRICE_OPTIONS: PriceOption[] = [
  { label: 'Any price', value: null },
  { label: 'Up to 300', value: 300 },
  { label: 'Up to 400', value: 400 },
  { label: 'Up to 500', value: 500 },
];

export interface FieldState {
  query: string;
  sport: SportType | 'All';
  area: string;
  maxPrice: number | null;
  sports: string[];
  areas: string[];
  priceOptions: PriceOption[];
  results: FieldModel[];
  selectedField: FieldModel | null;
  nearby: boolean;
  latitude: number | null;
  longitude: number | null;
  nearbyFallback: boolean;
  nearbyRadiusKm: number;
  locating: boolean;
  locationNotice: string | null;
  mapError: string | null;
}

function createFieldState(): FieldState {
  return {
    query: '',
    sport: 'All',
    area: 'All',
    maxPrice: null,
    sports: ['All', ...fieldService.getSports()],
    areas: ['All', ...fieldService.getAreas()],
    priceOptions: PRICE_OPTIONS,
    results: [],
    selectedField: null,
    nearby: false,
    latitude: null,
    longitude: null,
    nearbyFallback: false,
    nearbyRadiusKm: 40,
    locating: false,
    locationNotice: null,
    mapError: null,
  };
}

export class FieldViewModel extends ViewModel<FieldState> {
  constructor() {
    super(createFieldState());
  }

  setQuery = (query: string): void => {
    this.setState({ query });
  };

  setSport = (sport: string): void => {
    this.setState({ sport: isSportType(sport) ? sport : 'All' });
  };

  setArea = (area: string): void => {
    this.setState({ area });
  };

  setMaxPrice = (maxPrice: number | null): void => {
    this.setState({ maxPrice });
  };

  toFilters(): FieldSearchFilters {
    return {
      query: this.state.query.trim(),
      sport: this.state.sport,
      area: this.state.area,
      maxPrice: this.state.maxPrice,
    };
  }

  findNearby = async (): Promise<FieldSearchFilters | null> => {
    if (this.state.locating) {
      return null;
    }
    this.setState({ locating: true, locationNotice: null });
    try {
      const coordinates = await readDeviceLocation();
      const filters: FieldSearchFilters = {
        query: this.state.query.trim(),
        sport: this.state.sport,
        area: 'All',
        maxPrice: this.state.maxPrice,
        nearby: true,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      };
      this.setState({ locating: false, locationNotice: null, area: 'All' });
      return filters;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Location could not be read. You can still search by name, sport, or area.';
      this.setState({ locating: false, locationNotice: message });
      return null;
    }
  };

  applyFilters = (filters: FieldSearchFilters): void => {
    const sport = filters.sport === 'All' || isSportType(filters.sport) ? filters.sport : 'All';
    const normalized: FieldSearchFilters = {
      query: filters.query.trim(),
      sport,
      area: filters.area || 'All',
      maxPrice: filters.maxPrice,
      nearby: filters.nearby,
      latitude: filters.latitude,
      longitude: filters.longitude,
    };
    try {
      const radiusKm = userService.getPreferences().searchRadiusKm;
      const outcome = fieldService.searchWithMeta(normalized, radiusKm);
      this.setState({
        query: normalized.query,
        sport: normalized.sport,
        area: normalized.area,
        maxPrice: normalized.maxPrice,
        nearby: Boolean(normalized.nearby),
        latitude: normalized.latitude ?? null,
        longitude: normalized.longitude ?? null,
        results: outcome.results,
        nearbyFallback: outcome.nearbyFallback,
        nearbyRadiusKm: outcome.nearbyRadiusKm,
        locationNotice: null,
      });
    } catch {
      this.setState({
        results: [],
        nearbyFallback: false,
        locationNotice: 'Field search could not be completed. Please try again.',
      });
    }
  };

  openInGoogleMaps = async (): Promise<void> => {
    await this.openMap(googleMapsPlaceUrl);
  };

  openDirections = async (): Promise<void> => {
    await this.openMap(googleMapsDirectionsUrl);
  };

  loadField = (fieldId: string): void => {
    this.setState({
      selectedField: fieldService.getById(fieldId) ?? null,
    });
  };

  get resultSummary(): string {
    const count = this.state.results.length;
    const noun = count === 1 ? 'field' : 'fields';
    if (this.state.nearbyFallback) {
      return `No fields within ${this.state.nearbyRadiusKm} km. Showing the ${count} closest ${noun}.`;
    }
    const filters = this.describeFilters();
    return filters ? `${count} ${noun} · ${filters}` : `${count} ${noun} in Cairo`;
  }

  private describeFilters(): string {
    const parts: string[] = [];
    if (this.state.query.trim()) {
      parts.push(`“${this.state.query.trim()}”`);
    }
    if (this.state.sport !== 'All') {
      parts.push(this.state.sport);
    }
    if (this.state.area !== 'All') {
      parts.push(this.state.area);
    }
    if (this.state.maxPrice != null) {
      parts.push(`up to ${this.state.maxPrice} EGP`);
    }
    if (this.state.nearby && !this.state.nearbyFallback) {
      parts.push('near you');
    }
    return parts.join(' · ');
  }

  private openMap = async (buildUrl: (latitude: number, longitude: number) => string): Promise<void> => {
    const field = this.state.selectedField;
    if (!field || !Number.isFinite(field.latitude) || !Number.isFinite(field.longitude)) {
      this.setState({ mapError: 'This field does not have a map location yet.' });
      return;
    }
    try {
      await openGoogleMaps(buildUrl(field.latitude, field.longitude));
      this.setState({ mapError: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google Maps could not be opened on this device.';
      this.setState({ mapError: message });
    }
  };
}

export function useFieldSearchViewModel(): FieldViewModel {
  const viewModel = useMemo(() => new FieldViewModel(), []);
  useViewModelSubscription(viewModel);
  return viewModel;
}

export function useFieldsListViewModel(filters: FieldSearchFilters): FieldViewModel {
  const viewModel = useMemo(() => {
    const next = new FieldViewModel();
    next.applyFilters(filters);
    return next;
  }, [filters.query, filters.sport, filters.area, filters.maxPrice, filters.nearby, filters.latitude, filters.longitude]);
  useViewModelSubscription(viewModel);
  return viewModel;
}

export function useFieldDetailsViewModel(fieldId: string): FieldViewModel {
  const viewModel = useMemo(() => {
    const next = new FieldViewModel();
    next.loadField(fieldId);
    return next;
  }, [fieldId]);
  useViewModelSubscription(viewModel);

  useFocusEffect(
    useCallback(() => {
      viewModel.loadField(fieldId);
    }, [fieldId, viewModel]),
  );

  return viewModel;
}
