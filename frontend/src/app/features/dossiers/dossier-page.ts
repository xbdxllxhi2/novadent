import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { AuthStore } from '../../core/auth/auth.store';
import { LocaleStore } from '../../core/i18n/locale.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import type { Sheet } from '../../domain/dossiers/dossier.model';
import { DossiersStore } from '../../domain/dossiers/dossiers.store';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { Fact } from '../../shared/ui/fact';
import { LoadingBlock } from '../../shared/ui/loading-block';
import { Crumb, PageHeader } from '../../shared/ui/page-header';
import { PatientName, patientDisplayName } from '../../shared/ui/patient-name';
import { VisitTable } from '../consultations/visit-table';
import { PatientFacts } from '../patients/patient-facts';
import { RegisterVisitDialog } from '../reception/register-visit-dialog';
import { SheetForm } from './sheet-form';

/** One clinical file: its specialty sheet and the visits recorded in it. */
@Component({
  selector: 'app-dossier-page',
  imports: [
    RouterLink,
    TranslocoModule,
    Button,
    AppDatePipe,
    LoadingBlock,
    PageHeader,
    PatientName,
    VisitTable,
    Fact,
    PatientFacts,
    RegisterVisitDialog,
    SheetForm,
  ],
  templateUrl: './dossier-page.html',
  host: { class: 'block' },
})
export class DossierPage {
  protected readonly dossiers = inject(DossiersStore);
  protected readonly consultations = inject(ConsultationsStore);
  protected readonly staff = inject(StaffStore);
  protected readonly auth = inject(AuthStore);
  private readonly patientsBackend = inject(PatientsBackend);
  private readonly names = inject(PatientNamesStore);
  private readonly router = inject(Router);
  private readonly locale = inject(LocaleStore);
  private readonly transloco = inject(TranslocoService);

  readonly id = input.required<string>();

  protected readonly patient = signal<Patient | null>(null);
  protected readonly registerOpen = signal(false);

  protected readonly canEdit = computed(() => this.auth.can('dossier.update'));
  protected readonly canRegister = computed(() => this.auth.can('consultation.register'));
  private readonly translation = toSignal(inject(TranslocoService).selectTranslation());
  protected readonly crumbs = computed<Crumb[]>(() => {
    this.translation();
    const lang = this.locale.lang();
    const p = this.patient();
    return [
      { label: this.transloco.translate('patients.title'), link: ['/patients'] },
      ...(p ? [{ label: patientDisplayName(p, lang), link: ['/patients', p.id] }] : []),
    ];
  });
  protected readonly visits = computed(() =>
    this.consultations.history().filter((c) => c.dossierId === this.id()),
  );

  constructor() {
    effect(() => {
      const id = this.id();
      this.dossiers.load(id);
      if (this.auth.can('consultation.read')) this.consultations.loadForDossier(id);
    });
    effect(() => {
      const d = this.dossiers.current();
      if (!d || this.patient()?.id === d.patientId) return;
      this.patientsBackend.get(d.patientId).subscribe({
        next: (p) => {
          this.patient.set(p);
          this.names.put(p);
        },
      });
    });
  }

  protected saveSheet(sheet: Sheet): void {
    this.dossiers.saveSheet(this.id(), sheet);
  }

  protected open(c: Consultation): void {
    void this.router.navigate(['/consultations', c.id]);
  }

  protected registered(): void {
    this.consultations.loadForDossier(this.id());
  }
}
