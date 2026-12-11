import { SportType } from './FieldModel';

export interface UserModel {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  memberSince: string;
  favoriteSport: SportType;
}

export interface UserPreferences {
  favoriteSport: SportType;
  searchRadiusKm: number;
}
