import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  Consultation,
  ConsultationClinicalPatch,
  ConsultationFilter,
  ConsultationInput,
  PaymentInput,
} from '../../domain/dossiers/consultation.model';
import type { Dossier, DossierInput, Sheet } from '../../domain/dossiers/dossier.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemoteDossiersBackend extends DossiersBackend {
  private readonly api = inject(Api);

  listDossiers(patientId: string): Observable<Dossier[]> {
    return this.api.get('/dossiers', { patientId });
  }
  getDossier(id: string): Observable<Dossier> {
    return this.api.get(`/dossiers/${id}`);
  }
  createDossier(input: DossierInput): Observable<Dossier> {
    return this.api.post('/dossiers', input);
  }
  updateSheet(id: string, sheet: Sheet): Observable<Dossier> {
    return this.api.put(`/dossiers/${id}/sheet`, sheet);
  }

  listConsultations(filter: ConsultationFilter): Observable<Consultation[]> {
    return this.api.get('/consultations', { ...filter });
  }
  getConsultation(id: string): Observable<Consultation> {
    return this.api.get(`/consultations/${id}`);
  }
  register(input: ConsultationInput): Observable<Consultation> {
    return this.api.post('/consultations', input);
  }
  start(id: string, dossierId: string | null): Observable<Consultation> {
    return this.api.post(`/consultations/${id}/start`, { dossierId });
  }
  finish(id: string): Observable<Consultation> {
    return this.api.post(`/consultations/${id}/finish`);
  }
  cancel(id: string): Observable<Consultation> {
    return this.api.post(`/consultations/${id}/cancel`);
  }
  updateClinical(id: string, patch: ConsultationClinicalPatch): Observable<Consultation> {
    return this.api.patch(`/consultations/${id}/clinical`, patch);
  }
  setConsultationFee(id: string, amount: number): Observable<Consultation> {
    return this.api.put(`/consultations/${id}/fee`, { amount });
  }
  setTreatmentAmount(id: string, amount: number): Observable<Consultation> {
    return this.api.put(`/consultations/${id}/treatment`, { amount });
  }
  recordPayment(id: string, input: PaymentInput): Observable<Consultation> {
    return this.api.post(`/consultations/${id}/payments`, input);
  }
}
