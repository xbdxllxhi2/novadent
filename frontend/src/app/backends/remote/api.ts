import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../../core/auth/auth.store';
import { BackendError } from '../../core/backend-error';

type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * Calls the Novadent API and turns its `{ code, params }` answers into `BackendError`. The session
 * is a cookie this code never sees, so the API is served from the same origin as the page.
 */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);

  get<T>(path: string, query: Query = {}): Observable<T> {
    const params = Object.fromEntries(
      Object.entries(query).filter(([, value]) => value !== undefined && value !== null),
    ) as Record<string, string | number | boolean>;
    return this.handle(this.http.get<T>(this.url(path), { params }));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.handle(this.http.post<T>(this.url(path), body));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.handle(this.http.put<T>(this.url(path), body));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.handle(this.http.patch<T>(this.url(path), body));
  }

  delete(path: string): Observable<void> {
    return this.handle(this.http.delete<void>(this.url(path)));
  }

  blob(path: string): Observable<Blob> {
    return this.handle(this.http.get(this.url(path), { responseType: 'blob' }));
  }

  private url(path: string): string {
    return environment.apiBaseUrl + path;
  }

  private handle<T>(call: Observable<T>): Observable<T> {
    return call.pipe(
      catchError((e: unknown) => {
        const error = toBackendError(e);
        if (error.code === 'unauthenticated') this.sessionLost();
        return throwError(() => error);
      }),
    );
  }

  /** Expired, or signed out by an admin: back to the sign-in page, then to where they were. */
  private sessionLost(): void {
    const auth = this.injector.get(AuthStore);
    if (!auth.loggedIn()) return;
    const router = this.injector.get(Router);
    const returnUrl = router.url;
    auth.session.set(null);
    void router.navigate(['/sign-in'], { queryParams: { returnUrl } });
  }
}

function toBackendError(e: unknown): BackendError {
  if (!(e instanceof HttpErrorResponse)) return new BackendError('unknown');
  // Nothing answered, or only the proxy in front of the API did.
  if (e.status === 0 || e.status >= 502) return new BackendError('unavailable');
  if (e.status === 413) return new BackendError('validation', { field: 'file' });
  const body = e.error as Partial<BackendError> | null;
  return body?.code ? new BackendError(body.code, body.params) : new BackendError('unknown');
}
