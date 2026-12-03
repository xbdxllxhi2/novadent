import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthSession, actsFor } from '../../core/auth/permission.model';
import { BackendError } from '../../core/backend-error';
import { hasAmount, paymentState, totalOf } from '../../domain/dossiers/consultation-math';
import type {
  Consultation,
  ConsultationClinicalPatch,
  ConsultationFilter,
  ConsultationInput,
  PaymentInput,
} from '../../domain/dossiers/consultation.model';
import { Dossier, DossierInput, emptySheet, Sheet } from '../../domain/dossiers/dossier.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import type { Patient } from '../../domain/patients/patient.model';
import type { Doctor } from '../../domain/staff/staff.model';
import { newId } from './ids';
import { respond } from './latency';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';

const SAME_VISIT_MS = 12 * 60 * 60 * 1000;
/** Wide enough for "today" in any timezone; anything older is the history. */
const QUEUE_MS = 48 * 60 * 60 * 1000;
const ACTIVE: Consultation['status'][] = ['waiting', 'in-progress'];

@Injectable({ providedIn: 'root' })
export class MockDossiersBackend extends DossiersBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);

  listDossiers(patientId: string): Observable<Dossier[]> {
    return respond(() => {
      this.auth.require('dossier.read');
      return this.dossiers()
        .where((d) => d.patientId === patientId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  getDossier(id: string): Observable<Dossier> {
    return respond(() => {
      this.auth.require('dossier.read');
      return this.dossiers().require(id);
    });
  }

  createDossier(input: DossierInput): Observable<Dossier> {
    return respond(() => {
      this.auth.require('dossier.create');
      this.db.collection<Patient>('patients').require(input.patientId);
      this.requireActiveDoctor(input.doctorId);
      const now = new Date().toISOString();
      return this.dossiers().insert({
        id: newId(),
        patientId: input.patientId,
        specialty: input.specialty,
        doctorId: input.doctorId,
        reason: input.reason.trim(),
        sheet: emptySheet(input.specialty),
        createdAt: now,
        updatedAt: now,
      });
    });
  }

  updateSheet(id: string, sheet: Sheet): Observable<Dossier> {
    return respond(() => {
      this.auth.require('dossier.update');
      const dossier = this.dossiers().require(id);
      if (sheet.kind !== dossier.specialty)
        throw new BackendError('validation', { field: 'sheet' });
      return this.dossiers().update(id, { sheet, updatedAt: new Date().toISOString() });
    });
  }

  listConsultations(filter: ConsultationFilter): Observable<Consultation[]> {
    return respond(() => {
      const session = this.auth.require('consultation.read');
      if (!filter.patientId && !filter.dossierId && !isQueue(filter))
        this.auth.require('history.read');
      const list = this.consultations().where(
        (c) =>
          (!filter.from || c.arrivedAt >= filter.from) &&
          (!filter.to || c.arrivedAt < filter.to) &&
          (!filter.payment || settlement(c) === filter.payment) &&
          (!filter.patientId || c.patientId === filter.patientId) &&
          (!filter.dossierId || c.dossierId === filter.dossierId) &&
          (!filter.doctorId || c.doctorId === filter.doctorId),
      );
      list.sort((a, b) => b.arrivedAt.localeCompare(a.arrivedAt));
      return list.map((c) => this.redact(session, c));
    });
  }

  getConsultation(id: string): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.read');
      return this.redact(session, this.consultations().require(id));
    });
  }

  register(input: ConsultationInput): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.register');
      this.db.collection<Patient>('patients').require(input.patientId);
      const dossier = input.dossierId
        ? this.requireDossierOf(input.dossierId, input.patientId)
        : null;
      this.requireActiveDoctor(input.doctorId);
      if (input.consultationFee !== null) {
        this.auth.require('fee.write');
        this.validateAmount(input.consultationFee);
      }
      const now = new Date();
      // Without a calendar day to compare (that depends on the reader), one visit at a time per half day.
      const recent = new Date(now.getTime() - SAME_VISIT_MS).toISOString();
      const alreadyIn = this.consultations().where(
        (c) => c.patientId === input.patientId && c.arrivedAt > recent && ACTIVE.includes(c.status),
      );
      if (alreadyIn.length) throw new BackendError('conflict', { reason: 'alreadyWaiting' });
      return this.redact(
        session,
        this.consultations().insert({
          id: newId(),
          patientId: input.patientId,
          dossierId: dossier?.id ?? null,
          specialty: dossier?.specialty ?? null,
          doctorId: input.doctorId,
          arrivedAt: now.toISOString(),
          startedAt: null,
          finishedAt: null,
          status: 'waiting',
          reason: input.reason.trim(),
          acts: [],
          notes: '',
          prescription: '',
          consultationFee: input.consultationFee,
          treatmentAmount: null,
          paid: 0,
          payments: [],
          createdBy: session.user.id,
        }),
      );
    });
  }

  start(id: string, dossierId: string | null): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.write');
      const c = this.consultations().require(id);
      this.requireOwnDoctor(session, c);
      if (c.status !== 'waiting') throw new BackendError('conflict', { status: c.status });
      const chosen = dossierId ?? c.dossierId;
      if (!chosen) throw new BackendError('validation', { field: 'dossierId' });
      const dossier = this.requireDossierOf(chosen, c.patientId);
      return this.consultations().update(id, {
        status: 'in-progress',
        startedAt: new Date().toISOString(),
        dossierId: dossier.id,
        specialty: dossier.specialty,
      });
    });
  }

  finish(id: string): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.write');
      const c = this.consultations().require(id);
      this.requireOwnDoctor(session, c);
      if (c.status !== 'in-progress') throw new BackendError('conflict', { status: c.status });
      return this.consultations().update(id, {
        status: 'done',
        finishedAt: new Date().toISOString(),
      });
    });
  }

  cancel(id: string): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.cancel');
      const c = this.consultations().require(id);
      if (c.status !== 'waiting') throw new BackendError('conflict', { status: c.status });
      return this.redact(session, this.consultations().update(id, { status: 'cancelled' }));
    });
  }

  updateClinical(id: string, patch: ConsultationClinicalPatch): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('consultation.write');
      const c = this.consultations().require(id);
      this.requireOwnDoctor(session, c);
      if (c.status === 'cancelled') throw new BackendError('conflict', { status: c.status });
      const prescription = (patch.prescription ?? c.prescription).trim();
      if (prescription !== c.prescription) this.auth.require('prescription.write');
      const acts = (patch.acts ?? c.acts).map((a) => ({
        id: a.id || newId(),
        tooth: a.tooth,
        label: a.label.trim(),
      }));
      for (const a of acts) {
        if (!a.label) throw new BackendError('validation', { field: 'acts' });
        if (a.tooth !== null && !isFdi(a.tooth))
          throw new BackendError('validation', { field: 'tooth' });
      }
      return this.consultations().update(id, {
        acts,
        notes: (patch.notes ?? c.notes).trim(),
        prescription,
      });
    });
  }

  setConsultationFee(id: string, fee: number): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('fee.write');
      const c = this.consultations().require(id);
      this.validateAmount(fee);
      if (c.status === 'cancelled') throw new BackendError('conflict', { status: c.status });
      if (totalOf({ ...c, consultationFee: fee }) < c.paid)
        throw new BackendError('amountBelowPaid');
      return this.redact(session, this.consultations().update(id, { consultationFee: fee }));
    });
  }

  setTreatmentAmount(id: string, amount: number): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('treatment.price');
      const c = this.consultations().require(id);
      this.requireOwnDoctor(session, c);
      this.validateAmount(amount);
      if (c.status === 'cancelled') throw new BackendError('conflict', { status: c.status });
      if (totalOf({ ...c, treatmentAmount: amount }) < c.paid)
        throw new BackendError('amountBelowPaid');
      return this.consultations().update(id, { treatmentAmount: amount });
    });
  }

  recordPayment(id: string, input: PaymentInput): Observable<Consultation> {
    return respond(() => {
      const session = this.auth.require('payment.write');
      const c = this.consultations().require(id);
      if (c.status === 'cancelled') throw new BackendError('conflict', { status: c.status });
      if (!hasAmount(c)) throw new BackendError('amountNotSet');
      if (!Number.isInteger(input.amount) || input.amount <= 0)
        throw new BackendError('validation', { field: 'amount' });
      const methodDetail = input.method === 'other' ? (input.methodDetail?.trim() ?? '') : null;
      if (methodDetail === '') throw new BackendError('validation', { field: 'methodDetail' });
      if (c.paid + input.amount > totalOf(c)) throw new BackendError('paymentExceedsBalance');
      return this.redact(
        session,
        this.consultations().update(id, {
          paid: c.paid + input.amount,
          payments: [
            ...c.payments,
            {
              id: newId(),
              number: `R-${String(this.db.nextSequence('receipt')).padStart(6, '0')}`,
              at: new Date().toISOString(),
              amount: input.amount,
              method: input.method,
              methodDetail,
              receivedBy: session.user.displayName,
              consultationFee: c.consultationFee,
              treatmentAmount: c.treatmentAmount,
              paidBefore: c.paid,
            },
          ],
        }),
      );
    });
  }

  private dossiers() {
    return this.db.collection<Dossier>('dossiers');
  }

  private consultations() {
    return this.db.collection<Consultation>('consultations');
  }

  /** Professional secrecy: the desk gets the visit without its clinical content. */
  private redact(session: AuthSession, c: Consultation): Consultation {
    if (session.permissions.includes('dossier.read')) return c;
    return { ...c, acts: [], notes: '', prescription: '' };
  }

  private requireDossierOf(dossierId: string, patientId: string): Dossier {
    const dossier = this.dossiers().require(dossierId);
    if (dossier.patientId !== patientId)
      throw new BackendError('validation', { field: 'dossierId' });
    return dossier;
  }

  private requireActiveDoctor(doctorId: string): void {
    const doctor = this.db.collection<Doctor>('doctors').require(doctorId);
    if (!doctor.active) throw new BackendError('validation', { field: 'doctorId' });
  }

  /** A doctor only works their own visits; an Owner who does not practise may act on any. */
  private requireOwnDoctor(session: AuthSession, c: Consultation): void {
    if (!actsFor(session, c.doctorId))
      throw new BackendError('forbidden', { permission: 'consultation.write' });
  }

  private validateAmount(amount: number): void {
    if (!Number.isInteger(amount) || amount < 0)
      throw new BackendError('validation', { field: 'amount' });
  }
}

/** Today's list, as opposed to past visits. */
function isQueue(filter: ConsultationFilter): boolean {
  return !!filter.from && filter.from >= new Date(Date.now() - QUEUE_MS).toISOString();
}

function settlement(c: Consultation): 'outstanding' | 'paid' | null {
  if (c.status === 'cancelled') return null;
  const state = paymentState(c);
  if (state === 'paid') return 'paid';
  return state === 'unset' ? null : 'outstanding';
}

/** FDI permanent (11-48) and primary (51-85) numbering. */
function isFdi(n: number): boolean {
  const q = Math.floor(n / 10);
  const t = n % 10;
  return (
    Number.isInteger(n) && t >= 1 && ((q >= 1 && q <= 4 && t <= 8) || (q >= 5 && q <= 8 && t <= 5))
  );
}
