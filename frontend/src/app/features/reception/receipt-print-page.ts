import { Location } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { receiptBalance } from '../../domain/dossiers/consultation-math';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { StaffBackend } from '../../domain/staff/staff-backend';
import type { ClinicSettings } from '../../domain/staff/staff.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { ClinicMark } from '../../shared/ui/clinic-mark';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { PhonePipe } from '../../shared/ui/phone.pipe';

/** Printable receipt of one payment. Amounts only, nothing clinical: the desk hands it over. */
@Component({
  selector: 'app-receipt-print-page',
  imports: [TranslocoModule, Button, AppDatePipe, MoneyPipe, PhonePipe, ClinicMark],
  templateUrl: './receipt-print-page.html',
  host: { class: 'block min-h-full bg-surface-950 print:bg-white' },
})
export class ReceiptPrintPage {
  private readonly dossiers = inject(DossiersBackend);
  private readonly patients = inject(PatientsBackend);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  protected readonly staff = inject(StaffStore);

  readonly id = input.required<string>();
  readonly paymentId = input.required<string>();

  protected readonly consultation = signal<Consultation | null>(null);
  protected readonly patient = signal<Patient | null>(null);
  protected readonly clinic = signal<ClinicSettings | null>(null);
  protected readonly payment = computed(
    () => this.consultation()?.payments.find((p) => p.id === this.paymentId()) ?? null,
  );
  protected readonly balance = receiptBalance;

  constructor() {
    inject(StaffBackend)
      .getSettings()
      .subscribe({ next: (s) => this.clinic.set(s) });
    if (this.staff.doctors().length === 0) this.staff.loadCore();
    effect(() => {
      this.dossiers.getConsultation(this.id()).subscribe({
        next: (c) => {
          this.consultation.set(c);
          this.patients.get(c.patientId).subscribe({ next: (p) => this.patient.set(p) });
        },
      });
    });
  }

  protected print(): void {
    window.print();
  }

  /** Back to the desk or the visit, whichever opened the receipt. */
  protected back(): void {
    if (history.length > 1) this.location.back();
    else void this.router.navigate(['/consultations', this.id()]);
  }
}
