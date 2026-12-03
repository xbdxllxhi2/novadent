import { Observable } from 'rxjs';
import type { Role } from '../../core/auth/permission.model';
import type { ClinicSettings, Doctor, DoctorProfile, StaffUser, UserInput } from './staff.model';

export abstract class StaffBackend {
  abstract getSettings(): Observable<ClinicSettings>;
  abstract saveSettings(settings: ClinicSettings): Observable<ClinicSettings>;

  abstract listDoctors(): Observable<Doctor[]>;

  abstract listRoles(): Observable<Role[]>;
  abstract saveRole(role: Omit<Role, 'id'> & { id?: string }): Observable<Role>;
  /** Custom roles nobody holds. */
  abstract deleteRole(id: string): Observable<void>;

  abstract listUsers(): Observable<StaffUser[]>;
  /**
   * `password` sets or replaces the sign-in password (required for a new user). The real API hands
   * it to Keycloak as a temporary password; it is never returned.
   * A role that runs consultations makes the user a doctor, described by `doctor`. For the Owner,
   * null means they do not practise.
   */
  abstract saveUser(
    user: UserInput,
    password: string | null,
    doctor: DoctorProfile | null,
  ): Observable<StaffUser>;
}
