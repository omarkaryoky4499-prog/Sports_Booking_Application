import { SportType } from '../models/FieldModel';
import { UserModel, UserPreferences } from '../models/UserModel';
import { localDataStore } from './localDataStore';
import { ProfileFormInput, validateProfileForm } from './validation';

export class UserService {
  getProfile(): UserModel {
    return localDataStore.user;
  }

  getPreferences(): UserPreferences {
    return localDataStore.preferences;
  }

  getStorageNotice(): string | null {
    return localDataStore.storageNotice;
  }

  async updateFavoriteSport(favoriteSport: SportType): Promise<UserModel> {
    const previousUser = localDataStore.user;
    const previousPreferences = localDataStore.preferences;
    localDataStore.user = { ...previousUser, favoriteSport };
    localDataStore.preferences = { ...previousPreferences, favoriteSport };
    try {
      await Promise.all([localDataStore.persistUser(), localDataStore.persistPreferences()]);
    } catch {
      localDataStore.user = previousUser;
      localDataStore.preferences = previousPreferences;
      throw new Error('The favourite sport could not be saved. Please try again.');
    }
    return localDataStore.user;
  }

  async updateProfile(input: ProfileFormInput): Promise<UserModel> {
    const validation = validateProfileForm(input);
    if (!validation.ok) {
      throw new Error(validation.message ?? 'Check the profile fields and try again.');
    }

    const previous = localDataStore.user;
    localDataStore.user = {
      ...previous,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      city: input.city.trim(),
    };
    try {
      await localDataStore.persistUser();
    } catch {
      localDataStore.user = previous;
      throw new Error('Profile changes could not be saved. Please try again.');
    }
    return localDataStore.user;
  }
}

export const userService = new UserService();
