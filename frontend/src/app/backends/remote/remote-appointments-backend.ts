import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  Appointment,
  AppointmentFilter,
  AppointmentInput,
} from '../../domain/appointments/appointment.model';
import { AppointmentsBackend } from '../../domain/appointments/appointments-backend';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemoteAppointmentsBackend extends AppointmentsBackend {
  private readonly api = inject(Api);

  list(filter: AppointmentFilter): Observable<Appointment[]> {
    return this.api.get('/appointments', { ...filter });
  }
  create(input: AppointmentInput): Observable<Appointment> {
    return this.api.post('/appointments', input);
  }
  update(id: string, input: AppointmentInput): Observable<Appointment> {
    return this.api.put(`/appointments/${id}`, input);
  }
  cancel(id: string): Observable<Appointment> {
    return this.api.post(`/appointments/${id}/cancel`);
  }
  markHonored(id: string, consultationId: string): Observable<Appointment> {
    return this.api.post(`/appointments/${id}/honored`, { consultationId });
  }
}
