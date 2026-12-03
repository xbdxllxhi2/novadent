import { Observable } from 'rxjs';
import type { AuthSession, DemoUser } from './permission.model';

/**
 * Authentication seam. The mock signs in with a username and password, or by id for
 * the demo users who have no password; the remote adapter will
 * complete the Keycloak flow and resolve the session from the token plus the staff directory.
 */
export abstract class AuthBackend {
  /** Only meaningful under the mock backend; remote returns []. */
  abstract listDemoUsers(): Observable<DemoUser[]>;
  /** Demo shortcut: refused for an account that has a password. */
  abstract login(userId: string): Observable<AuthSession>;
  abstract loginWithPassword(username: string, password: string): Observable<AuthSession>;
  /** Restores a session persisted across reloads, or null. */
  abstract restore(): Observable<AuthSession | null>;
  abstract logout(): Observable<void>;
}
