import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { NotifyService } from '../../core/notify/notify.service';
import { deriveChart } from './chart-derivation';
import { ClinicalBackend } from './clinical-backend';
import type { ChartEntry, ChartEntryInput } from './tooth.model';

/** Chart entries of the patient currently open, and the derived tooth states. */
@Injectable({ providedIn: 'root' })
export class OdontogramStore {
  private readonly backend = inject(ClinicalBackend);
  private readonly notify = inject(NotifyService);
  private readonly patientId = signal<string | null>(null);
  private readonly entries = signal<ChartEntry[]>([]);

  readonly saving = signal(false);
  readonly chart = computed(() => deriveChart(this.entries()));
  readonly history = computed(() => this.entries().filter((e) => !e.voided));

  load(patientId: string): void {
    if (untracked(this.patientId) !== patientId) this.entries.set([]);
    this.patientId.set(patientId);
    this.backend.listChartEntries(patientId).subscribe({
      next: (list) => {
        if (this.patientId() === patientId) this.entries.set(list);
      },
      error: (e) => this.notify.failure(e),
    });
  }

  add(input: ChartEntryInput, done?: () => void): void {
    this.saving.set(true);
    this.backend.addChartEntry(input).subscribe({
      next: (entry) => {
        this.saving.set(false);
        if (this.patientId() === entry.patientId) this.entries.update((list) => [entry, ...list]);
        this.notify.success('notify.chartEntrySaved');
        done?.();
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }

  void(id: string): void {
    this.backend.voidChartEntry(id).subscribe({
      next: (entry) => {
        this.entries.update((list) => list.map((e) => (e.id === id ? entry : e)));
        this.notify.success('notify.chartEntryVoided');
      },
      error: (e) => this.notify.failure(e),
    });
  }
}
