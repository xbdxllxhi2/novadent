import type { PaymentState } from '../../domain/dossiers/consultation-math';
import type { ConsultationStatus } from '../../domain/dossiers/consultation.model';
import type { StatusTone } from '../../shared/ui/status-tag';

const STATUS_TONE: Record<ConsultationStatus, StatusTone> = {
  waiting: 'warn',
  'in-progress': 'primary',
  done: 'success',
  cancelled: 'neutral',
};

const PAYMENT_TONE: Record<PaymentState, StatusTone> = {
  unset: 'neutral',
  due: 'danger',
  partial: 'warn',
  paid: 'success',
};

export function consultationTone(status: ConsultationStatus): StatusTone {
  return STATUS_TONE[status];
}

export function paymentTone(state: PaymentState): StatusTone {
  return PAYMENT_TONE[state];
}
