import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BookingModel } from '../../models/BookingModel';
import { detectBookingConflict } from '../bookingRules';

function booking(overrides: Partial<BookingModel> = {}): BookingModel {
  return {
    id: 'book-1',
    fieldId: 'field-cairo',
    fieldName: 'Cairo Stadium',
    sport: 'Football',
    area: 'Nasr City',
    address: 'Cairo International Stadium',
    date: '2026-12-18',
    startTime: '18:00',
    durationHours: 1,
    totalPrice: 450,
    status: 'upcoming',
    ...overrides,
  };
}

describe('detectBookingConflict', () => {
  it('flags a request that overlaps an upcoming booking on the same field and date', () => {
    const existing = [booking({ startTime: '18:00', durationHours: 2 })];

    const conflict = detectBookingConflict(existing, {
      fieldId: 'field-cairo',
      date: '2026-12-18',
      startTime: '19:00',
      durationHours: 1,
    });

    assert.equal(conflict, true);
  });

  it('ignores the following hour, another field, a cancelled booking, and the booking being edited', () => {
    const existing = [
      booking({ id: 'same-slot', startTime: '18:00', durationHours: 1 }),
      booking({ id: 'other-field', fieldId: 'field-elite', startTime: '18:00', durationHours: 1 }),
      booking({ id: 'cancelled', startTime: '18:00', durationHours: 1, status: 'cancelled' }),
      booking({ id: 'other-day', date: '2026-12-19', startTime: '18:00', durationHours: 1 }),
    ];

    assert.equal(
      detectBookingConflict(existing, {
        fieldId: 'field-cairo',
        date: '2026-12-18',
        startTime: '19:00',
        durationHours: 1,
      }),
      false,
    );
    assert.equal(
      detectBookingConflict(existing, {
        fieldId: 'field-green',
        date: '2026-12-18',
        startTime: '18:00',
        durationHours: 1,
      }),
      false,
    );
    assert.equal(
      detectBookingConflict(
        existing.filter((item) => item.id !== 'other-field'),
        {
          fieldId: 'field-cairo',
          date: '2026-12-18',
          startTime: '18:00',
          durationHours: 1,
          ignoreBookingId: 'same-slot',
        },
      ),
      false,
    );
  });

  it('treats a two-hour request as conflicting when only the second hour is taken', () => {
    const existing = [booking({ startTime: '19:00', durationHours: 1 })];

    const conflict = detectBookingConflict(existing, {
      fieldId: 'field-cairo',
      date: '2026-12-18',
      startTime: '18:00',
      durationHours: 2,
    });

    assert.equal(conflict, true);
  });
});
