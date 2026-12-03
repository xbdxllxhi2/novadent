import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { formatMoney } from '../../core/i18n/formats';
import { LocaleStore } from '../../core/i18n/locale.store';
import { totalOf } from '../../domain/dossiers/consultation-math';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import { MoneyPipe } from '../../shared/ui/money.pipe';

/** The desk's charge for a visit. The doctor's treatment amount is not touched here. */
@Component({
  selector: 'app-fee-dialog',
  imports: [FormsModule, TranslocoModule, Button, Dialog, InputNumber, MoneyPipe],
  templateUrl: './fee-dialog.html',
})
export class FeeDialog {
  protected readonly store = inject(ConsultationsStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly locale = inject(LocaleStore);
  private readonly transloco = inject(TranslocoService);

  readonly visible = model(false);
  readonly consultation = input.required<Consultation>();

  protected readonly fee = signal<number | null>(null);
  protected readonly valid = computed(() => {
    const f = this.fee();
    if (f === null || !Number.isInteger(f) || f < 0) return false;
    return totalOf({ ...this.consultation(), consultationFee: f }) >= this.consultation().paid;
  });

  constructor() {
    effect(() => {
      if (this.visible()) this.fee.set(untracked(this.consultation).consultationFee);
    });
  }

  protected submit(): void {
    const f = this.fee();
    if (f === null || !this.valid()) return;
    const unit = this.transloco.translate('common.currency');
    this.confirmSave.ask(
      () => this.store.setFee(this.consultation().id, f, () => this.visible.set(false)),
      { message: 'confirm.fee', params: { amount: formatMoney(f, this.locale.locale(), unit) } },
    );
  }
}
