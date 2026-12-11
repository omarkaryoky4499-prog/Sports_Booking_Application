import { useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { addHours, toIsoDate } from '../constants/format';
import { BookingModel } from '../models/BookingModel';
import { FieldModel } from '../models/FieldModel';
import { bookingService } from '../services/bookingService';
import { explainInvalidSlot } from '../services/bookingRules';
import { fieldService } from '../services/fieldService';
import { useViewModelSubscription } from './useViewModelSubscription';
import { ViewModel } from './ViewModel';

export type BookingTab = 'upcoming' | 'previous';
export type BookingDuration = 1 | 2;

export interface DateOption {
  iso: string;
  weekday: string;
  day: string;
}

export interface SlotOption {
  time: string;
  available: boolean;
}

export interface BookingState {
  upcoming: BookingModel[];
  previous: BookingModel[];
  tab: BookingTab;
  field: FieldModel | null;
  dates: DateOption[];
  selectedDate: string;
  selectedTime: string;
  durationHours: BookingDuration;
  booking: BookingModel | null;
  error: string | null;
  saving: boolean;
}

function buildDates(): DateOption[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    return {
      iso: toIsoDate(date),
      weekday: offset === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' }),
      day: String(date.getDate()),
    };
  });
}

const initialBookingState: BookingState = {
  upcoming: [],
  previous: [],
  tab: 'upcoming',
  field: null,
  dates: [],
  selectedDate: '',
  selectedTime: '',
  durationHours: 1,
  booking: null,
  error: null,
  saving: false,
};

export class BookingViewModel extends ViewModel<BookingState> {
  constructor() {
    super(initialBookingState);
  }

  loadLists = (): void => {
    this.setState({
      upcoming: bookingService.getUpcoming(),
      previous: bookingService.getPrevious(),
    });
  };

  setTab = (tab: BookingTab): void => {
    this.setState({ tab });
  };

  prepare = (fieldId: string): void => {
    const dates = buildDates();
    this.setState({
      field: fieldService.getById(fieldId) ?? null,
      dates,
      selectedDate: dates[0]?.iso ?? '',
      selectedTime: '',
      durationHours: 1,
      error: null,
    });
  };

  loadBooking = (bookingId: string): void => {
    this.setState({
      booking: bookingService.getById(bookingId) ?? null,
    });
  };

  setDate = (selectedDate: string): void => {
    const selectedTime = this.isTimeAvailable(this.state.selectedTime, this.state.durationHours, selectedDate)
      ? this.state.selectedTime
      : '';
    this.setState({ selectedDate, selectedTime, error: null });
  };

  setTime = (selectedTime: string): void => {
    if (!this.isTimeAvailable(selectedTime)) {
      return;
    }
    this.setState({ selectedTime, error: null });
  };

  setDuration = (durationHours: BookingDuration): void => {
    const selectedTime = this.isTimeAvailable(this.state.selectedTime, durationHours, this.state.selectedDate)
      ? this.state.selectedTime
      : '';
    this.setState({ durationHours, selectedTime, error: null });
  };

  confirm = async (): Promise<BookingModel | null> => {
    if (this.state.saving) {
      return null;
    }
    const { field, selectedDate, selectedTime, durationHours } = this.state;
    if (!field) {
      this.setState({ error: 'This field is unavailable.' });
      return null;
    }

    const invalid = explainInvalidSlot({
      date: selectedDate,
      startTime: selectedTime,
      durationHours,
      availableSlots: field.availableSlots,
    });
    if (invalid) {
      this.setState({ error: invalid });
      return null;
    }
    if (!this.isTimeAvailable(selectedTime, durationHours, selectedDate)) {
      this.setState({ error: 'That slot is no longer open. Pick another time.' });
      return null;
    }

    this.setState({ saving: true, error: null });
    try {
      const booking = await bookingService.create({
        fieldId: field.id,
        date: selectedDate,
        startTime: selectedTime,
        durationHours,
      });
      this.setState({ booking, saving: false, error: null });
      return booking;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to complete this booking.';
      this.setState({ saving: false, error: message });
      return null;
    }
  };

  cancel = async (bookingId: string): Promise<void> => {
    try {
      await bookingService.cancel(bookingId);
      this.loadLists();
      this.setState({ error: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to cancel this booking.';
      this.setState({ error: message });
    }
  };

  get visibleBookings(): BookingModel[] {
    return this.state.tab === 'upcoming' ? this.state.upcoming : this.state.previous;
  }

  get slots(): SlotOption[] {
    if (!this.state.field) {
      return [];
    }
    return this.state.field.availableSlots.map((time) => ({
      time,
      available: this.isTimeAvailable(time),
    }));
  }

  get totalPrice(): number {
    if (!this.state.field) {
      return 0;
    }
    return this.state.field.pricePerHour * this.state.durationHours;
  }

  get canConfirm(): boolean {
    return Boolean(this.state.field) && !this.state.saving;
  }

  get endTime(): string {
    if (!this.state.selectedTime) {
      return '';
    }
    return addHours(this.state.selectedTime, this.state.durationHours);
  }

  private isTimeAvailable(
    time: string,
    duration = this.state.durationHours,
    date = this.state.selectedDate,
  ): boolean {
    const field = this.state.field;
    if (!field || !time || !date) {
      return false;
    }
    const invalid = explainInvalidSlot({
      date,
      startTime: time,
      durationHours: duration,
      availableSlots: field.availableSlots,
    });
    if (invalid) {
      return false;
    }
    return !bookingService.hasConflict({
      fieldId: field.id,
      date,
      startTime: time,
      durationHours: duration,
    });
  }
}

export function useMyBookingsViewModel(): BookingViewModel {
  const viewModel = useMemo(() => {
    const next = new BookingViewModel();
    next.loadLists();
    return next;
  }, []);
  useViewModelSubscription(viewModel);

  useFocusEffect(
    useCallback(() => {
      viewModel.loadLists();
    }, [viewModel]),
  );

  return viewModel;
}

export function useBookingComposerViewModel(fieldId: string): BookingViewModel {
  const viewModel = useMemo(() => {
    const next = new BookingViewModel();
    next.prepare(fieldId);
    return next;
  }, [fieldId]);
  useViewModelSubscription(viewModel);
  return viewModel;
}

export function useBookingConfirmationViewModel(bookingId: string): BookingViewModel {
  const viewModel = useMemo(() => {
    const next = new BookingViewModel();
    next.loadBooking(bookingId);
    return next;
  }, [bookingId]);
  useViewModelSubscription(viewModel);
  return viewModel;
}
