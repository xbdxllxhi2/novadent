import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import { localDays, parseDateLike, toIsoDate } from '../../core/i18n/formats';
import { NotifyService } from '../../core/notify/notify.service';
import { dayTotals } from '../../domain/dossiers/consultation-math';
import type { Consultation, ConsultationFilter } from '../../domain/dossiers/consultation.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { KpiTile } from '../../shared/ui/kpi-tile';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { PageHeader } from '../../shared/ui/page-header';
import { PatientName } from '../../shared/ui/patient-name';
import { VisitTable } from '../consultations/visit-table';
import { PatientSearch } from '../patients/patient-search';
import { PaymentDialog } from '../reception/payment-dialog';

type PaymentFilter = NonNullable<ConsultationFilter['payment']> | 'all';

/** `doctor` in the URL when a doctor looks at everyone instead of themselves. */
const EVERYONE = 'all';

/**
 * Every visit, past days included: where the desk finds what is still owed. The filters live in the
 * URL, so opening a visit and coming back keeps them.
 */
@Component({
  selector: 'app-history-page',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    DatePicker,
    Select,
    SelectButton,
    KpiTile,
    MoneyPipe,
    PageHeader,
    PatientName,
    VisitTable,
    PatientSearch,
    PaymentDialog,
  ],
  templateUrl: './history-page.html',
  host: { class: 'block' },
})
export class HistoryPage {
  private readonly backend = inject(DossiersBackend);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly staff = inject(StaffStore);
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  protected readonly patients = inject(PatientNamesStore);

  // Query parameters, bound by withComponentInputBinding.
  readonly from = input<string>();
  readonly to = input<string>();
  readonly doctor = input<string>();
  readonly payment = input<string>();
  readonly patient = input<string>();

  protected readonly visits = signal<Consultation[]>([]);
  protected readonly loading = signal(false);
  protected readonly payFor = signal<Consultation | null>(null);
  protected readonly payOpen = signal(false);

  protected readonly fromDate = computed(() => parseDateLike(this.from() ?? ''));
  protected readonly toDate = computed(() => parseDateLike(this.to() ?? ''));
  protected readonly paymentFilter = computed<PaymentFilter>(() => {
    const p = this.payment();
    return p === 'outstanding' || p === 'paid' ? p : 'all';
  });
  /** Doctors start on their own visits, the desk on everyone's. */
  protected readonly doctorId = computed(() => this.doctor() ?? this.auth.doctorId() ?? EVERYONE);
  protected readonly selectedPatient = computed(() => this.patients.get(this.patient()));
  protected readonly canPay = computed(() => this.auth.can('payment.write'));
  protected readonly totals = computed(() => dayTotals(this.visits()));
  protected readonly count = computed(
    () => this.visits().filter((c) => c.status !== 'cancelled').length,
  );
  protected readonly filtered = computed(() =>
    [this.from(), this.to(), this.doctor(), this.payment(), this.patient()].some(Boolean),
  );
  protected readonly paymentOptions: PaymentFilter[] = ['all', 'outstanding', 'paid'];
  protected readonly doctorOptions = computed(() => {
    this.translation();
    return [
      { id: EVERYONE, nameLatin: this.transloco.translate('appointments.allDoctors') },
      ...this.staff.doctors().map((d) => ({ id: d.id, nameLatin: d.nameLatin })),
    ];
  });

  private readonly query = computed<ConsultationFilter>(() => {
    const first = this.fromDate();
    const last = this.toDate();
    const doctor = this.doctorId();
    const payment = this.paymentFilter();
    return {
      from: first ? localDays(first).from : undefined,
      to: last ? localDays(last).to : undefined,
      doctorId: doctor === EVERYONE ? undefined : doctor,
      patientId: this.patient(),
      payment: payment === 'all' ? undefined : payment,
    };
  });

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => this.load(query));
    });
    effect(() => {
      const chosen = this.patient();
      const ids = this.visits().map((c) => c.patientId);
      this.patients.ensure(chosen ? [chosen, ...ids] : ids);
    });
  }

  /** Null clears a criterion. */
  protected filter(params: Record<string, string | null>): void {
    void this.router.navigate([], {
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected setDay(which: 'from' | 'to', date: Date | null): void {
    this.filter({ [which]: date ? toIsoDate(date) : null });
  }

  protected choosePatient(p: Patient): void {
    this.patients.put(p);
    this.filter({ patient: p.id });
  }

  protected clear(): void {
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  protected open(c: Consultation): void {
    void this.router.navigate(['/consultations', c.id]);
  }

  protected collect(c: Consultation): void {
    this.payFor.set(c);
    this.payOpen.set(true);
  }

  /** Closing the dialog may follow a payment: refresh what is listed. */
  protected paymentClosed(visible: boolean): void {
    this.payOpen.set(visible);
    if (!visible) this.load(this.query());
  }

  private load(query: ConsultationFilter): void {
    this.loading.set(true);
    this.backend.listConsultations(query).subscribe({
      next: (list) => {
        if (query !== this.query()) return;
        this.visits.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.notify.failure(e);
      },
    });
  }
}
