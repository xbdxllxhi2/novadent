import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { actsFor } from '../../core/auth/permission.model';
import { BackendError } from '../../core/backend-error';
import {
  Attachment,
  AttachmentInput,
  MAX_ATTACHMENT_BYTES,
  isSupportedFile,
} from '../../domain/clinical/attachment.model';
import { ClinicalBackend } from '../../domain/clinical/clinical-backend';
import { isValidFdi } from '../../domain/clinical/fdi';
import type { ChartEntry, ChartEntryInput } from '../../domain/clinical/tooth.model';
import type { Patient } from '../../domain/patients/patient.model';
import { newId } from './ids';
import { respond, respondAsync } from './latency';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';
import { MockFileStore } from './mock-files';

@Injectable({ providedIn: 'root' })
export class MockClinicalBackend extends ClinicalBackend {
  private readonly db = inject(MockDb);
  private readonly auth = inject(MockAuthBackend);
  private readonly files = inject(MockFileStore);

  listChartEntries(patientId: string): Observable<ChartEntry[]> {
    return respond(() => {
      this.auth.require('dossier.read');
      return this.entries()
        .where((e) => e.patientId === patientId)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    });
  }

  addChartEntry(input: ChartEntryInput): Observable<ChartEntry> {
    return respond(() => {
      const session = this.auth.require('chart.write');
      this.db.collection<Patient>('patients').require(input.patientId);
      if (!isValidFdi(input.toothFdi)) throw new BackendError('validation', { field: 'tooth' });
      return this.entries().insert({
        ...input,
        id: newId(),
        note: input.note?.trim() || null,
        doctorId: session.doctorId,
        recordedAt: new Date().toISOString(),
        voided: false,
      });
    });
  }

  voidChartEntry(id: string): Observable<ChartEntry> {
    return respond(() => {
      const session = this.auth.require('chart.write');
      const entry = this.entries().require(id);
      if (!actsFor(session, entry.doctorId))
        throw new BackendError('forbidden', { permission: 'chart.write' });
      return this.entries().update(id, { voided: true });
    });
  }

  listAttachments(patientId: string): Observable<Attachment[]> {
    return respond(() => {
      this.auth.require('dossier.read');
      return this.attachments()
        .where((a) => a.patientId === patientId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  addAttachment(input: AttachmentInput, file: Blob): Observable<Attachment> {
    return respondAsync(async () => {
      const session = this.auth.require('document.add');
      this.db.collection<Patient>('patients').require(input.patientId);
      if (file.size === 0 || file.size > MAX_ATTACHMENT_BYTES || !isSupportedFile(input))
        throw new BackendError('validation', { field: 'file' });
      const id = newId();
      await this.files.put(id, file);
      return this.attachments().insert({
        ...input,
        id,
        size: file.size,
        note: input.note?.trim() || null,
        uploadedBy: session.user.id,
        createdAt: new Date().toISOString(),
      });
    });
  }

  getAttachmentBlob(id: string): Observable<Blob> {
    return respondAsync(async () => {
      this.auth.require('dossier.read');
      this.attachments().require(id);
      return this.files.get(id);
    });
  }

  deleteAttachment(id: string): Observable<void> {
    return respondAsync(async () => {
      this.auth.require('document.delete');
      this.attachments().require(id);
      await this.files.delete(id);
      this.attachments().remove(id);
    });
  }

  private entries() {
    return this.db.collection<ChartEntry>('chartEntries');
  }

  private attachments() {
    return this.db.collection<Attachment>('attachments');
  }
}
