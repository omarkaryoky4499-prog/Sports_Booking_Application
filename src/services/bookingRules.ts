import { addHours, parseIsoDate, rangesOverlap, toIsoDate, toMinutes } from '../constants/format';
import { BookingConflictInput, BookingModel } from '../models/BookingModel';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const BOOKING_WINDOW_DAYS = 6;

export interface SlotCheckInput {
  date: string;
  startTime: string;
  durationHours: number;
  availableSlots: string[];
  now?: Date;
}

export function detectBookingConflict(bookings: BookingModel[], input: BookingConflictInput): boolean {
  return bookings.some((booking) => {
    if (booking.status !== 'upcoming') {
      return false;
    }
    if (input.ignoreBookingId && booking.id === input.ignoreBookingId) {
      return false;
    }
    if (booking.fieldId !== input.fieldId || booking.date !== input.date) {
      return false;
    }
    return rangesOverlap(input.startTime, input.durationHours, booking.startTime, booking.durationHours);
  });
}

export function explainInvalidSlot(input: SlotCheckInput): string | null {
  const now = input.now ?? new Date();
  const date = input.date.trim();
  const time = input.startTime.trim();

  if (!date) {
    return 'Date is required.';
  }
  if (!DATE_PATTERN.test(date) || !isDateInBookingWindow(date, now)) {
    return 'That date is not available.';
  }
  if (!time) {
    return 'Time is required.';
  }
  if (!TIME_PATTERN.test(time)) {
    return 'That time is not valid.';
  }
  if (input.durationHours !== 1 && input.durationHours !== 2) {
    return 'Duration must be 1 or 2 hours.';
  }
  if (!input.availableSlots.includes(time)) {
    return 'That time is not a valid slot.';
  }
  if (input.durationHours === 2 && !input.availableSlots.includes(addHours(time, 1))) {
    return 'A two-hour booking needs the next hour to be open.';
  }
  if (date === toIsoDate(now) && toMinutes(time) <= now.getHours() * 60 + now.getMinutes()) {
    return 'That time has already passed.';
  }
  return null;
}

function isDateInBookingWindow(isoDate: string, now: Date): boolean {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + BOOKING_WINDOW_DAYS);
  const selected = parseIsoDate(isoDate);
  if (Number.isNaN(selected.getTime())) {
    return false;
  }
  return selected >= start && selected <= end;
}
