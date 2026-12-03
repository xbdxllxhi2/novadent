import { Component, computed, inject, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth.store';
import { ageFromBirthDate } from '../../core/i18n/formats';
import type { Patient } from '../../domain/patients/patient.model';
import { Fact } from '../../shared/ui/fact';
import { PhonePipe } from '../../shared/ui/phone.pipe';
import { MedicalAlerts } from './medical-alerts';

/**
 * Who the patient is, as labelled values, for the page headers. Pages project their own facts
 * (doctor, times) after the identity ones. Alerts show to clinicians only.
 */
@Component({
  selector: 'app-patient-facts',
  imports: [TranslocoModule, Fact, PhonePipe, MedicalAlerts],
  templateUrl: './patient-facts.html',
  host: { class: 'mt-2 flex flex-wrap gap-x-6 gap-y-2' },
})
export class PatientFacts {
  private readonly auth = inject(AuthStore);

  readonly patient = input.required<Patient>();

  protected readonly age = computed(() => ageFromBirthDate(this.patient().birthDate));
  protected readonly canReadClinical = computed(() => this.auth.can('dossier.read'));
}
