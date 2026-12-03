import { describe, expect, it } from 'vitest';
import type { Consultation } from './consultation.model';
import { balanceOf, dayTotals, paymentState, receiptBalance, totalOf } from './consultation-math';

function visit(partial: Partial<Consultation>): Consultation {
  return {
    id: 'c',
    patientId: 'p',
    dossierId: 'd',
    specialty: 'general',
    doctorId: 'doc',
    arrivedAt: '2026-11-27T08:00:00.000Z',
    startedAt: null,
    finishedAt: null,
    status: 'done',
    reason: '',
    acts: [],
    notes: '',
    prescription: '',
    consultationFee: null,
    treatmentAmount: null,
    paid: 0,
    payments: [],
    createdBy: 'u',
    ...partial,
  };
}

describe('totalOf', () => {
  it('adds the desk fee and the doctor amount, treating null as nothing yet', () => {
    expect(totalOf({ consultationFee: 500, treatmentAmount: null, paid: 0 })).toBe(500);
    expect(totalOf({ consultationFee: 500, treatmentAmount: 3000, paid: 0 })).toBe(3500);
    expect(totalOf({ consultationFee: null, treatmentAmount: null, paid: 0 })).toBe(0);
  });
});

describe('receiptBalance', () => {
  it('is what remained after that payment, whatever happens to the visit later', () => {
    const p = { consultationFee: 500, treatmentAmount: 4000, paidBefore: 500, amount: 1000 };
    expect(receiptBalance(p)).toBe(3000);
    expect(receiptBalance({ ...p, treatmentAmount: null, paidBefore: 0, amount: 500 })).toBe(0);
  });
});

describe('paymentState', () => {
  it('is unset until an amount exists', () => {
    expect(paymentState({ consultationFee: null, treatmentAmount: null, paid: 0 })).toBe('unset');
  });
  it('tracks due, partial and paid against the total', () => {
    expect(paymentState({ consultationFee: 500, treatmentAmount: 2500, paid: 0 })).toBe('due');
    expect(paymentState({ consultationFee: 500, treatmentAmount: 2500, paid: 500 })).toBe(
      'partial',
    );
    expect(paymentState({ consultationFee: 500, treatmentAmount: 2500, paid: 3000 })).toBe('paid');
  });
  it('goes back to partial when the doctor adds a treatment amount after the fee was paid', () => {
    expect(paymentState({ consultationFee: 500, treatmentAmount: null, paid: 500 })).toBe('paid');
    expect(paymentState({ consultationFee: 500, treatmentAmount: 4000, paid: 500 })).toBe(
      'partial',
    );
  });
  it('treats a free visit as paid', () => {
    expect(paymentState({ consultationFee: 0, treatmentAmount: null, paid: 0 })).toBe('paid');
  });
});

describe('balanceOf', () => {
  it('never goes negative and is zero without an amount', () => {
    expect(balanceOf({ consultationFee: null, treatmentAmount: null, paid: 0 })).toBe(0);
    expect(balanceOf({ consultationFee: 500, treatmentAmount: 1500, paid: 500 })).toBe(1500);
    expect(balanceOf({ consultationFee: 500, treatmentAmount: 1500, paid: 2500 })).toBe(0);
  });
});

describe('dayTotals', () => {
  it('sums billed, collected and outstanding, skipping cancelled visits', () => {
    const totals = dayTotals([
      visit({ consultationFee: 500, treatmentAmount: 2500, paid: 3000 }),
      visit({ consultationFee: 1000, treatmentAmount: 4000, paid: 1000 }),
      visit({ status: 'waiting', consultationFee: 500, paid: 0 }),
      visit({ status: 'cancelled', consultationFee: 9000 }),
    ]);
    expect(totals).toEqual({ billed: 8500, collected: 4000, outstanding: 4500 });
  });
});
