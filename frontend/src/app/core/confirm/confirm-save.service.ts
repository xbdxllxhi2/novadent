import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';

interface ConfirmOptions {
  /** Translation keys. */
  header?: string;
  message?: string;
  params?: Record<string, unknown>;
}

/**
 * The second half of the app-wide rule for changes: the user first shows the intention (Modifier,
 * or opening a dialog), then confirms before anything is recorded.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmSave {
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);

  ask(accept: () => void, options: ConfirmOptions = {}): void {
    this.confirm.confirm({
      header: this.transloco.translate(options.header ?? 'confirm.title'),
      message: this.transloco.translate(options.message ?? 'confirm.save', options.params),
      icon: 'pi pi-question-circle',
      acceptButtonStyleClass: 'p-button-primary',
      accept,
    });
  }

  /** Before throwing away what was typed. */
  discard(accept: () => void, reject?: () => void): void {
    this.confirm.confirm({
      header: this.transloco.translate('confirm.discardTitle'),
      message: this.transloco.translate('confirm.discard'),
      icon: 'pi pi-exclamation-triangle',
      accept,
      reject,
    });
  }
}
