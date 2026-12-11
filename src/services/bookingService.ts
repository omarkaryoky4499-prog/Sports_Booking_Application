import { BookingConflictInput, BookingModel, CreateBookingInput } from '../models/BookingModel';
import { detectBookingConflict, explainInvalidSlot } from './bookingRules';
import { fieldService } from './fieldService';
import { localDataStore } from './localDataStore';

function sortBySchedule(a: BookingModel, b: BookingModel): number {
  const byDate = a.date.localeCompare(b.date);
  if (byDate !== 0) {
    return byDate;
  }
  return a.startTime.localeCompare(b.startTime);
}

export class BookingService {
  getAll(): BookingModel[] {
    return [...localDataStore.bookings];
  }

  getById(id: string): BookingModel | undefined {
    return localDataStore.bookings.find((booking) => booking.id === id);
  }

  getUpcoming(): BookingModel[] {
    return this.getAll()
      .filter((booking) => booking.status === 'upcoming')
      .sort(sortBySchedule);
  }

  getPrevious(): BookingModel[] {
    return this.getAll()
      .filter((booking) => booking.status === 'completed' || booking.status === 'cancelled')
      .sort((a, b) => sortBySchedule(b, a));
  }

  getNextUpcoming(): BookingModel | null {
    return this.getUpcoming()[0] ?? null;
  }

  hasConflict(input: BookingConflictInput): boolean {
    return detectBookingConflict(localDataStore.bookings, input);
  }

  async create(input: CreateBookingInput): Promise<BookingModel> {
    const field = fieldService.getById(input.fieldId);
    if (!field) {
      throw new Error('Selected field is no longer available.');
    }

    const invalid = explainInvalidSlot({
      date: input.date,
      startTime: input.startTime,
      durationHours: input.durationHours,
      availableSlots: field.availableSlots,
    });
    if (invalid) {
      throw new Error(invalid);
    }
    if (this.hasConflict(input)) {
      throw new Error('That time was just reserved. Choose another slot.');
    }

    const booking: BookingModel = {
      id: `book-${Date.now()}`,
      fieldId: field.id,
      fieldName: field.name,
      sport: field.sport,
      area: field.area,
      address: field.address,
      date: input.date,
      startTime: input.startTime,
      durationHours: input.durationHours,
      totalPrice: field.pricePerHour * input.durationHours,
      status: 'upcoming',
    };

    const previous = localDataStore.bookings;
    localDataStore.bookings = [...previous, booking];
    try {
      await localDataStore.persistBookings();
    } catch {
      localDataStore.bookings = previous;
      throw new Error('The booking could not be saved on this device. Please try again.');
    }
    return booking;
  }

  async cancel(id: string): Promise<BookingModel> {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error('That booking could not be found.');
    }
    if (existing.status !== 'upcoming') {
      throw new Error('Only upcoming bookings can be cancelled.');
    }

    const updated: BookingModel = { ...existing, status: 'cancelled' };
    const previous = localDataStore.bookings;
    localDataStore.bookings = previous.map((booking) => (booking.id === id ? updated : booking));
    try {
      await localDataStore.persistBookings();
    } catch {
      localDataStore.bookings = previous;
      throw new Error('The cancellation could not be saved. The booking is still active.');
    }
    return updated;
  }
}

export const bookingService = new BookingService();
