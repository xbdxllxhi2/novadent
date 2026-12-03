import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BackendError } from '../../core/backend-error';
import {
  AuthSession,
  Permission,
  ROLE_PERMISSIONS,
  Role,
  USER_PERMISSIONS,
  isDoctor,
  withRequired,
} from '../../core/auth/permission.model';
import { SPECIALTIES } from '../../domain/dossiers/dossier.model';
import { StaffBackend } from '../../domain/staff/staff-backend';
import {
  ClinicSettings,
  Doctor,
  MIN_PASSWORD_LENGTH,
  StaffUser,
  USERNAME_PATTERN,
  UserInput,
  doctorName,
} from '../../domain/staff/staff.model';
import { newId } from './ids';
import { respond, respondAsync } from './latency';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';
import { Credential, createCredential } from './passwords';

@Injectable({ providedIn: 'root' })
export class MockStaffBackend extends StaffBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);

  getSettings(): Observable<ClinicSettings> {
    return respond(() => this.settings());
  }

  saveSettings(settings: ClinicSettings): Observable<ClinicSettings> {
    return respond(() => {
      this.auth.require('settings.clinic');
      return this.db
        .collection<ClinicSettings>('clinicSettings')
        .upsert({ ...settings, id: 'clinic' });
    });
  }

  /** Today's doctors, plus anyone still named on a record so old visits keep their name. */
  listDoctors(): Observable<Doctor[]> {
    return respond(() => {
      const named = new Set(
        (['dossiers', 'consultations', 'appointments', 'chartEntries'] as const).flatMap((c) =>
          this.db
            .collection<{ id: string; doctorId: string | null }>(c)
            .all()
            .map((r) => r.doctorId),
        ),
      );
      const roles = this.db.collection<Role>('roles');
      return this.users()
        .all()
        .filter((u) => isDoctor(u, roles.get(u.roleId)) || named.has(u.id))
        .sort((a, b) => a.displayName.localeCompare(b.displayName))
        .map((u) => ({
          id: u.id,
          nameLatin: doctorName(u.displayName),
          nameArabic: u.nameArabic,
          specialties: u.specialties,
          active: isDoctor(u, roles.get(u.roleId)),
        }));
    });
  }

  listRoles(): Observable<Role[]> {
    return respond(() => {
      this.auth.require(...USER_PERMISSIONS, ...ROLE_PERMISSIONS);
      return this.db.collection<Role>('roles').all();
    });
  }

  saveRole(role: Omit<Role, 'id'> & { id?: string }): Observable<Role> {
    return respond(() => {
      const session = this.auth.require(role.id ? 'role.update' : 'role.create');
      if (withRequired(role.permissions).length !== new Set(role.permissions).size)
        throw new BackendError('validation', { field: 'permissions' });
      const roles = this.db.collection<Role>('roles');
      this.requireGrantable(session, role.permissions);
      if (role.id) {
        const existing = roles.require(role.id);
        if (existing.locked) throw new BackendError('forbidden', { permission: 'role.update' });
        this.requireGrantable(session, existing.permissions);
      }
      return roles.upsert({
        ...role,
        id: role.id ?? newId(),
        builtIn: role.id ? role.builtIn : false,
        locked: false,
      });
    });
  }

  deleteRole(id: string): Observable<void> {
    return respond(() => {
      const session = this.auth.require('role.delete');
      const role = this.db.collection<Role>('roles').require(id);
      if (role.builtIn) throw new BackendError('forbidden', { permission: 'role.delete' });
      this.requireGrantable(session, role.permissions);
      if (this.users().where((u) => u.roleId === id).length) throw new BackendError('roleInUse');
      this.db.collection<Role>('roles').remove(id);
    });
  }

  listUsers(): Observable<StaffUser[]> {
    return respond(() => {
      this.auth.require(...USER_PERMISSIONS, ...ROLE_PERMISSIONS);
      return this.db.collection<StaffUser>('staffUsers').all();
    });
  }

  saveUser(user: UserInput, password: string | null): Observable<StaffUser> {
    return respondAsync(async () => {
      const session = this.auth.require(user.id ? 'user.update' : 'user.create');
      if (user.id && password !== null) this.auth.require('user.password');
      const existing = user.id ? this.users().require(user.id) : null;
      const role = this.db.collection<Role>('roles').require(user.roleId);
      this.requireGrantable(session, role.permissions);
      if (existing) {
        // Nor may anyone take over an account that can do more than they can.
        const held = this.db.collection<Role>('roles').require(existing.roleId);
        this.requireGrantable(session, held.permissions);
        if (existing.id === session.user.id && (user.roleId !== existing.roleId || !user.active))
          throw new BackendError('ownAccount');
      }
      const others = this.users().where((u) => u.id !== user.id);
      if (!USERNAME_PATTERN.test(user.username))
        throw new BackendError('validation', { field: 'username' });
      if (others.some((u) => u.username === user.username)) throw new BackendError('usernameTaken');
      if (!existing && password === null) throw new BackendError('weakPassword');
      if (password !== null && password.length < MIN_PASSWORD_LENGTH)
        throw new BackendError('weakPassword');

      const id = user.id ?? newId();
      if (password !== null) {
        const credential = await createCredential(id, password);
        this.db.collection<Credential>('credentials').upsert(credential);
      }
      const specialties = SPECIALTIES.filter((s) => user.specialties.includes(s));
      return this.users().upsert({ ...user, id, nameArabic: user.nameArabic.trim(), specialties });
    });
  }

  private users() {
    return this.db.collection<StaffUser>('staffUsers');
  }

  /** Nobody hands out, or manages, more rights than they hold themselves. */
  private requireGrantable(session: AuthSession, permissions: Permission[]): void {
    const missing = permissions.find((p) => !session.permissions.includes(p));
    if (missing) throw new BackendError('forbidden', { permission: missing });
  }

  private settings(): ClinicSettings {
    const s = this.db.collection<ClinicSettings>('clinicSettings').get('clinic');
    if (!s) throw new BackendError('notFound', { id: 'clinic' });
    return s;
  }
}
