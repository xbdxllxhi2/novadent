import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { AppointmentsBackend } from '../../domain/appointments/appointments-backend';
import { notImplemented } from './not-implemented';

@Injectable({ providedIn: 'root' })
export class RemoteAppointmentsBackend extends AppointmentsBackend {
  list(): Observable<Appointment[]> {
    return notImplemented('AppointmentsBackend.list');
  }
  create(): Observable<Appointment> {
    return notImplemented('AppointmentsBackend.create');
  }
  update(): Observable<Appointment> {
    return notImplemented('AppointmentsBackend.update');
  }
  cancel(): Observable<Appointment> {
    return notImplemented('AppointmentsBackend.cancel');
  }
  markHonored(): Observable<Appointment> {
    return notImplemented('AppointmentsBackend.markHonored');
  }
}
