import { Injectable, inject, signal } from '@angular/core';
import { NotifyService } from '../../core/notify/notify.service';
import { InstantRange, isWithin, localDays } from '../../core/i18n/formats';
import type { Appointment, AppointmentInput } from './appointment.model';
import { AppointmentsBackend } from './appointments-backend';

@Injectable({ providedIn: 'root' })
export class AppointmentsStore {
  private readonly backend = inject(AppointmentsBackend);
  private readonly notify = inject(NotifyService);

  /** One day (desk and doctor's day) and one range (agenda views) are tracked side by side. */
  readonly day = signal<InstantRange | null>(null);
  readonly forDay = signal<Appointment[]>([]);
  readonly range = signal<InstantRange | null>(null);
  readonly forRange = signal<Appointment[]>([]);
  readonly forPatient = signal<Appointment[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  private patientId: string | null = null;

  loadToday(): void {
    const day = localDays(new Date());
    this.day.set(day);
    this.backend.list(day).subscribe({
      next: (list) => {
        if (this.day() === day) this.forDay.set(list);
      },
      error: (e) => this.notify.failure(e),
    });
  }

  loadRange(range: InstantRange): void {
    this.range.set(range);
    this.loading.set(true);
    this.backend.list(range).subscribe({
      next: (list) => {
        if (this.range() !== range) return;
        this.forRange.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }

  loadForPatient(patientId: string): void {
    this.patientId = patientId;
    this.backend.list({ patientId }).subscribe({
      next: (list) => this.forPatient.set(list),
      error: (e) => this.notify.failure(e),
    });
  }

  create(input: AppointmentInput, done?: (a: Appointment) => void): void {
    this.mutate(this.backend.create(input), 'notify.appointmentCreated', (a) => {
      if (inside(a, this.day())) this.forDay.update((list) => sorted([...list, a]));
      if (inside(a, this.range())) this.forRange.update((list) => sorted([...list, a]));
      if (a.patientId === this.patientId) this.forPatient.update((list) => sorted([...list, a]));
      done?.(a);
    });
  }

  update(id: string, patch: Partial<AppointmentInput>, done?: () => void): void {
    this.mutate(this.backend.update(id, patch), 'notify.appointmentUpdated', (a) => {
      // Moved out of what is being looked at: drop it from those lists.
      if (!inside(a, this.day())) this.forDay.update((list) => list.filter((x) => x.id !== id));
      if (!inside(a, this.range())) this.forRange.update((list) => list.filter((x) => x.id !== id));
      done?.();
    });
  }

  cancel(id: string): void {
    this.mutate(this.backend.cancel(id), 'notify.appointmentCancelled');
  }

  markHonored(id: string, consultationId: string): void {
    this.mutate(this.backend.markHonored(id, consultationId), null);
  }

  private mutate(
    call: ReturnType<AppointmentsBackend['create']>,
    successKey: string | null,
    done?: (a: Appointment) => void,
  ): void {
    this.saving.set(true);
    call.subscribe({
      next: (a) => {
        this.saving.set(false);
        const swap = (list: Appointment[]) => sorted(list.map((x) => (x.id === a.id ? a : x)));
        this.forDay.update(swap);
        this.forRange.update(swap);
        this.forPatient.update(swap);
        if (successKey) this.notify.success(successKey);
        done?.(a);
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }
}

function inside(a: Appointment, range: InstantRange | null): boolean {
  return range !== null && isWithin(a.startsAt, range);
}

function sorted(list: Appointment[]): Appointment[] {
  return [...list].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
