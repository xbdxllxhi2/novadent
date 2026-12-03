import { Observable } from 'rxjs';
import type { Attachment, AttachmentInput } from './attachment.model';
import type { ChartEntry, ChartEntryInput } from './tooth.model';

/** Dental chart and documents of a patient. Clinical content: everything needs `dossier.*`. */
export abstract class ClinicalBackend {
  /** Newest first, voided entries included. */
  abstract listChartEntries(patientId: string): Observable<ChartEntry[]>;
  abstract addChartEntry(input: ChartEntryInput): Observable<ChartEntry>;
  /** A doctor voids only their own entries. */
  abstract voidChartEntry(id: string): Observable<ChartEntry>;

  abstract listAttachments(patientId: string): Observable<Attachment[]>;
  abstract addAttachment(input: AttachmentInput, file: Blob): Observable<Attachment>;
  abstract getAttachmentBlob(id: string): Observable<Blob>;
  abstract deleteAttachment(id: string): Observable<void>;
}
