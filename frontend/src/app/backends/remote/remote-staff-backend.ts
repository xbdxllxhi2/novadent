import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { Role } from '../../core/auth/permission.model';
import { StaffBackend } from '../../domain/staff/staff-backend';
import type { ClinicSettings, Doctor, StaffUser, UserInput } from '../../domain/staff/staff.model';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemoteStaffBackend extends StaffBackend {
  private readonly api = inject(Api);

  getSettings(): Observable<ClinicSettings> {
    return this.api.get('/settings');
  }
  saveSettings(settings: ClinicSettings): Observable<ClinicSettings> {
    return this.api.put('/settings', settings);
  }
  listDoctors(): Observable<Doctor[]> {
    return this.api.get('/doctors');
  }
  listRoles(): Observable<Role[]> {
    return this.api.get('/roles');
  }
  saveRole({ id, name, permissions }: Omit<Role, 'id'> & { id?: string }): Observable<Role> {
    const body = { name, permissions };
    return id ? this.api.put(`/roles/${id}`, body) : this.api.post('/roles', body);
  }
  deleteRole(id: string): Observable<void> {
    return this.api.delete(`/roles/${id}`);
  }
  listUsers(): Observable<StaffUser[]> {
    return this.api.get('/users');
  }
  saveUser({ id, ...user }: UserInput, password: string | null): Observable<StaffUser> {
    const body = { ...user, password };
    return id ? this.api.put(`/users/${id}`, body) : this.api.post('/users', body);
  }
}
