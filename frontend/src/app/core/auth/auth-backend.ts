import { Observable } from 'rxjs';
import type { AuthSession } from './permission.model';

/**
 * Authentication seam. The API checks the password and keeps the session in a signed cookie; the mock
 * keeps it in this browser.
 */
export abstract class AuthBackend {
  abstract login(username: string, password: string): Observable<AuthSession>;
  /** Restores a session persisted across reloads, or null. */
  abstract restore(): Observable<AuthSession | null>;
  abstract logout(): Observable<void>;
}
