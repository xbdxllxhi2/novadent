export type AttachmentKind = 'xray' | 'photo' | 'document';
export const ATTACHMENT_KINDS: AttachmentKind[] = ['xray', 'photo', 'document'];

/** Metadata of a file attached to the patient record. Bytes live in the file store. */
export interface Attachment {
  id: string;
  patientId: string;
  kind: AttachmentKind;
  fileName: string;
  mimeType: string;
  /** Bytes. */
  size: number;
  note: string | null;
  toothFdi: number | null;
  uploadedBy: string;
  createdAt: string;
}

export type AttachmentInput = Pick<
  Attachment,
  'patientId' | 'kind' | 'fileName' | 'mimeType' | 'note' | 'toothFdi'
>;

export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;
/** Intraoral scans (STL) and DICOM have no browser preview, and usually no MIME type either. */
export const ACCEPTED_FILES = 'image/*,application/pdf,.stl,.dcm';

export function isSupportedFile(a: Pick<Attachment, 'mimeType' | 'fileName'>): boolean {
  return a.mimeType.startsWith('image/') || isPdf(a) || /\.(stl|dcm)$/i.test(a.fileName);
}

/** Images the browser can display; TIFF or HEIC are stored but only downloadable. */
export function isImage(a: Pick<Attachment, 'mimeType'>): boolean {
  return /^image\/(png|jpeg|webp|gif|bmp|avif)$/.test(a.mimeType);
}

export function isPdf(a: Pick<Attachment, 'mimeType'>): boolean {
  return a.mimeType === 'application/pdf';
}
