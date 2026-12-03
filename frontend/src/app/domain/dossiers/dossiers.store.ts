import { Injectable, inject, signal, untracked } from '@angular/core';
import { NotifyService } from '../../core/notify/notify.service';
import type { Dossier, DossierInput, Sheet } from './dossier.model';
import { DossiersBackend } from './dossiers-backend';

@Injectable({ providedIn: 'root' })
export class DossiersStore {
  private readonly backend = inject(DossiersBackend);
  private readonly notify = inject(NotifyService);

  /** Files of the patient being looked at. */
  readonly forPatient = signal<Dossier[]>([]);
  readonly current = signal<Dossier | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  private patientId: string | null = null;

  loadForPatient(patientId: string): void {
    this.patientId = patientId;
    this.loading.set(true);
    this.backend.listDossiers(patientId).subscribe({
      next: (list) => {
        this.forPatient.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }

  load(id: string): void {
    // Called from page effects: tracking `current` here would reload the page forever.
    if (untracked(this.current)?.id !== id) this.current.set(null);
    this.loading.set(true);
    this.backend.getDossier(id).subscribe({
      next: (d) => {
        this.current.set(d);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }

  create(input: DossierInput, done?: (dossier: Dossier) => void): void {
    this.saving.set(true);
    this.backend.createDossier(input).subscribe({
      next: (d) => {
        this.saving.set(false);
        if (d.patientId === this.patientId) this.forPatient.update((list) => [d, ...list]);
        this.notify.success('notify.dossierCreated');
        done?.(d);
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }

  saveSheet(id: string, sheet: Sheet, done?: () => void): void {
    this.saving.set(true);
    this.backend.updateSheet(id, sheet).subscribe({
      next: (d) => {
        this.saving.set(false);
        if (this.current()?.id === id) this.current.set(d);
        this.forPatient.update((list) => list.map((x) => (x.id === id ? d : x)));
        this.notify.success('notify.sheetSaved');
        done?.();
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }
}
