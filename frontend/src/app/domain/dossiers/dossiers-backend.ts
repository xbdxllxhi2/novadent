import { Observable } from 'rxjs';
import type {
  Consultation,
  ConsultationClinicalPatch,
  ConsultationFilter,
  ConsultationInput,
  PaymentInput,
} from './consultation.model';
import type { Dossier, DossierInput, Sheet } from './dossier.model';

export abstract class DossiersBackend {
  abstract listDossiers(patientId: string): Observable<Dossier[]>;
  abstract getDossier(id: string): Observable<Dossier>;
  abstract createDossier(input: DossierInput): Observable<Dossier>;
  abstract updateSheet(id: string, sheet: Sheet): Observable<Dossier>;

  /** Clinical fields come back blank for sessions without `dossier.read`. */
  abstract listConsultations(filter: ConsultationFilter): Observable<Consultation[]>;
  abstract getConsultation(id: string): Observable<Consultation>;
  /** Desk or doctor: puts the patient in today's queue. */
  abstract register(input: ConsultationInput): Observable<Consultation>;
  /** Doctor: waiting -> in-progress, attaching the fiche the visit is recorded in. */
  abstract start(id: string, dossierId: string | null): Observable<Consultation>;
  /** Doctor: in-progress -> done. */
  abstract finish(id: string): Observable<Consultation>;
  /** Desk: waiting -> cancelled. */
  abstract cancel(id: string): Observable<Consultation>;
  abstract updateClinical(id: string, patch: ConsultationClinicalPatch): Observable<Consultation>;
  /** Desk only. */
  abstract setConsultationFee(id: string, fee: number): Observable<Consultation>;
  /** The doctor in charge only. */
  abstract setTreatmentAmount(id: string, amount: number): Observable<Consultation>;
  /** Desk. */
  abstract recordPayment(id: string, input: PaymentInput): Observable<Consultation>;
}
