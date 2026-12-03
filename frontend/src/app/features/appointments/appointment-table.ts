import { Component, inject, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { TableModule } from 'primeng/table';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { StatusTag } from '../../shared/ui/status-tag';

/** A patient's appointments as columns. */
@Component({
  selector: 'app-appointment-table',
  imports: [TranslocoModule, TableModule, AppDatePipe, StatusTag],
  templateUrl: './appointment-table.html',
  host: { class: 'block overflow-x-auto' },
})
export class AppointmentTable {
  protected readonly staff = inject(StaffStore);

  readonly appointments = input.required<Appointment[]>();
  readonly showStatus = input(false);
  readonly emptyKey = input('patients.noAppointments');

  protected readonly row = (a: Appointment) => a;
  protected readonly tones = { planned: 'info', honored: 'success', cancelled: 'neutral' } as const;
}
