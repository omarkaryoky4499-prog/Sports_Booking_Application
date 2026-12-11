import fieldSeedsJson from '../assets/data/fields.json';
import bookingSeedsJson from '../assets/data/bookings.json';
import reviewSeedsJson from '../assets/data/reviews.json';
import userJson from '../assets/data/user.json';
import { shiftIsoDate } from '../constants/format';
import { BookingModel, BookingSeed, BookingStatus } from '../models/BookingModel';
import { FieldSeed, isSportType } from '../models/FieldModel';
import { ReviewSeed } from '../models/ReviewModel';
import { UserModel, UserPreferences } from '../models/UserModel';
import { DEFAULT_NEARBY_RADIUS_KM } from './fieldSearch';
import { STORAGE_KEYS, readStored, writeStored } from './storageService';

function isFieldSeed(value: unknown): value is FieldSeed {
  return typeof value === 'object' && value !== null && 'id' in value && 'name' in value;
}

function isBookingStatus(value: unknown): value is BookingStatus {
  return value === 'upcoming' || value === 'completed' || value === 'cancelled';
}

function isStoredBooking(value: unknown): value is BookingModel {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const booking = value as Partial<BookingModel>;
  return (
    typeof booking.id === 'string' &&
    typeof booking.fieldId === 'string' &&
    typeof booking.fieldName === 'string' &&
    typeof booking.sport === 'string' &&
    isSportType(booking.sport) &&
    typeof booking.area === 'string' &&
    typeof booking.address === 'string' &&
    typeof booking.date === 'string' &&
    typeof booking.startTime === 'string' &&
    typeof booking.durationHours === 'number' &&
    typeof booking.totalPrice === 'number' &&
    isBookingStatus(booking.status)
  );
}

function isStoredReview(value: unknown): value is ReviewSeed {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const review = value as Partial<ReviewSeed>;
  return (
    typeof review.id === 'string' &&
    typeof review.fieldId === 'string' &&
    typeof review.authorName === 'string' &&
    typeof review.rating === 'number' &&
    typeof review.comment === 'string' &&
    typeof review.date === 'string'
  );
}

function isStoredUser(value: unknown): value is UserModel {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const user = value as Partial<UserModel>;
  return (
    typeof user.id === 'string' &&
    typeof user.fullName === 'string' &&
    typeof user.email === 'string' &&
    typeof user.phone === 'string' &&
    typeof user.city === 'string' &&
    typeof user.memberSince === 'string' &&
    typeof user.favoriteSport === 'string' &&
    isSportType(user.favoriteSport)
  );
}

function isStoredPreferences(value: unknown): value is UserPreferences {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const preferences = value as Partial<UserPreferences>;
  return (
    typeof preferences.favoriteSport === 'string' &&
    isSportType(preferences.favoriteSport) &&
    typeof preferences.searchRadiusKm === 'number' &&
    preferences.searchRadiusKm > 0
  );
}

class LocalDataStore {
  readonly fields: FieldSeed[];
  reviews: ReviewSeed[];
  bookings: BookingModel[];
  user: UserModel;
  preferences: UserPreferences;
  storageNotice: string | null = null;

  constructor() {
    this.fields = (fieldSeedsJson as unknown[]).filter(isFieldSeed) as FieldSeed[];
    this.reviews = reviewSeedsJson as ReviewSeed[];
    this.user = userJson as UserModel;
    this.preferences = {
      favoriteSport: this.user.favoriteSport,
      searchRadiusKm: DEFAULT_NEARBY_RADIUS_KM,
    };
    this.bookings = (bookingSeedsJson as BookingSeed[])
      .map((seed) => this.hydrateBooking(seed))
      .filter((booking): booking is BookingModel => booking !== null);
  }

  hydrateBooking(seed: BookingSeed): BookingModel | null {
    const field = this.fields.find((item) => item.id === seed.fieldId);
    if (!field) {
      return null;
    }

    return {
      id: seed.id,
      fieldId: field.id,
      fieldName: field.name,
      sport: field.sport,
      area: field.area,
      address: field.address,
      date: shiftIsoDate(seed.dayOffset),
      startTime: seed.startTime,
      durationHours: seed.durationHours,
      totalPrice: field.pricePerHour * seed.durationHours,
      status: seed.status,
    };
  }

  async hydrate(): Promise<void> {
    const [storedBookings, storedUser, storedPreferences, storedReviews] = await Promise.all([
      readStored<unknown[]>(STORAGE_KEYS.bookings),
      readStored<unknown>(STORAGE_KEYS.user),
      readStored<unknown>(STORAGE_KEYS.preferences),
      readStored<unknown[]>(STORAGE_KEYS.reviews),
    ]);

    const notices: string[] = [];
    const bookingsReady = this.applyBookings(storedBookings, notices);
    const userReady = this.applyUser(storedUser, notices);
    const preferencesReady = this.applyPreferences(storedPreferences, notices);
    const reviewsReady = this.applyReviews(storedReviews, notices);

    if (notices.length > 0) {
      this.storageNotice = `Saved ${notices.join(', ')} could not be read. The built-in catalogue is being used for that data.`;
    }

    const writes: Promise<void>[] = [];
    if (bookingsReady) {
      writes.push(this.persistBookings());
    }
    if (userReady) {
      writes.push(this.persistUser());
    }
    if (preferencesReady) {
      writes.push(this.persistPreferences());
    }
    if (reviewsReady) {
      writes.push(this.persistReviews());
    }

    try {
      await Promise.all(writes);
    } catch {
      this.storageNotice =
        this.storageNotice ??
        'Saved data could not be written on this device. New changes may be lost after a restart.';
    }
  }

  async persistBookings(): Promise<void> {
    await writeStored(STORAGE_KEYS.bookings, this.bookings);
  }

  async persistUser(): Promise<void> {
    await writeStored(STORAGE_KEYS.user, this.user);
  }

  async persistPreferences(): Promise<void> {
    await writeStored(STORAGE_KEYS.preferences, this.preferences);
  }

  async persistReviews(): Promise<void> {
    await writeStored(STORAGE_KEYS.reviews, this.reviews);
  }

  private applyBookings(stored: Awaited<ReturnType<typeof readStored<unknown[]>>>, notices: string[]): boolean {
    if (stored.status === 'error') {
      notices.push('bookings');
      return false;
    }
    if (stored.status === 'missing' || !Array.isArray(stored.value)) {
      return true;
    }
    const valid = stored.value.filter(isStoredBooking);
    if (valid.length !== stored.value.length) {
      notices.push('bookings');
    }
    if (valid.length === stored.value.length || valid.length > 0) {
      this.bookings = valid;
    }
    return true;
  }

  private applyUser(stored: Awaited<ReturnType<typeof readStored<unknown>>>, notices: string[]): boolean {
    if (stored.status === 'error') {
      notices.push('profile');
      return false;
    }
    if (stored.status === 'ok' && isStoredUser(stored.value)) {
      this.user = stored.value;
      this.preferences = { ...this.preferences, favoriteSport: stored.value.favoriteSport };
      return true;
    }
    if (stored.status === 'ok') {
      notices.push('profile');
    }
    return true;
  }

  private applyPreferences(
    stored: Awaited<ReturnType<typeof readStored<unknown>>>,
    notices: string[],
  ): boolean {
    if (stored.status === 'error') {
      notices.push('preferences');
      return false;
    }
    if (stored.status === 'ok' && isStoredPreferences(stored.value)) {
      this.preferences = {
        favoriteSport: this.user.favoriteSport,
        searchRadiusKm: stored.value.searchRadiusKm,
      };
      return true;
    }
    if (stored.status === 'ok') {
      notices.push('preferences');
    }
    return true;
  }

  private applyReviews(stored: Awaited<ReturnType<typeof readStored<unknown[]>>>, notices: string[]): boolean {
    if (stored.status === 'error') {
      notices.push('reviews');
      return false;
    }
    if (stored.status === 'missing' || !Array.isArray(stored.value)) {
      return true;
    }
    const valid = stored.value.filter(isStoredReview);
    if (valid.length !== stored.value.length) {
      notices.push('reviews');
    }
    if (valid.length === stored.value.length || valid.length > 0) {
      this.reviews = valid;
    }
    return true;
  }
}

export const localDataStore = new LocalDataStore();
