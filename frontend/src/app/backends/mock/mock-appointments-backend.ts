import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BackendError } from '../../core/backend-error';
import type {
  Appointment,
  AppointmentFilter,
  AppointmentInput,
} from '../../domain/appointments/appointment.model';
import { AppointmentsBackend } from '../../domain/appointments/appointments-backend';
import type { Patient } from '../../domain/patients/patient.model';
import type { Doctor } from '../../domain/staff/staff.model';
import { newId } from './ids';
import { respond } from './latency';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';

@Injectable({ providedIn: 'root' })
export class MockAppointmentsBackend extends AppointmentsBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);

  list(filter: AppointmentFilter): Observable<Appointment[]> {
    return respond(() => {
      this.auth.require('appointment.read');
      return this.appointments()
        .where(
          (a) =>
            (!filter.from || a.startsAt >= filter.from) &&
            (!filter.to || a.startsAt < filter.to) &&
            (!filter.patientId || a.patientId === filter.patientId) &&
            (!filter.doctorId || a.doctorId === filter.doctorId),
        )
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    });
  }

  create(input: AppointmentInput): Observable<Appointment> {
    return respond(() => {
      const session = this.auth.require('appointment.create');
      this.validate(input);
      return this.appointments().insert({
        id: newId(),
        patientId: input.patientId,
        doctorId: input.doctorId,
        startsAt: input.startsAt,
        reason: input.reason.trim(),
        status: 'planned',
        consultationId: null,
        createdBy: session.user.id,
        createdAt: new Date().toISOString(),
      });
    });
  }

  update(id: string, patch: Partial<AppointmentInput>): Observable<Appointment> {
    return respond(() => {
      this.auth.require('appointment.update');
      const a = this.appointments().require(id);
      if (a.status !== 'planned') throw new BackendError('conflict', { status: a.status });
      const next = { ...a, ...patch, reason: (patch.reason ?? a.reason).trim() };
      this.validate(next);
      return this.appointments().update(id, next);
    });
  }

  cancel(id: string): Observable<Appointment> {
    return respond(() => {
      this.auth.require('appointment.cancel');
      const a = this.appointments().require(id);
      if (a.status !== 'planned') throw new BackendError('conflict', { status: a.status });
      return this.appointments().update(id, { status: 'cancelled' });
    });
  }

  markHonored(id: string, consultationId: string): Observable<Appointment> {
    return respond(() => {
      this.auth.require('consultation.register');
      const a = this.appointments().require(id);
      if (a.status !== 'planned') throw new BackendError('conflict', { status: a.status });
      return this.appointments().update(id, { status: 'honored', consultationId });
    });
  }

  private appointments() {
    return this.db.collection<Appointment>('appointments');
  }

  private validate(input: AppointmentInput): void {
    this.db.collection<Patient>('patients').require(input.patientId);
    const doctor = this.db.collection<Doctor>('doctors').require(input.doctorId);
    if (!doctor.active) throw new BackendError('validation', { field: 'doctorId' });
    if (Number.isNaN(Date.parse(input.startsAt)))
      throw new BackendError('validation', { field: 'startsAt' });
  }
}
