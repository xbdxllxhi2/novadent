import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth.store';
import {
  balanceOf,
  hasAmount,
  paymentState,
  totalOf,
} from '../../domain/dossiers/consultation-math';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { PatientName } from '../../shared/ui/patient-name';
import { StatusTag } from '../../shared/ui/status-tag';
import { SpecialtyTag } from '../dossiers/specialty-tag';
import { MedicalAlerts } from '../patients/medical-alerts';
import { paymentTone } from './consultation-tone';
import { QUEUE_COLUMNS } from './visit-head';

/**
 * One line of a queue, under `app-visit-head`: time, patient, doctor and reason, money, state. Pages
 * project their own action buttons, so the desk and the doctor read the same row. Alerts and fiche
 * type are clinical information and only show to readers holding `dossier.read`.
 */
@Component({
  selector: 'app-visit-row',
  imports: [
    RouterLink,
    TranslocoModule,
    AppDatePipe,
    MoneyPipe,
    PatientName,
    StatusTag,
    SpecialtyTag,
    MedicalAlerts,
  ],
  templateUrl: './visit-row.html',
  host: { class: 'grid grid-cols-3 gap-x-4 gap-y-2 py-3 ' + QUEUE_COLUMNS },
})
export class VisitRow {
  private readonly patients = inject(PatientNamesStore);
  private readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);

  readonly consultation = input.required<Consultation>();
  readonly index = input<number | null>(null);
  readonly showDoctor = input(true);

  protected readonly patient = computed(() => this.patients.get(this.consultation().patientId));
  protected readonly doctor = computed(() => this.staff.doctor(this.consultation().doctorId));
  protected readonly canReadClinical = computed(() => this.auth.can('dossier.read'));
  protected readonly specialty = computed(() =>
    this.canReadClinical() ? this.consultation().specialty : null,
  );
  protected readonly priced = computed(() => hasAmount(this.consultation()));
  protected readonly total = computed(() => totalOf(this.consultation()));
  protected readonly balance = computed(() => balanceOf(this.consultation()));
  protected readonly payState = computed(() => paymentState(this.consultation()));
  protected readonly payTone = computed(() => paymentTone(this.payState()));
}
