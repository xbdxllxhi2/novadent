import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { AuthSession } from '../../core/auth/permission.model';
import { BackendError } from '../../core/backend-error';
import { digitsOf, matchesAllTokens } from '../../core/text/normalize';
import type {
  Patient,
  PatientFilter,
  PatientInput,
  PatientSearchOptions,
} from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { newId } from './ids';
import { respond } from './latency';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';

@Injectable({ providedIn: 'root' })
export class MockPatientsBackend extends PatientsBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);

  search(filter: PatientFilter, options: PatientSearchOptions = {}): Observable<Patient[]> {
    return respond(() => {
      const session = this.auth.require('patient.read');
      const name = filter.name?.trim();
      const phone = filter.phone?.trim();
      const file = filter.fileNumber?.trim().toLowerCase();
      const all = this.db.collection<Patient>('patients').all();
      const filtered = all.filter((p) => {
        if (!options.includeArchived && p.archived) return false;
        const names = `${p.firstNameLatin} ${p.lastNameLatin} ${p.firstNameArabic} ${p.lastNameArabic}`;
        if (name && !matchesAllTokens(names, name)) return false;
        if (phone && ![p.phone, p.phone2].some((n) => matchesPhone(n, phone))) return false;
        return !file || p.fileNumber.toLowerCase().includes(file);
      });
      filtered.sort(
        (a, b) =>
          a.lastNameLatin.localeCompare(b.lastNameLatin) ||
          a.firstNameLatin.localeCompare(b.firstNameLatin),
      );
      const page = options.limit ? filtered.slice(0, options.limit) : filtered;
      return page.map((p) => this.redact(session, p));
    });
  }

  get(id: string): Observable<Patient> {
    return respond(() => {
      const session = this.auth.require('patient.read');
      return this.redact(session, this.db.collection<Patient>('patients').require(id));
    });
  }

  getMany(ids: string[]): Observable<Patient[]> {
    return respond(() => {
      const session = this.auth.require('patient.read');
      const wanted = new Set(ids);
      return this.db
        .collection<Patient>('patients')
        .where((p) => wanted.has(p.id))
        .map((p) => this.redact(session, p));
    });
  }

  create(input: PatientInput): Observable<Patient> {
    return respond(() => {
      const session = this.auth.require('patient.create');
      this.validate(input);
      const now = new Date().toISOString();
      const seq = this.db.nextSequence('patientFile');
      return this.redact(
        session,
        this.db.collection<Patient>('patients').insert({
          ...input,
          alerts: this.canWriteMedical(session) ? input.alerts : [],
          id: newId(),
          fileNumber: `P-${String(seq).padStart(6, '0')}`,
          archived: false,
          createdAt: now,
          updatedAt: now,
        }),
      );
    });
  }

  update(id: string, patch: Partial<PatientInput>): Observable<Patient> {
    return respond(() => {
      const session = this.auth.require('patient.update');
      return this.redact(
        session,
        this.db.collection<Patient>('patients').update(id, (current) => {
          const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
          if (!this.canWriteMedical(session)) next.alerts = current.alerts;
          this.validate(next);
          return next;
        }),
      );
    });
  }

  setArchived(id: string, archived: boolean): Observable<Patient> {
    return respond(() => {
      const session = this.auth.require('patient.archive');
      return this.redact(
        session,
        this.db
          .collection<Patient>('patients')
          .update(id, { archived, updatedAt: new Date().toISOString() }),
      );
    });
  }

  /** Medical alerts are clinical content: blank for readers without `dossier.read`. */
  private redact(session: AuthSession, p: Patient): Patient {
    return session.permissions.includes('dossier.read') ? p : { ...p, alerts: [] };
  }

  private canWriteMedical(session: AuthSession): boolean {
    return session.permissions.includes('alert.write');
  }

  private validate(input: PatientInput): void {
    if (!input.firstNameLatin.trim() && !input.firstNameArabic.trim())
      throw new BackendError('validation', { field: 'firstName' });
    if (!input.lastNameLatin.trim() && !input.lastNameArabic.trim())
      throw new BackendError('validation', { field: 'lastName' });
    if (!/^\+222\d{8}$/.test(input.phone)) throw new BackendError('validation', { field: 'phone' });
  }
}

/** On the 8 local digits, so the +222 every number shares never matches by itself. */
function matchesPhone(phone: string | null, query: string): boolean {
  const typed = digitsOf(query);
  const digits = typed.length > 8 ? typed.replace(/^(00)?222/, '') : typed;
  return digits.length > 0 && digitsOf(phone).slice(-8).includes(digits);
}
