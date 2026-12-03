import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { notImplemented } from './not-implemented';

@Injectable({ providedIn: 'root' })
export class RemotePatientsBackend extends PatientsBackend {
  search(): Observable<Patient[]> {
    return notImplemented('PatientsBackend.search');
  }
  get(): Observable<Patient> {
    return notImplemented('PatientsBackend.get');
  }
  getMany(): Observable<Patient[]> {
    return notImplemented('PatientsBackend.getMany');
  }
  create(): Observable<Patient> {
    return notImplemented('PatientsBackend.create');
  }
  update(): Observable<Patient> {
    return notImplemented('PatientsBackend.update');
  }
  setArchived(): Observable<Patient> {
    return notImplemented('PatientsBackend.setArchived');
  }
}
