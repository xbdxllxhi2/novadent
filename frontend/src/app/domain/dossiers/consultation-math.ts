import type { Consultation, Payment } from './consultation.model';

type Money = Pick<Consultation, 'consultationFee' | 'treatmentAmount' | 'paid'>;

/** `unset` until either amount exists; the desk only collects on `due` and `partial`. */
export type PaymentState = 'unset' | 'due' | 'partial' | 'paid';

export function totalOf(c: Money): number {
  return (c.consultationFee ?? 0) + (c.treatmentAmount ?? 0);
}

export function hasAmount(c: Money): boolean {
  return c.consultationFee !== null || c.treatmentAmount !== null;
}

export function paymentState(c: Money): PaymentState {
  if (!hasAmount(c)) return 'unset';
  const total = totalOf(c);
  if (total === 0 || c.paid >= total) return 'paid';
  return c.paid > 0 ? 'partial' : 'due';
}

export function balanceOf(c: Money): number {
  return Math.max(0, totalOf(c) - c.paid);
}

export interface DayTotals {
  billed: number;
  collected: number;
  outstanding: number;
}

/** Cancelled visits never count; waiting ones count as soon as an amount is known. */
export function dayTotals(list: Consultation[]): DayTotals {
  return list
    .filter((c) => c.status !== 'cancelled')
    .reduce<DayTotals>(
      (t, c) => ({
        billed: t.billed + totalOf(c),
        collected: t.collected + c.paid,
        outstanding: t.outstanding + balanceOf(c),
      }),
      { billed: 0, collected: 0, outstanding: 0 },
    );
}

/** What was still owed right after this payment, as its receipt states it. */
export function receiptBalance(
  p: Pick<Payment, 'consultationFee' | 'treatmentAmount' | 'paidBefore' | 'amount'>,
): number {
  return (p.consultationFee ?? 0) + (p.treatmentAmount ?? 0) - p.paidBefore - p.amount;
}
