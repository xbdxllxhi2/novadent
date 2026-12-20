import { Component, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { ageFromBirthDate } from '../../core/i18n/formats';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { StaffBackend } from '../../domain/staff/staff-backend';
import type { ClinicSettings } from '../../domain/staff/staff.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { ClinicMark } from '../../shared/ui/clinic-mark';
import { PhonePipe } from '../../shared/ui/phone.pipe';

/** Printable prescription, outside the shell. Tauri later prints this route; never window.open. */
@Component({
  selector: 'app-prescription-print-page',
  imports: [TranslocoModule, Button, AppDatePipe, PhonePipe, ClinicMark],
  templateUrl: './prescription-print-page.html',
  host: { class: 'block min-h-full bg-surface-950 print:bg-white' },
})
export class PrescriptionPrintPage {
  private readonly dossiers = inject(DossiersBackend);
  private readonly patients = inject(PatientsBackend);
  private readonly staffBackend = inject(StaffBackend);
  protected readonly staff = inject(StaffStore);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly consultation = signal<Consultation | null>(null);
  protected readonly patient = signal<Patient | null>(null);
  protected readonly clinic = signal<ClinicSettings | null>(null);

  protected readonly age = ageFromBirthDate;

  constructor() {
    this.staffBackend.getSettings().subscribe({ next: (s) => this.clinic.set(s) });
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

  protected back(): void {
    const c = this.consultation();
    void this.router.navigate(c ? ['/consultations', c.id] : ['/']);
  }
}
