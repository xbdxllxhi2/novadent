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
 * What visits, fiches and appointments point to. Created and kept in step by the account of a user
 * who runs consultations; switched off, never deleted, so past visits keep their doctor.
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
  /** Their doctor record, kept (inactive) if they stop practising. Set by the backend. */
  doctorId: string | null;
  active: boolean;
}

export type UserInput = Omit<StaffUser, 'id' | 'doctorId'> & { id?: string };

/** The part of an account only doctors have. */
export interface DoctorProfile {
  nameArabic: string;
  specialties: Specialty[];
}

/** How a user is named on visits and printed documents: `Dr` unless a title is already there. */
export function doctorName(displayName: string): string {
  const name = displayName.trim();
  return /^(dr|pr|docteur|professeur)\.?(\s|$)/i.test(name) ? name : `Dr ${name}`;
}

export const MIN_PASSWORD_LENGTH = 8;
/** Lower case, no accents or spaces: typed at every sign-in. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;
