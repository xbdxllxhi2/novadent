import { Injectable, inject, signal, untracked } from '@angular/core';
import { NotifyService } from '../../core/notify/notify.service';
import { localDays } from '../../core/i18n/formats';
import type {
  Consultation,
  ConsultationClinicalPatch,
  ConsultationInput,
  PaymentInput,
} from './consultation.model';
import { DossiersBackend } from './dossiers-backend';

/**
 * Today's queue plus the visit being worked on. Every mutation returns the full consultation,
 * which is pushed into every list that holds it so the desk and the doctor stay in step.
 */
@Injectable({ providedIn: 'root' })
export class ConsultationsStore {
  private readonly backend = inject(DossiersBackend);
  private readonly notify = inject(NotifyService);

  readonly today = signal<Consultation[]>([]);
  readonly history = signal<Consultation[]>([]);
  readonly current = signal<Consultation | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);

  loadToday(): void {
    this.loading.set(true);
    this.backend.listConsultations(localDays(new Date())).subscribe({
      next: (list) => {
        // The queue reads in arrival order; the backend answers newest first.
        this.today.set(list.reverse());
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }

  loadForPatient(patientId: string): void {
    this.backend.listConsultations({ patientId }).subscribe({
      next: (list) => this.history.set(list),
      error: (e) => this.notify.failure(e),
    });
  }

  loadForDossier(dossierId: string): void {
    this.backend.listConsultations({ dossierId }).subscribe({
      next: (list) => this.history.set(list),
      error: (e) => this.notify.failure(e),
    });
  }

  load(id: string): void {
    // Called from page effects: tracking `current` here would reload the page forever.
    if (untracked(this.current)?.id !== id) this.current.set(null);
    this.loading.set(true);
    this.backend.getConsultation(id).subscribe({
      next: (c) => {
        this.current.set(c);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }

  register(input: ConsultationInput, done?: (c: Consultation) => void): void {
    this.mutate(this.backend.register(input), 'notify.visitRegistered', (c) => {
      this.today.update((list) => [...list, c]);
      done?.(c);
    });
  }

  start(id: string, dossierId: string | null, done?: (c: Consultation) => void): void {
    this.mutate(this.backend.start(id, dossierId), null, done);
  }

  finish(id: string, done?: (c: Consultation) => void): void {
    this.mutate(this.backend.finish(id), 'notify.visitFinished', done);
  }

  cancel(id: string): void {
    this.mutate(this.backend.cancel(id), 'notify.visitCancelled');
  }

  saveClinical(id: string, patch: ConsultationClinicalPatch, done?: () => void): void {
    this.mutate(this.backend.updateClinical(id, patch), 'notify.saved', () => done?.());
  }

  setFee(id: string, fee: number, done?: () => void): void {
    this.mutate(this.backend.setConsultationFee(id, fee), 'notify.amountSet', () => done?.());
  }

  setTreatmentAmount(id: string, amount: number, done?: () => void): void {
    this.mutate(this.backend.setTreatmentAmount(id, amount), 'notify.amountSet', () => done?.());
  }

  pay(id: string, input: PaymentInput, done?: (c: Consultation) => void): void {
    // No toast: the payment dialog turns into its own confirmation, with the receipt.
    this.mutate(this.backend.recordPayment(id, input), null, done);
  }

  private mutate(
    call: ReturnType<DossiersBackend['start']>,
    successKey: string | null,
    done?: (c: Consultation) => void,
  ): void {
    this.saving.set(true);
    call.subscribe({
      next: (c) => {
        this.saving.set(false);
        this.replace(c);
        if (successKey) this.notify.success(successKey);
        done?.(c);
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }

  private replace(c: Consultation): void {
    const swap = (list: Consultation[]) => list.map((x) => (x.id === c.id ? c : x));
    this.today.update(swap);
    this.history.update(swap);
    if (this.current()?.id === c.id) this.current.set(c);
  }
}
