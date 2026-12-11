import { useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { SPORT_TYPES, SportType } from '../models/FieldModel';
import { UserModel } from '../models/UserModel';
import { bookingService } from '../services/bookingService';
import { reviewService } from '../services/reviewService';
import { userService } from '../services/userService';
import { FormErrors, validateProfileForm } from '../services/validation';
import { useViewModelSubscription } from './useViewModelSubscription';
import { ViewModel } from './ViewModel';

export interface ProfileDraft {
  fullName: string;
  email: string;
  phone: string;
  city: string;
}

export interface UserState {
  user: UserModel | null;
  bookingsCount: number;
  upcomingCount: number;
  reviewsCount: number;
  sports: SportType[];
  editing: boolean;
  draft: ProfileDraft;
  fieldErrors: FormErrors;
  profileError: string | null;
  saveNotice: string | null;
  saving: boolean;
}

const emptyDraft: ProfileDraft = {
  fullName: '',
  email: '',
  phone: '',
  city: '',
};

const initialUserState: UserState = {
  user: null,
  bookingsCount: 0,
  upcomingCount: 0,
  reviewsCount: 0,
  sports: [...SPORT_TYPES],
  editing: false,
  draft: emptyDraft,
  fieldErrors: {},
  profileError: null,
  saveNotice: null,
  saving: false,
};

export class UserViewModel extends ViewModel<UserState> {
  constructor() {
    super(initialUserState);
    this.load();
  }

  load = (): void => {
    const user = userService.getProfile();
    this.setState({
      user,
      bookingsCount: bookingService.getAll().length,
      upcomingCount: bookingService.getUpcoming().length,
      reviewsCount: reviewService.getByAuthor(user.fullName).length,
      sports: [...SPORT_TYPES],
      draft: this.state.editing ? this.state.draft : draftFromUser(user),
    });
  };

  beginEdit = (): void => {
    if (!this.state.user) {
      return;
    }
    this.setState({
      editing: true,
      draft: draftFromUser(this.state.user),
      fieldErrors: {},
      profileError: null,
      saveNotice: null,
    });
  };

  cancelEdit = (): void => {
    this.setState({
      editing: false,
      draft: this.state.user ? draftFromUser(this.state.user) : emptyDraft,
      fieldErrors: {},
      profileError: null,
    });
  };

  setDraftField = (field: keyof ProfileDraft, value: string): void => {
    this.setState({
      draft: { ...this.state.draft, [field]: value },
      fieldErrors: { ...this.state.fieldErrors, [field]: undefined },
      profileError: null,
      saveNotice: null,
    });
  };

  saveProfile = async (): Promise<boolean> => {
    if (this.state.saving) {
      return false;
    }
    const validation = validateProfileForm(this.state.draft);
    if (!validation.ok) {
      this.setState({ fieldErrors: validation.fields, profileError: validation.message, saveNotice: null });
      return false;
    }

    this.setState({ saving: true, profileError: null });
    try {
      const user = await userService.updateProfile(this.state.draft);
      this.setState({
        user,
        draft: draftFromUser(user),
        editing: false,
        saving: false,
        fieldErrors: {},
        profileError: null,
        saveNotice: 'Profile saved on this device.',
        reviewsCount: reviewService.getByAuthor(user.fullName).length,
      });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Profile changes could not be saved. Please try again.';
      this.setState({ saving: false, profileError: message });
      return false;
    }
  };

  setFavoriteSport = async (favoriteSport: SportType): Promise<void> => {
    try {
      const user = await userService.updateFavoriteSport(favoriteSport);
      this.setState({ user, profileError: null, saveNotice: 'Favourite sport saved.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The favourite sport could not be saved. Please try again.';
      this.setState({ profileError: message, saveNotice: null });
    }
  };
}

function draftFromUser(user: UserModel): ProfileDraft {
  return {
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
  };
}

export function useUserViewModel(): UserViewModel {
  const viewModel = useMemo(() => new UserViewModel(), []);
  useViewModelSubscription(viewModel);

  useFocusEffect(
    useCallback(() => {
      viewModel.load();
    }, [viewModel]),
  );

  return viewModel;
}
