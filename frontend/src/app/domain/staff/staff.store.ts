import { Injectable, computed, inject, signal } from '@angular/core';
import { NotifyService } from '../../core/notify/notify.service';
import type { Role } from '../../core/auth/permission.model';
import { StaffBackend } from './staff-backend';
import type { Doctor, DoctorProfile, StaffUser, UserInput } from './staff.model';

/** Doctors, roles and users. Doctors are needed on almost every screen. */
@Injectable({ providedIn: 'root' })
export class StaffStore {
  private readonly backend = inject(StaffBackend);
  private readonly notify = inject(NotifyService);

  readonly doctors = signal<Doctor[]>([]);
  readonly roles = signal<Role[]>([]);
  readonly users = signal<StaffUser[]>([]);
  readonly loaded = signal(false);
  readonly saving = signal(false);

  readonly activeDoctors = computed(() => this.doctors().filter((d) => d.active));
  readonly doctorById = computed(() => new Map(this.doctors().map((d) => [d.id, d])));
  readonly roleById = computed(() => new Map(this.roles().map((r) => [r.id, r])));

  doctor(id: string | null | undefined): Doctor | undefined {
    return id ? this.doctorById().get(id) : undefined;
  }

  loadCore(): void {
    this.backend.listDoctors().subscribe({
      next: (d) => {
        this.doctors.set(d);
        this.loaded.set(true);
      },
      error: (e) => this.notify.failure(e),
    });
  }

  loadRolesAndUsers(): void {
    this.backend
      .listRoles()
      .subscribe({ next: (r) => this.roles.set(r), error: (e) => this.notify.failure(e) });
    this.backend
      .listUsers()
      .subscribe({ next: (u) => this.users.set(u), error: (e) => this.notify.failure(e) });
  }

  saveRole(role: Omit<Role, 'id'> & { id?: string }, done?: () => void): void {
    this.saving.set(true);
    this.backend.saveRole(role).subscribe({
      next: (saved) => {
        this.roles.update((list) => upsert(list, saved));
        // Its users may have become doctors, or stopped being.
        this.loadCore();
        this.saving.set(false);
        this.notify.success('notify.saved');
        done?.();
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }

  deleteRole(id: string): void {
    this.backend.deleteRole(id).subscribe({
      next: () => {
        this.roles.update((list) => list.filter((r) => r.id !== id));
        this.notify.success('notify.roleDeleted');
      },
      error: (e) => this.notify.failure(e),
    });
  }

  saveUser(
    user: UserInput,
    password: string | null,
    doctor: DoctorProfile | null,
    done?: () => void,
  ): void {
    this.saving.set(true);
    this.backend.saveUser(user, password, doctor).subscribe({
      next: (saved) => {
        this.users.update((list) => upsert(list, saved));
        this.loadCore();
        this.saving.set(false);
        this.notify.success('notify.saved');
        done?.();
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.failure(e);
      },
    });
  }
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];
}
