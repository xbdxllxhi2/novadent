import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BackendError } from '../../core/backend-error';
import {
  AuthSession,
  Permission,
  ROLE_PERMISSIONS,
  Role,
  USER_PERMISSIONS,
  runsConsultations,
  withRequired,
} from '../../core/auth/permission.model';
import { DemoDataInfo, StaffBackend } from '../../domain/staff/staff-backend';
import {
  ClinicSettings,
  Doctor,
  DoctorProfile,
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
import { MockFileStore } from './mock-files';
import { Credential, createCredential } from './passwords';

@Injectable({ providedIn: 'root' })
export class MockStaffBackend extends StaffBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);
  private readonly files = inject(MockFileStore);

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

  listDoctors(): Observable<Doctor[]> {
    return respond(() => this.db.collection<Doctor>('doctors').all());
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
      const saved = roles.upsert({
        ...role,
        id: role.id ?? newId(),
        builtIn: role.id ? role.builtIn : false,
        locked: false,
      });
      for (const u of this.users().where((x) => x.roleId === saved.id))
        this.users().update(u.id, { doctorId: this.syncDoctor(u, saved) });
      return saved;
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

  saveUser(
    user: UserInput,
    password: string | null,
    doctor: DoctorProfile | null,
  ): Observable<StaffUser> {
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
      const saved: StaffUser = { ...user, id, doctorId: existing?.doctorId ?? null };
      return this.users().upsert({ ...saved, doctorId: this.syncDoctor(saved, role, doctor) });
    });
  }

  demoDataInfo(): Observable<DemoDataInfo | null> {
    return respond(() => this.db.meta());
  }

  resetDemoData(): Observable<void> {
    return respondAsync(async () => {
      this.auth.require('settings.demo');
      await this.files.clear();
      this.db.reset();
    });
  }

  private users() {
    return this.db.collection<StaffUser>('staffUsers');
  }

  /**
   * Keeps the doctor record in step with the account and returns its id. Stopping to practise only
   * switches it off: past visits still point to it. `profile` undefined keeps what is recorded.
   */
  private syncDoctor(user: StaffUser, role: Role, profile?: DoctorProfile | null): string | null {
    const doctors = this.db.collection<Doctor>('doctors');
    const current = user.doctorId ? doctors.get(user.doctorId) : undefined;
    const practises = runsConsultations(role) && (!role.locked || !!profile);
    if (!practises) {
      if (current?.active) doctors.update(current.id, { active: false });
      return user.doctorId;
    }
    return doctors.upsert({
      id: current?.id ?? newId(),
      nameLatin: doctorName(user.displayName),
      nameArabic: (profile?.nameArabic ?? current?.nameArabic ?? '').trim(),
      specialty: (profile?.specialty ?? current?.specialty ?? '').trim() || undefined,
      active: user.active,
    }).id;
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
