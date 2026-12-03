import { Observable } from 'rxjs';
import type { Patient, PatientFilter, PatientInput, PatientSearchOptions } from './patient.model';

export abstract class PatientsBackend {
  abstract search(filter: PatientFilter, options?: PatientSearchOptions): Observable<Patient[]>;
  abstract get(id: string): Observable<Patient>;
  abstract getMany(ids: string[]): Observable<Patient[]>;
  abstract create(input: PatientInput): Observable<Patient>;
  abstract update(id: string, patch: Partial<PatientInput>): Observable<Patient>;
  abstract setArchived(id: string, archived: boolean): Observable<Patient>;
}
