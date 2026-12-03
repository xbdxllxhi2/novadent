import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { formatSurfaces } from '../../domain/clinical/fdi';
import { OdontogramStore } from '../../domain/clinical/odontogram.store';
import {
  CLINICAL_STATUSES,
  ChartEntry,
  ClinicalStatus,
  Dentition,
  TOOTH_CONDITIONS,
  ToothCondition,
  WHOLE_TOOTH_CONDITIONS,
} from '../../domain/clinical/tooth.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { StatusTag, StatusTone } from '../../shared/ui/status-tag';
import { Odontogram, ToothSelection } from './odontogram';
import { OdontogramLegend } from './odontogram-legend';

const TONES: Record<ClinicalStatus, StatusTone> = {
  existing: 'info',
  planned: 'danger',
  completed: 'primary',
};

/**
 * A patient's dental chart: pick a tooth or some of its surfaces, then one click on an observation
 * records it. Used as a patient tab and, in a dialog, during a consultation.
 */
@Component({
  selector: 'app-tooth-chart',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    InputText,
    SelectButton,
    AppDatePipe,
    StatusTag,
    Odontogram,
    OdontogramLegend,
  ],
  templateUrl: './tooth-chart.html',
  host: { class: 'flex flex-col gap-4' },
})
export class ToothChart {
  protected readonly store = inject(OdontogramStore);
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);

  readonly patientId = input.required<string>();

  protected readonly dentition = signal<Dentition>('permanent');
  protected readonly status = signal<ClinicalStatus>('existing');
  protected readonly note = signal('');
  protected readonly selection = signal<ToothSelection | null>(null);

  protected readonly dentitions: Dentition[] = ['permanent', 'primary'];
  protected readonly statuses = CLINICAL_STATUSES;
  protected readonly conditions = TOOTH_CONDITIONS;
  protected readonly tones = TONES;
  protected readonly surfaces = formatSurfaces;
  protected readonly canWrite = computed(() => this.auth.can('chart.write'));
  protected readonly selectionLabel = computed(() => {
    const s = this.selection();
    return s ? `${s.fdi} ${formatSurfaces(s.fdi, s.surfaces)}`.trim() : null;
  });

  constructor() {
    effect(() => {
      const id = this.patientId();
      untracked(() => {
        this.selection.set(null);
        this.store.load(id);
      });
    });
  }

  protected setDentition(d: Dentition): void {
    this.dentition.set(d);
    this.selection.set(null);
  }

  protected record(condition: ToothCondition): void {
    const s = this.selection();
    if (!s) return;
    const entry = {
      patientId: this.patientId(),
      toothFdi: s.fdi,
      surfaces: WHOLE_TOOTH_CONDITIONS.has(condition) ? [] : s.surfaces,
      condition,
      status: impliedStatus(condition) ?? this.status(),
      note: this.note(),
    };
    const done = () => {
      this.selection.set(null);
      this.note.set('');
    };
    this.confirmSave.ask(() => this.store.add(entry, done), {
      header: 'odontogram.title',
      message: 'confirm.chartEntry',
      params: {
        tooth: `${s.fdi} ${formatSurfaces(s.fdi, entry.surfaces)}`.trim(),
        condition: this.transloco.translate('conditions.' + condition),
        status: this.transloco.translate('clinicalStatus.' + entry.status),
      },
    });
  }

  protected canVoid(entry: ChartEntry): boolean {
    return this.canWrite() && this.auth.actsFor(entry.doctorId);
  }

  protected askVoid(entry: ChartEntry): void {
    this.confirm.confirm({
      header: this.transloco.translate('odontogram.void'),
      message: this.transloco.translate('odontogram.voidConfirm'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.store.void(entry.id),
    });
  }
}

/** These two say their own status: an absent tooth is a fact, an indicated extraction a plan. */
function impliedStatus(condition: ToothCondition): ClinicalStatus | null {
  if (condition === 'missing') return 'existing';
  if (condition === 'extraction-planned') return 'planned';
  return null;
}
