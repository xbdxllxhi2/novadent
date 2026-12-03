import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, contentChild, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { PatientName } from '../../shared/ui/patient-name';
import { PhonePipe } from '../../shared/ui/phone.pipe';

/**
 * The day's expected patients, in columns that line up with the queues below (stacked when narrow).
 * A page that acts on a row passes `<ng-template #action let-a>`.
 */
@Component({
  selector: 'app-today-appointments',
  imports: [NgTemplateOutlet, RouterLink, TranslocoModule, AppDatePipe, PatientName, PhonePipe],
  templateUrl: './today-appointments.html',
  host: { class: '@container block divide-y divide-surface-800 px-4' },
})
export class TodayAppointments {
  protected readonly patients = inject(PatientNamesStore);
  protected readonly staff = inject(StaffStore);

  readonly appointments = input.required<Appointment[]>();
  readonly showDoctor = input(true);
  protected readonly action = contentChild<TemplateRef<{ $implicit: Appointment }>>('action');

  protected readonly columns =
    '@3xl:grid-cols-[126px_minmax(0,1fr)_90px_130px_minmax(0,1.4fr)_100px] @3xl:gap-x-3';
}
