/**
 * A booked slot: who, with which doctor, when, why. Deliberately light: no chairs, no durations,
 * no conflicts. When the patient shows up the desk registers the visit from the appointment,
 * which marks it honored.
 */
export type AppointmentStatus = 'planned' | 'honored' | 'cancelled';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  /** ISO instant; shown in the reader's own timezone. */
  startsAt: string;
  reason: string;
  status: AppointmentStatus;
  /** The visit registered when the patient arrived. */
  consultationId: string | null;
  createdBy: string;
  createdAt: string;
}

export interface AppointmentInput {
  patientId: string;
  doctorId: string;
  startsAt: string;
  reason: string;
}

export interface AppointmentFilter {
  /** Instants, `from` included and `to` excluded. */
  from?: string;
  to?: string;
  patientId?: string;
  doctorId?: string;
}
