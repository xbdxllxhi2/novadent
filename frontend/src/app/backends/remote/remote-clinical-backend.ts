import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { Attachment } from '../../domain/clinical/attachment.model';
import { ClinicalBackend } from '../../domain/clinical/clinical-backend';
import type { ChartEntry } from '../../domain/clinical/tooth.model';
import { notImplemented } from './not-implemented';

@Injectable({ providedIn: 'root' })
export class RemoteClinicalBackend extends ClinicalBackend {
  listChartEntries(): Observable<ChartEntry[]> {
    return notImplemented('ClinicalBackend.listChartEntries');
  }
  addChartEntry(): Observable<ChartEntry> {
    return notImplemented('ClinicalBackend.addChartEntry');
  }
  voidChartEntry(): Observable<ChartEntry> {
    return notImplemented('ClinicalBackend.voidChartEntry');
  }
  listAttachments(): Observable<Attachment[]> {
    return notImplemented('ClinicalBackend.listAttachments');
  }
  addAttachment(): Observable<Attachment> {
    return notImplemented('ClinicalBackend.addAttachment');
  }
  getAttachmentBlob(): Observable<Blob> {
    return notImplemented('ClinicalBackend.getAttachmentBlob');
  }
  deleteAttachment(): Observable<void> {
    return notImplemented('ClinicalBackend.deleteAttachment');
  }
}
