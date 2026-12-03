import { Observable } from 'rxjs';
import type { AuthSession } from './permission.model';

/**
 * Authentication seam. The mock checks a username and password; the remote adapter will
 * complete the Keycloak flow and resolve the session from the token plus the staff directory.
 */
export abstract class AuthBackend {
  abstract login(username: string, password: string): Observable<AuthSession>;
  /** Restores a session persisted across reloads, or null. */
  abstract restore(): Observable<AuthSession | null>;
  abstract logout(): Observable<void>;
}
