import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  Patient,
  PatientFilter,
  PatientInput,
  PatientSearchOptions,
} from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemotePatientsBackend extends PatientsBackend {
  private readonly api = inject(Api);

  search(filter: PatientFilter, options: PatientSearchOptions = {}): Observable<Patient[]> {
    return this.api.get('/patients', { ...filter, ...options });
  }
  get(id: string): Observable<Patient> {
    return this.api.get(`/patients/${id}`);
  }
  getMany(ids: string[]): Observable<Patient[]> {
    return this.api.post('/patients/lookup', { ids });
  }
  create(input: PatientInput): Observable<Patient> {
    return this.api.post('/patients', input);
  }
  update(id: string, input: PatientInput): Observable<Patient> {
    return this.api.put(`/patients/${id}`, input);
  }
  setArchived(id: string, archived: boolean): Observable<Patient> {
    return this.api.put(`/patients/${id}/archived`, { archived });
  }
}
