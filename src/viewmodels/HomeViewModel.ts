import { useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

import { getFirstName, getGreeting } from '../constants/format';
import { BookingModel } from '../models/BookingModel';
import { SportType } from '../models/FieldModel';
import { FieldModel } from '../models/FieldModel';
import { UserModel } from '../models/UserModel';
import { bookingService } from '../services/bookingService';
import { fieldService } from '../services/fieldService';
import { userService } from '../services/userService';
import { useViewModelSubscription } from './useViewModelSubscription';
import { ViewModel } from './ViewModel';

export interface HomeState {
  greeting: string;
  firstName: string;
  user: UserModel | null;
  featuredFields: FieldModel[];
  sports: SportType[];
  nextBooking: BookingModel | null;
  fieldCount: number;
  storageNotice: string | null;
}

const initialHomeState: HomeState = {
  greeting: getGreeting(),
  firstName: '',
  user: null,
  featuredFields: [],
  sports: [],
  nextBooking: null,
  fieldCount: 0,
  storageNotice: null,
};

export class HomeViewModel extends ViewModel<HomeState> {
  constructor() {
    super(initialHomeState);
    this.load();
  }

  load = (): void => {
    const user = userService.getProfile();
    this.setState({
      greeting: getGreeting(),
      firstName: getFirstName(user.fullName),
      user,
      featuredFields: fieldService.getFeatured(),
      sports: fieldService.getSports(),
      nextBooking: bookingService.getNextUpcoming(),
      fieldCount: fieldService.getAll().length,
      storageNotice: userService.getStorageNotice(),
    });
  };
}

export function useHomeViewModel(): HomeViewModel {
  const viewModel = useMemo(() => new HomeViewModel(), []);
  useViewModelSubscription(viewModel);

  useFocusEffect(
    useCallback(() => {
      viewModel.load();
    }, [viewModel]),
  );

  return viewModel;
}
