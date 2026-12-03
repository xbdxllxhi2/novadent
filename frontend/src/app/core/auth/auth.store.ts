import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { UnsavedChanges } from '../confirm/unsaved-changes.service';
import { NotifyService } from '../notify/notify.service';
import { AuthBackend } from './auth-backend';
import { AuthSession, DemoUser, Permission, actsFor } from './permission.model';

/**
 * The signed-in session and its resolved permission set. `restore()` runs from
 * `provideAppInitializer` so guards never see an undetermined state.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly backend = inject(AuthBackend);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly unsaved = inject(UnsavedChanges);

  readonly session = signal<AuthSession | null>(null);
  readonly loading = signal(false);
  readonly demoUsers = signal<DemoUser[]>([]);

  readonly loggedIn = computed(() => this.session() !== null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly role = computed(() => this.session()?.role ?? null);
  readonly permissions = computed<ReadonlySet<Permission>>(
    () => new Set(this.session()?.permissions ?? []),
  );
  readonly doctorId = computed(() => this.session()?.doctorId ?? null);
  readonly initials = computed(() => {
    const name = this.user()?.displayName ?? '';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  });

  can(permission: Permission): boolean {
    return this.permissions().has(permission);
  }

  canAny(...permissions: Permission[]): boolean {
    return permissions.some((p) => this.permissions().has(p));
  }

  canAll(...permissions: Permission[]): boolean {
    return permissions.every((p) => this.permissions().has(p));
  }

  /** Whether work recorded under this doctor is the reader's to change. */
  actsFor(doctorId: string | null): boolean {
    const session = this.session();
    return !!session && actsFor(session, doctorId);
  }

  async restore(): Promise<void> {
    try {
      this.session.set(await firstValueFrom(this.backend.restore()));
    } catch {
      this.session.set(null);
    }
  }

  loadDemoUsers(): void {
    this.backend.listDemoUsers().subscribe({
      next: (users) => this.demoUsers.set(users),
      error: (err) => this.notify.failure(err),
    });
  }

  login(userId: string, returnUrl = '/'): void {
    this.enter(this.backend.login(userId), returnUrl);
  }

  loginWithPassword(username: string, password: string, returnUrl = '/'): void {
    this.enter(this.backend.loginWithPassword(username, password), returnUrl);
  }

  private enter(attempt: Observable<AuthSession>, returnUrl: string): void {
    this.loading.set(true);
    attempt.subscribe({
      next: (session) => {
        this.session.set(session);
        this.loading.set(false);
        void this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.loading.set(false);
        this.notify.failure(err);
      },
    });
  }

  async logout(): Promise<void> {
    if (!(await this.unsaved.confirmBeforeNavigating())) return;
    this.backend.logout().subscribe({
      next: () => {
        this.session.set(null);
        void this.router.navigateByUrl('/sign-in');
      },
      error: (err) => this.notify.failure(err),
    });
  }
}
