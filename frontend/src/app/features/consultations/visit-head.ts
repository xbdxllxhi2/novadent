import { Component, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';

/**
 * Shared by the header and the rows so every queue lines up. Needs an `@container` parent: columns
 * when it is wide enough, a stacked block otherwise.
 */
export const QUEUE_COLUMNS =
  '@5xl:grid-cols-[126px_minmax(0,1fr)_minmax(0,1.1fr)_84px_84px_84px_122px_210px] @5xl:items-center @5xl:gap-x-3';

/** Column titles above a list of `app-visit-row`. */
@Component({
  selector: 'app-visit-head',
  imports: [TranslocoModule],
  template: `
    <span>{{ 'common.time' | transloco }}</span>
    <span>{{ 'common.patient' | transloco }}</span>
    <span>{{ (showDoctor() ? 'visit.doctorAndReason' : 'visit.reason') | transloco }}</span>
    <span class="text-end">{{ 'payment.total' | transloco }}</span>
    <span class="text-end">{{ 'reception.paidLabel' | transloco }}</span>
    <span class="text-end">{{ 'payment.balanceShort' | transloco }}</span>
    <span class="ps-3">{{ 'consultation.payment' | transloco }}</span>
    <span></span>
  `,
  host: { class: 'hidden py-2 text-meta text-surface-400 @5xl:grid ' + QUEUE_COLUMNS },
})
export class VisitHead {
  readonly showDoctor = input(true);
}
