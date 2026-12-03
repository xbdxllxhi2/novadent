export type AlertKind = 'allergy' | 'condition' | 'medication';
export type AlertSeverity = 'info' | 'warn' | 'danger';

export interface MedicalAlert {
  id: string;
  kind: AlertKind;
  label: string;
  severity: AlertSeverity;
}

/** Demographics captured at the desk. Clinical content lives in the patient's dossiers. */
export interface Patient {
  id: string;
  /** `P-000123`, allocated by the backend. */
  fileNumber: string;
  firstNameLatin: string;
  lastNameLatin: string;
  firstNameArabic: string;
  lastNameArabic: string;
  gender: 'M' | 'F';
  /** `YYYY-MM-DD` or null when unknown. */
  birthDate: string | null;
  /** E.164, `+222XXXXXXXX`. */
  phone: string;
  phone2: string | null;
  address: string | null;
  profession: string | null;
  alerts: MedicalAlert[];
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PatientInput = Omit<
  Patient,
  'id' | 'fileNumber' | 'archived' | 'createdAt' | 'updatedAt'
>;

export type PatientSearchField = 'name' | 'phone' | 'fileNumber';
export const PATIENT_SEARCH_FIELDS: PatientSearchField[] = ['name', 'phone', 'fileNumber'];

/** Each criterion looks only at its own field; those given must all match. */
export type PatientFilter = Partial<Record<PatientSearchField, string>>;

export interface PatientSearchOptions {
  includeArchived?: boolean;
  limit?: number;
}

export function emptyPatientInput(): PatientInput {
  return {
    firstNameLatin: '',
    lastNameLatin: '',
    firstNameArabic: '',
    lastNameArabic: '',
    gender: 'M',
    birthDate: null,
    phone: '',
    phone2: null,
    address: null,
    profession: null,
    alerts: [],
    notes: '',
  };
}
