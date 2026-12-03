import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthBackend } from '../../core/auth/auth-backend';
import type { AuthSession } from '../../core/auth/permission.model';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemoteAuthBackend extends AuthBackend {
  private readonly api = inject(Api);

  login(username: string, password: string): Observable<AuthSession> {
    return this.api.post('/session', { username, password });
  }
  restore(): Observable<AuthSession | null> {
    return this.api.get('/session');
  }
  logout(): Observable<void> {
    return this.api.delete('/session');
  }
}
