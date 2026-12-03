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
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import { Dossier, SPECIALTIES, Specialty } from '../../domain/dossiers/dossier.model';
import { DossiersStore } from '../../domain/dossiers/dossiers.store';
import type { Patient } from '../../domain/patients/patient.model';
import { StaffStore } from '../../domain/staff/staff.store';

/** Opens a new specialty file for a patient without registering a visit. */
@Component({
  selector: 'app-new-dossier-dialog',
  imports: [FormsModule, TranslocoModule, Button, Dialog, InputText, Select, SelectButton],
  templateUrl: './new-dossier-dialog.html',
})
export class NewDossierDialog {
  protected readonly store = inject(DossiersStore);
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);

  readonly visible = model(false);
  readonly patient = input.required<Patient>();
  readonly created = output<Dossier>();

  protected readonly specialty = signal<Specialty>('general');
  protected readonly doctorId = signal<string | null>(null);
  protected readonly reason = signal('');
  protected readonly specialties = SPECIALTIES;
  protected readonly valid = computed(() => this.doctorId() !== null);

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      this.specialty.set('general');
      this.reason.set('');
      this.doctorId.set(
        untracked(() => this.auth.doctorId() ?? this.staff.activeDoctors()[0]?.id ?? null),
      );
    });
  }

  protected submit(): void {
    const doctorId = this.doctorId();
    if (!doctorId) return;
    this.store.create(
      {
        patientId: this.patient().id,
        specialty: this.specialty(),
        doctorId,
        reason: this.reason(),
      },
      (d) => {
        this.visible.set(false);
        this.created.emit(d);
      },
    );
  }
}
