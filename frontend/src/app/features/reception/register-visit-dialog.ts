import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { AuthStore } from '../../core/auth/auth.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { ClinicSettingsStore } from '../../domain/staff/clinic-settings.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { PatientName } from '../../shared/ui/patient-name';
import { PhonePipe } from '../../shared/ui/phone.pipe';
import { PatientSearch } from '../patients/patient-search';
import { PatientFormDialog } from '../patients/patient-form-dialog';

/**
 * Puts a patient in today's queue: patient (found or created), doctor, reason and the desk's
 * consultation fee. No clinical choice is made here; the doctor attaches the fiche when taking
 * charge. A doctor registering from a fiche passes it through `dossier`.
 */
@Component({
  selector: 'app-register-visit-dialog',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    Button,
    Dialog,
    InputNumber,
    InputText,
    Select,
    PatientName,
    PatientSearch,
    PhonePipe,
    PatientFormDialog,
  ],
  templateUrl: './register-visit-dialog.html',
})
export class RegisterVisitDialog {
  protected readonly consultations = inject(ConsultationsStore);
  protected readonly staff = inject(StaffStore);
  private readonly clinic = inject(ClinicSettingsStore);
  private readonly auth = inject(AuthStore);
  private readonly names = inject(PatientNamesStore);

  readonly visible = model(false);
  /** Presets: from the patient page, an appointment arrival, or a doctor's fiche. */
  readonly patient = input<Patient | null>(null);
  readonly doctorIdPreset = input<string | null>(null);
  readonly reasonPreset = input('');
  readonly dossier = input<Dossier | null>(null);
  readonly registered = output<Consultation>();

  protected readonly selectedPatient = signal<Patient | null>(null);
  protected readonly newPatientOpen = signal(false);
  protected readonly doctorId = signal<string | null>(null);
  protected readonly reason = signal('');
  protected readonly fee = signal<number | null>(null);
  protected readonly submitted = signal(false);

  protected readonly lockedPatient = computed(() => this.patient() !== null);
  protected readonly canCharge = computed(() => this.auth.can('fee.write'));
  protected readonly canCreatePatient = computed(() => this.auth.can('patient.create'));
  protected readonly valid = computed(
    () => this.selectedPatient() !== null && this.doctorId() !== null,
  );

  constructor() {
    effect(() => {
      if (this.visible()) untracked(() => this.reset());
    });
  }

  protected clearPatient(): void {
    this.selectedPatient.set(null);
  }

  protected created(p: Patient): void {
    this.newPatientOpen.set(false);
    this.choosePatient(p);
  }

  protected submit(): void {
    this.submitted.set(true);
    const patient = this.selectedPatient();
    const doctorId = this.doctorId();
    if (!patient || !doctorId) return;
    this.consultations.register(
      {
        patientId: patient.id,
        dossierId: this.dossier()?.id ?? null,
        doctorId,
        reason: this.reason(),
        consultationFee: this.canCharge() ? this.fee() : null,
      },
      (c) => {
        this.visible.set(false);
        this.registered.emit(c);
      },
    );
  }

  private reset(): void {
    this.submitted.set(false);
    this.reason.set(this.reasonPreset());
    this.fee.set(this.clinic.settings()?.consultationFee ?? null);
    this.doctorId.set(
      this.doctorIdPreset() ??
        this.dossier()?.doctorId ??
        this.auth.doctorId() ??
        this.staff.activeDoctors()[0]?.id ??
        null,
    );
    this.selectedPatient.set(this.patient());
  }

  protected choosePatient(p: Patient): void {
    this.selectedPatient.set(p);
    this.names.put(p);
  }
}
