import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import { notImplemented } from './not-implemented';

@Injectable({ providedIn: 'root' })
export class RemoteDossiersBackend extends DossiersBackend {
  listDossiers(): Observable<Dossier[]> {
    return notImplemented('DossiersBackend.listDossiers');
  }
  getDossier(): Observable<Dossier> {
    return notImplemented('DossiersBackend.getDossier');
  }
  createDossier(): Observable<Dossier> {
    return notImplemented('DossiersBackend.createDossier');
  }
  updateSheet(): Observable<Dossier> {
    return notImplemented('DossiersBackend.updateSheet');
  }
  listConsultations(): Observable<Consultation[]> {
    return notImplemented('DossiersBackend.listConsultations');
  }
  getConsultation(): Observable<Consultation> {
    return notImplemented('DossiersBackend.getConsultation');
  }
  register(): Observable<Consultation> {
    return notImplemented('DossiersBackend.register');
  }
  start(): Observable<Consultation> {
    return notImplemented('DossiersBackend.start');
  }
  finish(): Observable<Consultation> {
    return notImplemented('DossiersBackend.finish');
  }
  cancel(): Observable<Consultation> {
    return notImplemented('DossiersBackend.cancel');
  }
  updateClinical(): Observable<Consultation> {
    return notImplemented('DossiersBackend.updateClinical');
  }
  setConsultationFee(): Observable<Consultation> {
    return notImplemented('DossiersBackend.setConsultationFee');
  }
  setTreatmentAmount(): Observable<Consultation> {
    return notImplemented('DossiersBackend.setTreatmentAmount');
  }
  recordPayment(): Observable<Consultation> {
    return notImplemented('DossiersBackend.recordPayment');
  }
}
