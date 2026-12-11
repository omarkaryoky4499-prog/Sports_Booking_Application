import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FieldModel } from '../../models/FieldModel';
import { filterFields, selectNearbyFields } from '../fieldSearch';

const fields: FieldModel[] = [
  {
    id: 'field-cairo',
    name: 'Cairo Stadium',
    sport: 'Football',
    area: 'Nasr City',
    city: 'Cairo',
    address: 'Cairo International Stadium, Nasr City',
    latitude: 30.068988,
    longitude: 31.311365,
    pricePerHour: 450,
    description: 'Full-size pitch',
    amenities: [],
    surface: 'Natural grass',
    capacity: '22 players',
    openingHours: '16:00 – 23:00',
    availableSlots: ['18:00'],
    accentColor: '#0F8B5F',
    rating: 4.5,
    reviewCount: 2,
  },
  {
    id: 'field-elite',
    name: 'Elite Arena',
    sport: 'Basketball',
    area: 'New Cairo',
    city: 'Cairo',
    address: 'Fifth Settlement',
    latitude: 30.007,
    longitude: 31.491,
    pricePerHour: 300,
    description: 'Indoor court',
    amenities: [],
    surface: 'Hardwood',
    capacity: '10 players',
    openingHours: '10:00 – 23:00',
    availableSlots: ['18:00'],
    accentColor: '#1D4E89',
    rating: 4.8,
    reviewCount: 3,
  },
  {
    id: 'field-green',
    name: 'Green Park Tennis',
    sport: 'Tennis',
    area: 'Maadi',
    city: 'Cairo',
    address: 'Road 9, Maadi',
    latitude: 29.9603,
    longitude: 31.2497,
    pricePerHour: 200,
    description: 'Clay court',
    amenities: [],
    surface: 'Clay',
    capacity: '4 players',
    openingHours: '08:00 – 22:00',
    availableSlots: ['09:00'],
    accentColor: '#C47B2B',
    rating: 4.2,
    reviewCount: 1,
  },
];

describe('filterFields', () => {
  it('matches a case-insensitive query against name, area, and sport', () => {
    const matches = filterFields(fields, { query: 'nasr', sport: 'All', area: 'All', maxPrice: null });
    assert.deepEqual(matches.map((field) => field.id), ['field-cairo']);
  });

  it('combines sport, area, and maximum price', () => {
    const bySport = filterFields(fields, { query: '', sport: 'Basketball', area: 'All', maxPrice: null });
    const byArea = filterFields(fields, { query: '', sport: 'All', area: 'Maadi', maxPrice: null });
    const byPrice = filterFields(fields, { query: '', sport: 'All', area: 'All', maxPrice: 300 });
    const excluded = filterFields(fields, { query: 'padel', sport: 'Football', area: 'Maadi', maxPrice: 100 });

    assert.deepEqual(bySport.map((field) => field.id), ['field-elite']);
    assert.deepEqual(byArea.map((field) => field.id), ['field-green']);
    assert.deepEqual(
      byPrice.map((field) => field.id),
      ['field-elite', 'field-green'],
    );
    assert.equal(excluded.length, 0);
  });

  it('keeps every field when the query and filters are open', () => {
    const matches = filterFields(fields, { query: '   ', sport: 'All', area: 'All', maxPrice: null });
    assert.equal(matches.length, fields.length);
  });
});

describe('selectNearbyFields', () => {
  it('returns fields inside the radius, sorted nearest first, and falls back when none qualify', () => {
    const nearNasrCity = selectNearbyFields(fields, 30.068988, 31.311365, 8);
    assert.equal(nearNasrCity.fallback, false);
    assert.equal(nearNasrCity.fields[0]?.id, 'field-cairo');
    assert.ok(nearNasrCity.fields.every((field) => field.distanceKm <= 8));

    const noneNearby = selectNearbyFields(fields, 31.2, 29.9, 5);
    assert.equal(noneNearby.fallback, true);
    assert.equal(noneNearby.fields[0]?.id, 'field-cairo');
    assert.equal(noneNearby.fields.length, fields.length);
  });
});
