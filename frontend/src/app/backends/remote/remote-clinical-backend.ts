import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { Attachment, AttachmentInput } from '../../domain/clinical/attachment.model';
import { ClinicalBackend } from '../../domain/clinical/clinical-backend';
import type { ChartEntry, ChartEntryInput } from '../../domain/clinical/tooth.model';
import { Api } from './api';

@Injectable({ providedIn: 'root' })
export class RemoteClinicalBackend extends ClinicalBackend {
  private readonly api = inject(Api);

  listChartEntries(patientId: string): Observable<ChartEntry[]> {
    return this.api.get('/chart', { patientId });
  }
  addChartEntry(input: ChartEntryInput): Observable<ChartEntry> {
    return this.api.post('/chart', input);
  }
  voidChartEntry(id: string): Observable<ChartEntry> {
    return this.api.post(`/chart/${id}/void`);
  }

  listAttachments(patientId: string): Observable<Attachment[]> {
    return this.api.get('/attachments', { patientId });
  }
  addAttachment(input: AttachmentInput, file: Blob): Observable<Attachment> {
    const form = new FormData();
    form.append('info', JSON.stringify(input));
    form.append('file', file, 'file');
    return this.api.post('/attachments', form);
  }
  getAttachmentBlob(id: string): Observable<Blob> {
    return this.api.blob(`/attachments/${id}/file`);
  }
  deleteAttachment(id: string): Observable<void> {
    return this.api.delete(`/attachments/${id}`);
  }
}
