import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { allTeeth } from '../../domain/clinical/fdi';
import {
  ACCEPTED_FILES,
  ATTACHMENT_KINDS,
  Attachment,
  AttachmentKind,
  MAX_ATTACHMENT_BYTES,
  isImage,
  isPdf,
  isSupportedFile,
} from '../../domain/clinical/attachment.model';
import { AttachmentsStore } from '../../domain/clinical/attachments.store';
import { NotifyService } from '../../core/notify/notify.service';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { EmptyState } from '../../shared/ui/empty-state';
import { StatusTag } from '../../shared/ui/status-tag';

/** X-rays, scans, photos and other files of the patient, with inline preview. */
@Component({
  selector: 'app-patient-documents',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    Dialog,
    InputText,
    Select,
    SelectButton,
    AppDatePipe,
    EmptyState,
    StatusTag,
  ],
  templateUrl: './patient-documents.html',
  host: { class: 'block' },
})
export class PatientDocuments {
  protected readonly store = inject(AttachmentsStore);
  protected readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly notify = inject(NotifyService);
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly patientId = input.required<string>();

  protected readonly kind = signal<AttachmentKind>('xray');
  protected readonly note = signal('');
  protected readonly toothFdi = signal<number | null>(null);
  protected readonly dragging = signal(false);
  protected readonly filter = signal<AttachmentKind | 'all'>('all');
  protected readonly viewing = signal<Attachment | null>(null);

  protected readonly kinds = ATTACHMENT_KINDS;
  protected readonly accept = ACCEPTED_FILES;
  protected readonly teethOptions = allTeeth('permanent').map((fdi) => ({
    fdi,
    label: String(fdi),
  }));
  protected readonly canAdd = computed(() => this.auth.can('document.add'));
  protected readonly canDelete = computed(() => this.auth.can('document.delete'));
  protected readonly filterOptions = computed<(AttachmentKind | 'all')[]>(() => [
    'all',
    ...ATTACHMENT_KINDS,
  ]);
  protected readonly visibleAttachments = computed(() => {
    const f = this.filter();
    return f === 'all'
      ? this.store.attachments()
      : this.store.attachments().filter((a) => a.kind === f);
  });
  protected readonly isImage = isImage;
  protected readonly isPdf = isPdf;

  /** An object URL we made from the stored PDF, hence the bypass. */
  protected readonly pdfUrl = computed(() => {
    const a = this.viewing();
    const url = a && isPdf(a) ? this.url(a) : undefined;
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  constructor() {
    effect(() => {
      const id = this.patientId();
      untracked(() => this.store.load(id));
    });
    // Thumbnails: fetch the bytes of images as they appear.
    effect(() => {
      const images = this.store.attachments().filter(isImage);
      untracked(() => images.forEach((a) => this.store.ensureUrl(a.id)));
    });
  }

  protected url(a: Attachment): string | undefined {
    return this.store.previewUrls().get(a.id);
  }

  protected onFiles(list: FileList | null): void {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const upload = () => {
      for (const file of files) this.uploadOne(file);
      this.note.set('');
      this.toothFdi.set(null);
    };
    this.confirmSave.ask(upload, {
      header: 'attachments.add',
      message: 'confirm.upload',
      params: {
        names: files.map((f) => f.name).join(', '),
        kind: this.transloco.translate('attachmentKind.' + this.kind()),
      },
    });
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.canAdd()) this.onFiles(event.dataTransfer?.files ?? null);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (this.canAdd()) this.dragging.set(true);
  }

  protected open(a: Attachment): void {
    this.store.ensureUrl(a.id);
    this.viewing.set(a);
  }

  protected askDelete(a: Attachment): void {
    this.confirm.confirm({
      header: this.transloco.translate('common.delete'),
      message: this.transloco.translate('attachments.deleteConfirm', { name: a.fileName }),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.store.delete(a.id);
        if (this.viewing()?.id === a.id) this.viewing.set(null);
      },
    });
  }

  protected formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }

  private uploadOne(file: File): void {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      this.notify.warn('attachments.tooLarge', { name: file.name });
      return;
    }
    const mimeType = file.type || 'application/octet-stream';
    if (!isSupportedFile({ mimeType, fileName: file.name })) {
      this.notify.warn('attachments.unsupported', { name: file.name });
      return;
    }
    this.store.upload(
      {
        patientId: this.patientId(),
        kind: this.kind(),
        fileName: file.name,
        mimeType,
        note: this.note().trim() || null,
        toothFdi: this.toothFdi(),
      },
      file,
    );
  }
}
