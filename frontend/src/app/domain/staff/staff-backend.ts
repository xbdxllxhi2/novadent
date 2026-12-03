import { Observable } from 'rxjs';
import type { Role } from '../../core/auth/permission.model';
import type { ClinicSettings, Doctor, StaffUser, UserInput } from './staff.model';

export abstract class StaffBackend {
  abstract getSettings(): Observable<ClinicSettings>;
  abstract saveSettings(settings: ClinicSettings): Observable<ClinicSettings>;

  /** Today's doctors and anyone still named on a record: names only, for every signed-in user. */
  abstract listDoctors(): Observable<Doctor[]>;

  abstract listRoles(): Observable<Role[]>;
  abstract saveRole(role: Omit<Role, 'id'> & { id?: string }): Observable<Role>;
  /** Custom roles nobody holds. */
  abstract deleteRole(id: string): Observable<void>;

  abstract listUsers(): Observable<StaffUser[]>;
  /**
   * `password` sets or replaces the sign-in password (required for a new user). It is
   * stored hashed and never returned.
   */
  abstract saveUser(user: UserInput, password: string | null): Observable<StaffUser>;
}
