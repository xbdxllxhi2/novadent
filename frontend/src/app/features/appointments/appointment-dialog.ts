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
import { DatePicker } from 'primeng/datepicker';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { parseDateLike, toHm, timeZoneLabel } from '../../core/i18n/formats';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { PatientName } from '../../shared/ui/patient-name';
import { PhonePipe } from '../../shared/ui/phone.pipe';
import { PatientFormDialog } from '../patients/patient-form-dialog';
import { PatientSearch } from '../patients/patient-search';

/** Book or move an appointment: patient, doctor, day, time, reason. */
@Component({
  selector: 'app-appointment-dialog',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    Button,
    DatePicker,
    Dialog,
    InputText,
    Select,
    PatientName,
    PatientFormDialog,
    PatientSearch,
    PhonePipe,
  ],
  templateUrl: './appointment-dialog.html',
})
export class AppointmentDialog {
  protected readonly store = inject(AppointmentsStore);
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly names = inject(PatientNamesStore);

  readonly visible = model(false);
  /** Presets for a new booking; `appointment` switches the dialog to editing. */
  readonly patient = input<Patient | null>(null);
  readonly doctorIdPreset = input<string | null>(null);
  readonly datePreset = input<string | null>(null);
  readonly appointment = input<Appointment | null>(null);
  readonly saved = output<Appointment>();

  protected readonly canCreatePatient = computed(() => this.auth.can('patient.create'));
  protected readonly newPatientOpen = signal(false);
  protected readonly selectedPatient = signal<Patient | null>(null);
  protected readonly doctorId = signal<string | null>(null);
  protected readonly date = signal<Date | null>(null);
  protected readonly time = signal('');
  protected readonly reason = signal('');
  protected readonly submitted = signal(false);
  protected readonly today = startOfDay(new Date());
  /** The picker blanks any date before its minimum, so an older appointment lowers it. */
  protected readonly minDate = computed(() => {
    const existing = this.appointment();
    const date = existing ? new Date(existing.startsAt) : null;
    return date && date < this.today ? startOfDay(date) : this.today;
  });
  protected readonly zone = computed(() => timeZoneLabel(this.date() ?? this.today));
  /** What was picked, in the user's own timezone, as an instant. */
  private readonly startsAt = computed(() => {
    const date = this.date();
    const [hours, minutes] = this.time().split(':').map(Number);
    if (!date || !/^\d{2}:\d{2}$/.test(this.time())) return null;
    const at = new Date(date);
    at.setHours(hours, minutes, 0, 0);
    return at.toISOString();
  });

  protected readonly isEdit = computed(() => this.appointment() !== null);
  protected readonly lockedPatient = computed(() => this.patient() !== null || this.isEdit());
  protected readonly valid = computed(
    () => this.selectedPatient() !== null && this.doctorId() !== null && this.startsAt() !== null,
  );

  constructor() {
    effect(() => {
      if (this.visible()) untracked(() => this.reset());
    });
  }

  protected choosePatient(p: Patient): void {
    this.selectedPatient.set(p);
    this.names.put(p);
  }

  protected clearPatient(): void {
    this.selectedPatient.set(null);
  }

  protected submit(): void {
    this.submitted.set(true);
    const patient = this.selectedPatient();
    const doctorId = this.doctorId();
    const startsAt = this.startsAt();
    if (!patient || !doctorId || !startsAt) return;
    const input = {
      patientId: patient.id,
      doctorId,
      startsAt,
      reason: this.reason(),
    };
    const existing = this.appointment();
    if (existing) {
      this.confirmSave.ask(() =>
        this.store.update(existing.id, input, () => this.close({ ...existing, ...input })),
      );
    } else {
      this.store.create(input, (a) => this.close(a));
    }
  }

  private close(a: Appointment): void {
    this.visible.set(false);
    this.saved.emit(a);
  }

  private reset(): void {
    this.submitted.set(false);
    const existing = this.appointment();
    if (existing) {
      this.selectedPatient.set(this.names.get(existing.patientId) ?? null);
      this.doctorId.set(existing.doctorId);
      const at = new Date(existing.startsAt);
      this.date.set(startOfDay(at));
      this.time.set(toHm(at));
      this.reason.set(existing.reason);
      return;
    }
    this.selectedPatient.set(this.patient());
    this.doctorId.set(
      this.doctorIdPreset() ?? this.auth.doctorId() ?? this.staff.activeDoctors()[0]?.id ?? null,
    );
    const preset = this.datePreset();
    this.date.set(preset ? parseDateLike(preset) : nextWorkingMorning());
    this.time.set(preset ? '09:00' : toHm(this.date() ?? new Date()));
    this.reason.set('');
  }
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Default booking: tomorrow at 09:00. */
function nextWorkingMorning(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}
