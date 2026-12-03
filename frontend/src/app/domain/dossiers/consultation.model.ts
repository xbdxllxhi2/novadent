import type { Specialty } from './dossier.model';

/**
 * One payment and its receipt. The visit's amounts are copied at that moment so a reprinted receipt
 * never changes when the doctor prices the treatment later.
 */
export interface Payment {
  id: string;
  /** Receipt number, `R-000001`. */
  number: string;
  at: string;
  amount: number;
  method: PaymentMethod;
  /** What `other` was, in the desk's words; null for the listed methods. */
  methodDetail: string | null;
  /** Name of who collected it. */
  receivedBy: string;
  consultationFee: number | null;
  treatmentAmount: number | null;
  paidBefore: number;
}

/**
 * One visit. The desk registers it (patient, doctor, reason, consultation fee) without touching
 * any clinical file; the doctor attaches the fiche when taking charge, fills the clinical part
 * (acts, notes, prescription) and prices the treatment; the desk collects. Two amounts, two
 * owners: the desk's fee and the doctor's treatment amount.
 */
export type ConsultationStatus = 'waiting' | 'in-progress' | 'done' | 'cancelled';
export const CONSULTATION_STATUSES: ConsultationStatus[] = [
  'waiting',
  'in-progress',
  'done',
  'cancelled',
];

export type PaymentMethod = 'cash' | 'bankily' | 'masrvi' | 'sedad' | 'bank-transfer' | 'other';
export const PAYMENT_METHODS: PaymentMethod[] = [
  'cash',
  'bankily',
  'masrvi',
  'sedad',
  'bank-transfer',
  'other',
];

export interface ConsultationAct {
  id: string;
  /** FDI tooth number, or null for acts that are not tooth-specific. */
  tooth: number | null;
  label: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  /** Null until the doctor attaches a fiche (at take-charge time). */
  dossierId: string | null;
  /** Copied from the dossier so queues can show the file type without a second lookup. */
  specialty: Specialty | null;
  doctorId: string;
  arrivedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  status: ConsultationStatus;
  reason: string;
  /** Clinical content: blank for readers without `dossier.read`. */
  acts: ConsultationAct[];
  notes: string;
  /** Free-text prescription; empty when none was written. */
  prescription: string;
  /** The desk's charge for the visit, integer MRU; null until the desk sets it. */
  consultationFee: number | null;
  /** The doctor's charge for the acts; only the doctor in charge sets or changes it. */
  treatmentAmount: number | null;
  /** Collected so far, against fee + treatment. */
  paid: number;
  /** Oldest first; they add up to `paid`. */
  payments: Payment[];
  createdBy: string;
}

export interface ConsultationInput {
  patientId: string;
  /** Only a doctor registering from a fiche knows this; the desk passes null. */
  dossierId: string | null;
  doctorId: string;
  reason: string;
  consultationFee: number | null;
}

export type ConsultationClinicalPatch = Partial<
  Pick<Consultation, 'acts' | 'notes' | 'prescription'>
>;

export interface PaymentInput {
  amount: number;
  method: PaymentMethod;
  /** Required when the method is `other`. */
  methodDetail: string | null;
}

export interface ConsultationFilter {
  /** Instants on the arrival, `from` included and `to` excluded. */
  from?: string;
  to?: string;
  /** Still owed, or settled; cancelled visits are neither. */
  payment?: 'outstanding' | 'paid';
  patientId?: string;
  dossierId?: string;
  doctorId?: string;
}
