import { NgTemplateOutlet } from '@angular/common';
import {
  DestroyRef,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Textarea } from 'primeng/textarea';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { UnsavedChanges } from '../../core/confirm/unsaved-changes.service';
import { formatMoney, localDays } from '../../core/i18n/formats';
import { LocaleStore } from '../../core/i18n/locale.store';
import { newId } from '../../backends/mock/ids';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import { balanceOf, paymentState, totalOf } from '../../domain/dossiers/consultation-math';
import type { Consultation, ConsultationAct } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { Fact } from '../../shared/ui/fact';
import { LoadingBlock } from '../../shared/ui/loading-block';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { Crumb, PageHeader } from '../../shared/ui/page-header';
import { PatientName, patientDisplayName } from '../../shared/ui/patient-name';
import { StatusTag } from '../../shared/ui/status-tag';
import { AppointmentDialog } from '../appointments/appointment-dialog';
import { FicheChoiceDialog } from '../doctor/fiche-choice-dialog';
import { SpecialtyTag } from '../dossiers/specialty-tag';
import { ToothChart } from '../odontogram/tooth-chart';
import { PatientFacts } from '../patients/patient-facts';
import { FeeDialog } from '../reception/fee-dialog';
import { PaymentDialog } from '../reception/payment-dialog';
import { consultationTone, paymentTone } from './consultation-tone';

type Step = (next: () => void) => void;

/**
 * The consultation sheet. The doctor in charge edits the clinical part and prices the treatment;
 * the desk adjusts the consultation fee and collects, and sees nothing clinical (the backend
 * blanks those fields for them anyway), so for the desk the payment card is the main content.
 * Both can book the next appointment.
 */
@Component({
  selector: 'app-consultation-page',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    TranslocoModule,
    Button,
    Dialog,
    InputNumber,
    InputText,
    Message,
    Textarea,
    AppDatePipe,
    LoadingBlock,
    MoneyPipe,
    PageHeader,
    PatientName,
    StatusTag,
    AppointmentDialog,
    FicheChoiceDialog,
    SpecialtyTag,
    Fact,
    PatientFacts,
    FeeDialog,
    PaymentDialog,
    ToothChart,
  ],
  templateUrl: './consultation-page.html',
  host: { class: 'block' },
})
export class ConsultationPage {
  protected readonly store = inject(ConsultationsStore);
  protected readonly appointments = inject(AppointmentsStore);
  protected readonly staff = inject(StaffStore);
  protected readonly auth = inject(AuthStore);
  private readonly patientsBackend = inject(PatientsBackend);
  private readonly dossiersBackend = inject(DossiersBackend);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly locale = inject(LocaleStore);
  private loadedId: string | null = null;

  readonly id = input.required<string>();

  protected readonly patient = signal<Patient | null>(null);
  protected readonly dossier = signal<Dossier | null>(null);
  protected readonly acts = signal<ConsultationAct[]>([]);
  protected readonly notes = signal('');
  protected readonly prescription = signal('');
  protected readonly treatment = signal<number | null>(null);
  /** The clinical part reads as text until the doctor asks to change it. */
  protected readonly editing = signal(false);
  protected readonly payOpen = signal(false);
  protected readonly feeOpen = signal(false);
  protected readonly ficheOpen = signal(false);
  protected readonly ficheExisting = signal<Dossier[]>([]);
  protected readonly ficheLoading = signal(false);
  protected readonly apptOpen = signal(false);
  protected readonly chartOpen = signal(false);
  protected readonly statusTone = consultationTone;

  /** Clinical content is for clinicians only. */
  protected readonly canReadClinical = computed(() => this.auth.can('dossier.read'));
  /** The doctor in charge (or an Owner who does not practise) on a live visit. */
  protected readonly canEdit = computed(() => {
    const c = this.store.current();
    if (!c || !this.auth.can('consultation.write') || c.status === 'cancelled') return false;
    return this.auth.actsFor(c.doctorId);
  });
  protected readonly canPrescribe = computed(
    () => this.canEdit() && this.auth.can('prescription.write'),
  );
  protected readonly canPrice = computed(() => this.canEdit() && this.auth.can('treatment.price'));
  /** The desk, through the fee dialog. The doctor's treatment amount is never editable there. */
  protected readonly canSetFee = computed(() => {
    const c = this.store.current();
    return !!c && c.status !== 'cancelled' && this.auth.can('fee.write');
  });
  protected readonly canBook = computed(() => this.auth.can('appointment.create'));
  protected readonly total = computed(() => {
    const c = this.store.current();
    return c ? totalOf(c) : 0;
  });
  protected readonly payState = computed(() => {
    const c = this.store.current();
    return c ? paymentState(c) : 'unset';
  });
  protected readonly payTone = computed(() => paymentTone(this.payState()));
  protected readonly balance = computed(() => {
    const c = this.store.current();
    return c ? balanceOf(c) : 0;
  });
  protected readonly canPrintReceipt = computed(() => this.auth.can('receipt.print'));
  protected readonly canPay = computed(() => this.auth.can('payment.write') && this.balance() > 0);
  protected readonly canSeeAppointments = computed(() => this.auth.can('appointment.read'));
  protected readonly clinicalDirty = computed(() => {
    const c = this.store.current();
    if (!c) return false;
    return (
      JSON.stringify(this.acts()) !== JSON.stringify(c.acts) ||
      this.notes() !== c.notes ||
      this.prescription() !== c.prescription
    );
  });
  protected readonly treatmentDirty = computed(() => {
    const c = this.store.current();
    return !!c && this.treatment() !== null && this.treatment() !== c.treatmentAmount;
  });
  protected readonly dirty = computed(
    () => this.editing() && this.canEdit() && (this.clinicalDirty() || this.treatmentDirty()),
  );
  /** Patients > the patient > the fiche the visit is recorded in (clinicians only). */
  private readonly translation = toSignal(inject(TranslocoService).selectTranslation());
  protected readonly crumbs = computed<Crumb[]>(() => {
    this.translation();
    const lang = this.locale.lang();
    const list: Crumb[] = [
      { label: this.transloco.translate('patients.title'), link: ['/patients'] },
    ];
    const p = this.patient();
    if (p) list.push({ label: patientDisplayName(p, lang), link: ['/patients', p.id] });
    const c = this.store.current();
    if (this.canReadClinical() && c?.dossierId && c.specialty) {
      const specialty = this.transloco.translate('specialty.' + c.specialty);
      list.push({
        label: this.transloco.translate('dossier.titleOf', { specialty }),
        link: ['/dossiers', c.dossierId],
      });
    }
    return list;
  });
  protected readonly previous = computed(() =>
    this.store
      .history()
      .filter((v) => v.id !== this.id() && v.status === 'done')
      .slice(0, 3),
  );
  protected readonly nextAppointment = computed(() => {
    const today = localDays(new Date()).from;
    return (
      this.appointments.forPatient().find((a) => a.status === 'planned' && a.startsAt >= today) ??
      null
    );
  });

  constructor() {
    inject(UnsavedChanges).track(() => this.dirty(), inject(DestroyRef));
    effect(() => this.store.load(this.id()));
    effect(() => {
      const c = this.store.current();
      if (!c) return;
      // Wait for the fresh copy: the cached one may be stale, or blanked for another session.
      if (c.id !== this.loadedId && !this.store.loading()) {
        this.loadedId = c.id;
        this.resetForm(c);
        // Nothing recorded yet, so nothing to protect: go straight to typing.
        this.editing.set(untracked(this.canEdit) && c.status === 'in-progress' && isBlank(c));
        this.patientsBackend.get(c.patientId).subscribe({ next: (p) => this.patient.set(p) });
        if (this.canSeeAppointments()) this.appointments.loadForPatient(c.patientId);
      }
      // The fiche appears once the doctor takes charge, so follow the id rather than the load.
      if (this.canReadClinical() && c.dossierId && this.dossier()?.id !== c.dossierId) {
        this.dossiersBackend
          .getDossier(c.dossierId)
          .subscribe({ next: (d) => this.dossier.set(d) });
        this.store.loadForDossier(c.dossierId);
      }
    });
  }

  protected addAct(): void {
    this.acts.update((list) => [...list, { id: newId(), tooth: null, label: '' }]);
  }

  protected patchAct(index: number, patch: Partial<ConsultationAct>): void {
    this.acts.update((list) => list.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  }

  protected removeAct(index: number): void {
    this.acts.update((list) => list.filter((_, i) => i !== index));
  }

  /**
   * A desk-registered visit has no fiche yet: choose one before starting. The patient's fiches
   * are fetched before the dialog opens so it never resizes once visible.
   */
  protected start(): void {
    const c = this.store.current();
    if (!c) return;
    if (c.dossierId) {
      this.confirmSave.ask(() => this.store.start(c.id, null, () => this.edit()), {
        header: 'consultation.start',
        message: 'confirm.start',
      });
      return;
    }
    this.ficheLoading.set(true);
    this.dossiersBackend.listDossiers(c.patientId).subscribe({
      next: (list) => this.openFicheChoice(list),
      error: () => this.openFicheChoice([]),
    });
  }

  private openFicheChoice(existing: Dossier[]): void {
    this.ficheLoading.set(false);
    this.ficheExisting.set(existing);
    this.ficheOpen.set(true);
  }

  protected ficheChosen(dossierId: string): void {
    const c = this.store.current();
    if (c) this.store.start(c.id, dossierId, () => this.edit());
  }

  protected edit(): void {
    const c = this.store.current();
    if (!c || !this.canEdit()) return;
    this.resetForm(c);
    this.editing.set(true);
  }

  protected cancelEdit(): void {
    if (!this.dirty()) {
      this.editing.set(false);
      return;
    }
    this.confirmSave.discard(() => this.editing.set(false));
  }

  /** Confirms what is about to change, then saves and goes back to reading. */
  protected save(): void {
    this.confirmSave.ask(() => this.commit(() => this.editing.set(false)), {
      message: 'confirm.saveList',
      params: { list: this.changes().join(', ') },
    });
  }

  private changes(): string[] {
    const c = this.store.current();
    if (!c) return [];
    const t = (key: string) => this.transloco.translate(key);
    const list: string[] = [];
    if (JSON.stringify(this.acts()) !== JSON.stringify(c.acts)) list.push(t('consultation.acts'));
    if (this.notes() !== c.notes) list.push(t('consultation.notes'));
    if (this.prescription() !== c.prescription) list.push(t('consultation.prescription'));
    const amount = this.treatment();
    if (this.treatmentDirty() && amount !== null) {
      const money = formatMoney(amount, this.locale.locale(), t('common.currency'));
      list.push(`${t('consultation.treatmentAmount')} (${money})`);
    }
    return list;
  }

  /** Runs the pending saves one after the other: clinical part, then treatment amount. */
  private commit(done: () => void): void {
    const c = this.store.current();
    if (!c || !this.canEdit()) return;
    const steps: Step[] = [];
    if (this.clinicalDirty()) {
      steps.push((next) =>
        this.store.saveClinical(
          c.id,
          { acts: this.acts(), notes: this.notes(), prescription: this.prescription() },
          () => {
            const saved = this.store.current();
            if (saved) this.resetClinical(saved);
            next();
          },
        ),
      );
    }
    const treatment = this.treatment();
    if (this.treatmentDirty() && treatment !== null) {
      steps.push((next) => this.store.setTreatmentAmount(c.id, treatment, next));
    }
    const run = (i: number) => (i < steps.length ? steps[i](() => run(i + 1)) : done());
    run(0);
  }

  protected finish(): void {
    const c = this.store.current();
    if (!c) return;
    this.confirm.confirm({
      header: this.transloco.translate('consultation.finish'),
      message: this.transloco.translate(
        this.dirty() ? 'consultation.finishDirtyConfirm' : 'consultation.finishConfirm',
        { list: this.changes().join(', ') },
      ),
      icon: 'pi pi-check-circle',
      acceptButtonStyleClass: 'p-button-success',
      accept: () =>
        this.commit(() => {
          this.editing.set(false);
          this.store.finish(c.id);
        }),
    });
  }

  protected printPrescription(): void {
    const c = this.store.current();
    if (!c) return;
    void this.router.navigate(['/print/prescription', c.id]);
  }

  private resetForm(c: Consultation): void {
    this.resetClinical(c);
    this.treatment.set(c.treatmentAmount);
  }

  private resetClinical(c: Consultation): void {
    this.acts.set(structuredClone(c.acts));
    this.notes.set(c.notes);
    this.prescription.set(c.prescription);
  }
}

function isBlank(c: Consultation): boolean {
  return !c.acts.length && !c.notes && !c.prescription && c.treatmentAmount === null;
}
