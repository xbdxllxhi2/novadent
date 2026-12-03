import type { Specialty } from '../dossiers/dossier.model';

export interface ClinicSettings {
  id: 'clinic';
  name: string;
  address: string;
  phone: string;
  /** Default desk charge pre-filled when a visit is registered, integer MRU. */
  consultationFee: number;
  currency: 'MRU';
}

/**
 * A doctor as everyone sees them, derived from their account (`id` is the account's): the accounts
 * whose role runs consultations, plus anyone still named on a record (`active` false).
 */
export interface Doctor {
  id: string;
  nameLatin: string;
  nameArabic: string;
  /** The same list as the fiches. Not printed on the ordonnance. */
  specialties: Specialty[];
  active: boolean;
}

export interface StaffUser {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  /** Only used while the role runs consultations. */
  nameArabic: string;
  specialties: Specialty[];
  active: boolean;
}

export type UserInput = Omit<StaffUser, 'id'> & { id?: string };

/** How a user is named on visits and printed documents: `Dr` unless a title is already there. */
export function doctorName(displayName: string): string {
  const name = displayName.trim();
  return /^(dr|pr|docteur|professeur)\.?(\s|$)/i.test(name) ? name : `Dr ${name}`;
}

export const MIN_PASSWORD_LENGTH = 8;
/** Lower case, no accents or spaces: typed at every sign-in. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;
