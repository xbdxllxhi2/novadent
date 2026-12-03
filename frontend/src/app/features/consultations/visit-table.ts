import { Component, computed, inject, input, output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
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
import { PhonePipe } from '../../shared/ui/phone.pipe';
import { StatusTag } from '../../shared/ui/status-tag';
import { SpecialtyTag } from '../dossiers/specialty-tag';
import { consultationTone, paymentTone } from './consultation-tone';

/** A visit history as columns: when, who, why, status, and the money as numbers. */
@Component({
  selector: 'app-visit-table',
  imports: [
    TranslocoModule,
    Button,
    TableModule,
    AppDatePipe,
    MoneyPipe,
    PatientName,
    PhonePipe,
    StatusTag,
    SpecialtyTag,
  ],
  templateUrl: './visit-table.html',
  host: { class: 'block overflow-x-auto rounded-xl border border-surface-700 bg-surface-900' },
})
export class VisitTable {
  protected readonly staff = inject(StaffStore);
  protected readonly patients = inject(PatientNamesStore);
  private readonly auth = inject(AuthStore);

  readonly consultations = input.required<Consultation[]>();
  readonly showDoctor = input(true);
  /** Lists mixing patients say who, with the phone number to call about a balance. */
  readonly showPatient = input(false);
  readonly canCollect = input(false);
  readonly loading = input(false);
  readonly collect = output<Consultation>();
  readonly open = output<Consultation>();

  protected readonly canReadClinical = computed(() => this.auth.can('dossier.read'));
  protected readonly hasAmount = hasAmount;
  protected readonly totalOf = totalOf;
  protected readonly balanceOf = balanceOf;
  protected readonly payState = paymentState;
  protected readonly payTone = (c: Consultation) => paymentTone(paymentState(c));
  protected readonly statusTone = consultationTone;
}
