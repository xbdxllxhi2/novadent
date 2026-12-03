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
import { Router } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { formatMoney } from '../../core/i18n/formats';
import { LocaleStore } from '../../core/i18n/locale.store';
import { balanceOf } from '../../domain/dossiers/consultation-math';
import {
  Consultation,
  PAYMENT_METHODS,
  Payment,
  PaymentMethod,
} from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import { MoneyPipe } from '../../shared/ui/money.pipe';

/** Collect all or part of what a visit still owes, then offer the receipt. */
@Component({
  selector: 'app-payment-dialog',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    Dialog,
    InputNumber,
    InputText,
    Select,
    MoneyPipe,
  ],
  templateUrl: './payment-dialog.html',
})
export class PaymentDialog {
  protected readonly store = inject(ConsultationsStore);
  private readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly locale = inject(LocaleStore);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  protected readonly canPrintReceipt = computed(() => this.auth.can('receipt.print'));

  readonly visible = model(false);
  readonly consultation = input.required<Consultation>();

  protected readonly amount = signal(0);
  protected readonly method = signal<PaymentMethod>('cash');
  protected readonly methodDetail = signal('');
  /** Set once collected: the dialog then shows the receipt instead of the form. */
  protected readonly recorded = signal<Payment | null>(null);
  protected readonly methods = PAYMENT_METHODS;
  protected readonly balance = computed(() => balanceOf(this.consultation()));
  protected readonly detailMissing = computed(
    () => this.method() === 'other' && !this.methodDetail().trim(),
  );
  protected readonly amountValid = computed(
    () => this.amount() > 0 && this.amount() <= this.balance(),
  );
  protected readonly valid = computed(() => this.amountValid() && !this.detailMissing());

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      this.amount.set(untracked(this.balance));
      this.method.set('cash');
      this.methodDetail.set('');
      this.recorded.set(null);
    });
  }

  protected submit(): void {
    if (!this.valid()) return;
    const amount = this.amount();
    const method = this.method();
    const methodDetail = method === 'other' ? this.methodDetail().trim() : null;
    const unit = this.transloco.translate('common.currency');
    this.confirmSave.ask(
      () =>
        this.store.pay(this.consultation().id, { amount, method, methodDetail }, (c) =>
          this.recorded.set(c.payments.at(-1) ?? null),
        ),
      {
        header: 'payment.title',
        message: 'confirm.payment',
        params: {
          amount: formatMoney(amount, this.locale.locale(), unit),
          method: methodDetail ?? this.transloco.translate('payMethod.' + method),
        },
      },
    );
  }

  protected printReceipt(p: Payment): void {
    this.visible.set(false);
    void this.router.navigate(['/print/receipt', this.consultation().id, p.id]);
  }
}
