import { Observable } from 'rxjs';
import type { Appointment, AppointmentFilter, AppointmentInput } from './appointment.model';

export abstract class AppointmentsBackend {
  abstract list(filter: AppointmentFilter): Observable<Appointment[]>;
  abstract create(input: AppointmentInput): Observable<Appointment>;
  /** Only planned appointments can be moved. */
  abstract update(id: string, patch: Partial<AppointmentInput>): Observable<Appointment>;
  abstract cancel(id: string): Observable<Appointment>;
  /** Desk: the patient arrived and a visit was registered for them. */
  abstract markHonored(id: string, consultationId: string): Observable<Appointment>;
}
