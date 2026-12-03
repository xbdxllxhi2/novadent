/**
 * A dossier is one clinical file ("fiche") of a patient for one specialty. The same patient can
 * hold several: a general care file with Dr A and an orthodontic file with Dr B. Each specialty
 * has its own sheet; visits are recorded as consultations attached to the dossier.
 */
export type Specialty = 'general' | 'perio' | 'ortho';
export const SPECIALTIES: Specialty[] = ['general', 'perio', 'ortho'];

/** Soins dentaires (omnipraticien). */
export interface GeneralSheet {
  kind: 'general';
  medicalHistory: string;
  dentalHistory: string;
  exam: string;
  diagnosis: string;
  plan: string;
}

/** Parodontologie. Indices are percentages; site lists are free text (`16 MV 5mm, 26 D 6mm`). */
export interface PerioSheet {
  kind: 'perio';
  medicalHistory: string;
  smoker: boolean;
  brushingPerDay: number | null;
  plaqueIndex: number | null;
  bleedingIndex: number | null;
  pockets: string;
  mobility: string;
  recession: string;
  diagnosis: string;
  plan: string;
}

export type AngleClass = 'I' | 'II' | 'III';
export const ANGLE_CLASSES: AngleClass[] = ['I', 'II', 'III'];

/** Orthodontie. Overjet and overbite in millimetres. */
export interface OrthoSheet {
  kind: 'ortho';
  medicalHistory: string;
  habits: string;
  angleClass: AngleClass | null;
  overjet: number | null;
  overbite: number | null;
  crowding: string;
  midline: string;
  diagnosis: string;
  appliance: string;
  durationMonths: number | null;
  plan: string;
}

export type Sheet = GeneralSheet | PerioSheet | OrthoSheet;

export interface Dossier {
  id: string;
  patientId: string;
  specialty: Specialty;
  /** Doctor in charge of this file. */
  doctorId: string;
  /** Why the file was opened. */
  reason: string;
  sheet: Sheet;
  createdAt: string;
  updatedAt: string;
}

export interface DossierInput {
  patientId: string;
  specialty: Specialty;
  doctorId: string;
  reason: string;
}

export function emptySheet(specialty: Specialty): Sheet {
  switch (specialty) {
    case 'general':
      return {
        kind: 'general',
        medicalHistory: '',
        dentalHistory: '',
        exam: '',
        diagnosis: '',
        plan: '',
      };
    case 'perio':
      return {
        kind: 'perio',
        medicalHistory: '',
        smoker: false,
        brushingPerDay: null,
        plaqueIndex: null,
        bleedingIndex: null,
        pockets: '',
        mobility: '',
        recession: '',
        diagnosis: '',
        plan: '',
      };
    case 'ortho':
      return {
        kind: 'ortho',
        medicalHistory: '',
        habits: '',
        angleClass: null,
        overjet: null,
        overbite: null,
        crowding: '',
        midline: '',
        diagnosis: '',
        appliance: '',
        durationMonths: null,
        plan: '',
      };
  }
}
