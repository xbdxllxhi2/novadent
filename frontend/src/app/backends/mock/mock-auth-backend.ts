import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthBackend } from '../../core/auth/auth-backend';
import { BackendError } from '../../core/backend-error';
import { AuthSession, Permission, Role, isDoctor } from '../../core/auth/permission.model';
import type { StaffUser } from '../../domain/staff/staff.model';
import { MockDb } from './mock-db';
import { respond, respondAsync } from './latency';
import { Credential, matches } from './passwords';

const SESSION_KEY = 'novadent.session';

/**
 * Sign-in by username and password. Also the authority the other
 * mock backends consult (`current()`, `require()`), so permission and ownership rules are enforced
 * on the "server" side of the seam exactly as the real API will.
 */
@Injectable({ providedIn: 'root' })
export class MockAuthBackend extends AuthBackend {
  private readonly db = inject(MockDb);

  login(username: string, password: string): Observable<AuthSession> {
    return respondAsync(async () => {
      const name = username.trim().toLowerCase();
      const user = this.db.collection<StaffUser>('staffUsers').where((u) => u.username === name)[0];
      const credential = user && this.credential(user.id);
      const session = user && this.buildSession(user.id);
      // One answer for every failure, so the form never tells which usernames exist.
      if (!credential || !session || !(await matches(credential, password)))
        throw new BackendError('badCredentials');
      localStorage.setItem(SESSION_KEY, user.id);
      return session;
    });
  }

  restore(): Observable<AuthSession | null> {
    return respond(() => this.current());
  }

  logout(): Observable<void> {
    return respond(() => {
      localStorage.removeItem(SESSION_KEY);
    });
  }

  /** Synchronous session for other mock backends. */
  current(): AuthSession | null {
    const userId = localStorage.getItem(SESSION_KEY);
    return userId ? this.buildSession(userId) : null;
  }

  /** The account `id` when it is a doctor today (see `isDoctor`), else a validation error. */
  requireDoctor(id: string): StaffUser {
    const user = this.db.collection<StaffUser>('staffUsers').get(id);
    const role = user && this.db.collection<Role>('roles').get(user.roleId);
    if (!user || !isDoctor(user, role)) throw new BackendError('validation', { field: 'doctorId' });
    return user;
  }

  /** Throws `unauthenticated` or `forbidden` unless the session holds one of the permissions. */
  require(...anyOf: Permission[]): AuthSession {
    const session = this.current();
    if (!session) throw new BackendError('unauthenticated');
    if (anyOf.length > 0 && !anyOf.some((p) => session.permissions.includes(p))) {
      throw new BackendError('forbidden', { permission: anyOf[0] });
    }
    return session;
  }

  private credential(userId: string): Credential | undefined {
    return this.db.collection<Credential>('credentials').get(userId);
  }

  private buildSession(userId: string): AuthSession | null {
    const user = this.db.collection<StaffUser>('staffUsers').get(userId);
    if (!user || !user.active) return null;
    const role = this.db.collection<Role>('roles').get(user.roleId);
    if (!role) return null;
    return {
      user,
      role,
      permissions: [...role.permissions],
      doctorId: isDoctor(user, role) ? user.id : null,
    };
  }
}
