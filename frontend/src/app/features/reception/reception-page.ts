import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import { AuthStore } from '../../core/auth/auth.store';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import { balanceOf, dayTotals } from '../../domain/dossiers/consultation-math';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { EmptyState } from '../../shared/ui/empty-state';
import { KpiTile } from '../../shared/ui/kpi-tile';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { PageHeader } from '../../shared/ui/page-header';
import { TodayAppointments } from '../appointments/today-appointments';
import { VisitHead } from '../consultations/visit-head';
import { VisitRow } from '../consultations/visit-row';
import { FeeDialog } from './fee-dialog';
import { PaymentDialog } from './payment-dialog';
import { RegisterVisitDialog } from './register-visit-dialog';

const REFRESH_MS = 60_000;

/**
 * The desk: today's appointments to check in, who is waiting, who is with a doctor, who is done
 * and still has to pay. Reception registers arrivals, charges the consultation fee and collects
 * whatever is due, including the treatment amount the doctor priced. No clinical content here.
 */
@Component({
  selector: 'app-reception-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TranslocoModule,
    Button,
    EmptyState,
    KpiTile,
    MoneyPipe,
    PageHeader,
    Tooltip,
    TodayAppointments,
    VisitHead,
    VisitRow,
    FeeDialog,
    PaymentDialog,
    RegisterVisitDialog,
  ],
  templateUrl: './reception-page.html',
  host: { class: 'block' },
})
export class ReceptionPage implements OnInit, OnDestroy {
  protected readonly consultations = inject(ConsultationsStore);
  protected readonly appointments = inject(AppointmentsStore);
  protected readonly auth = inject(AuthStore);
  protected readonly patients = inject(PatientNamesStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly registerOpen = signal(false);
  /** The appointment being checked in, so the registration is pre-filled and then marks it honored. */
  protected readonly arrivingFrom = signal<Appointment | null>(null);
  protected readonly payFor = signal<Consultation | null>(null);
  protected readonly payOpen = signal(false);
  protected readonly feeFor = signal<Consultation | null>(null);
  protected readonly feeOpen = signal(false);

  protected readonly waiting = computed(() =>
    this.consultations.today().filter((c) => c.status === 'waiting'),
  );
  protected readonly withDoctor = computed(() =>
    this.consultations.today().filter((c) => c.status === 'in-progress'),
  );
  protected readonly done = computed(() =>
    this.consultations
      .today()
      .filter((c) => c.status === 'done')
      .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? '')),
  );
  protected readonly expected = computed(() =>
    this.appointments.forDay().filter((a) => a.status === 'planned'),
  );
  protected readonly visitCount = computed(
    () => this.consultations.today().filter((c) => c.status !== 'cancelled').length,
  );
  protected readonly totals = computed(() => dayTotals(this.consultations.today()));
  protected readonly canPay = computed(() => this.auth.can('payment.write'));
  protected readonly canPrintReceipt = computed(() => this.auth.can('receipt.print'));
  protected readonly canSetFee = computed(() => this.auth.can('fee.write'));
  protected readonly canRegister = computed(() => this.auth.can('consultation.register'));
  protected readonly canCancel = computed(() => this.auth.can('consultation.cancel'));
  protected readonly canSeeAppointments = computed(() => this.auth.can('appointment.read'));
  protected readonly balance = balanceOf;

  constructor() {
    effect(() =>
      this.patients.ensure([
        ...this.consultations.today().map((c) => c.patientId),
        ...this.appointments.forDay().map((a) => a.patientId),
      ]),
    );
  }

  ngOnInit(): void {
    this.refresh();
    this.refreshTimer = setInterval(() => this.refresh(), REFRESH_MS);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  protected newVisit(): void {
    this.arrivingFrom.set(null);
    this.registerOpen.set(true);
  }

  protected arrive(a: Appointment): void {
    this.arrivingFrom.set(a);
    this.registerOpen.set(true);
  }

  protected registered(c: Consultation): void {
    const a = this.arrivingFrom();
    if (a) this.appointments.markHonored(a.id, c.id);
    this.arrivingFrom.set(null);
  }

  protected openConsultation(c: Consultation): void {
    void this.router.navigate(['/consultations', c.id]);
  }

  protected collect(c: Consultation): void {
    this.payFor.set(c);
    this.payOpen.set(true);
  }

  protected setFee(c: Consultation): void {
    this.feeFor.set(c);
    this.feeOpen.set(true);
  }

  protected cancel(c: Consultation): void {
    this.confirm.confirm({
      header: this.transloco.translate('reception.cancelVisit'),
      message: this.transloco.translate('reception.cancelConfirm'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.consultations.cancel(c.id),
    });
  }

  private refresh(): void {
    this.consultations.loadToday();
    if (this.canSeeAppointments()) this.appointments.loadToday();
  }
}
