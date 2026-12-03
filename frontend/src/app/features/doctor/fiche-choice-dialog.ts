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
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { Dossier, SPECIALTIES, Specialty } from '../../domain/dossiers/dossier.model';
import { DossiersStore } from '../../domain/dossiers/dossiers.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { SpecialtyTag } from '../dossiers/specialty-tag';

const NEW = 'new';

/**
 * Asked once, when the doctor takes a desk-registered patient: which fiche does this visit go
 * in? An existing one of the patient, or a new one for a specialty. Emits the dossier id.
 *
 * The caller fetches the patient's fiches before opening this dialog (see my-day-page and
 * consultation-page), so the dialog always renders in its final shape on first paint: no
 * loading state inside, so nothing resizes once it is visible.
 */
@Component({
  selector: 'app-fiche-choice-dialog',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    Dialog,
    InputText,
    SelectButton,
    AppDatePipe,
    SpecialtyTag,
  ],
  templateUrl: './fiche-choice-dialog.html',
})
export class FicheChoiceDialog {
  protected readonly dossiers = inject(DossiersStore);
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);

  readonly visible = model(false);
  readonly consultation = input.required<Consultation>();
  readonly existing = input<Dossier[]>([]);
  readonly chosen = output<string>();

  protected readonly choice = signal<string>(NEW);
  protected readonly specialty = signal<Specialty>('general');
  protected readonly reason = signal('');
  protected readonly specialties = SPECIALTIES;
  protected readonly isNew = computed(() => this.choice() === NEW);
  protected readonly newChoice = NEW;
  protected readonly canCreate = computed(() => this.auth.can('dossier.create'));

  constructor() {
    effect(() => {
      if (this.visible()) untracked(() => this.reset());
    });
  }

  protected submit(): void {
    const c = this.consultation();
    if (this.isNew()) {
      this.dossiers.create(
        {
          patientId: c.patientId,
          specialty: this.specialty(),
          doctorId: c.doctorId,
          reason: this.reason(),
        },
        (d) => this.done(d.id),
      );
    } else {
      this.done(this.choice());
    }
  }

  private reset(): void {
    const c = this.consultation();
    const list = this.existing();
    this.reason.set(c.reason);
    this.specialty.set('general');
    const mine = list.find((d) => d.doctorId === c.doctorId) ?? list[0];
    this.choice.set(mine ? mine.id : NEW);
  }

  private done(dossierId: string): void {
    this.visible.set(false);
    this.chosen.emit(dossierId);
  }
}
