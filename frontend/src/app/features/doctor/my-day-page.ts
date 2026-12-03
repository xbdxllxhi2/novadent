import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import { DossiersBackend } from '../../domain/dossiers/dossiers-backend';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { EmptyState } from '../../shared/ui/empty-state';
import { PageHeader } from '../../shared/ui/page-header';
import { TodayAppointments } from '../appointments/today-appointments';
import { VisitHead } from '../consultations/visit-head';
import { VisitRow } from '../consultations/visit-row';
import { RegisterVisitDialog } from '../reception/register-visit-dialog';
import { FicheChoiceDialog } from './fiche-choice-dialog';

const REFRESH_MS = 60_000;

/** The doctor's day: take the next waiting patient, go back to the one in the chair, review the rest. */
@Component({
  selector: 'app-my-day-page',
  imports: [
    RouterLink,
    TranslocoModule,
    Button,
    EmptyState,
    PageHeader,
    TodayAppointments,
    VisitHead,
    VisitRow,
    RegisterVisitDialog,
    FicheChoiceDialog,
  ],
  templateUrl: './my-day-page.html',
  host: { class: 'block' },
})
export class MyDayPage implements OnInit, OnDestroy {
  protected readonly consultations = inject(ConsultationsStore);
  protected readonly appointments = inject(AppointmentsStore);
  protected readonly auth = inject(AuthStore);
  protected readonly staff = inject(StaffStore);
  protected readonly patients = inject(PatientNamesStore);
  private readonly dossiersBackend = inject(DossiersBackend);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly router = inject(Router);
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly canRegister = computed(() => this.auth.can('consultation.register'));
  protected readonly canSeeAppointments = computed(() => this.auth.can('appointment.read'));
  protected readonly registerOpen = signal(false);
  protected readonly ficheFor = signal<Consultation | null>(null);
  protected readonly ficheExisting = signal<Dossier[]>([]);
  protected readonly ficheOpen = signal(false);
  protected readonly takingChargeId = signal<string | null>(null);
  protected readonly me = computed(() => this.staff.doctor(this.auth.doctorId()));

  /** A non-doctor with the permission (owner without a chair) sees every doctor's day. */
  private readonly mine = computed(() => {
    const id = this.auth.doctorId();
    return this.consultations.today().filter((c) => !id || c.doctorId === id);
  });
  protected readonly waiting = computed(() => this.mine().filter((c) => c.status === 'waiting'));
  protected readonly inProgress = computed(() =>
    this.mine().filter((c) => c.status === 'in-progress'),
  );
  protected readonly done = computed(() =>
    this.mine()
      .filter((c) => c.status === 'done')
      .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? '')),
  );
  protected readonly isEmpty = computed(
    () => this.mine().filter((c) => c.status !== 'cancelled').length === 0,
  );
  protected readonly plannedToday = computed(() => {
    const id = this.auth.doctorId();
    return this.appointments
      .forDay()
      .filter((a) => a.status === 'planned' && (!id || a.doctorId === id));
  });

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

  /**
   * Desk-registered visits carry no fiche yet: ask which one before starting. The patient's
   * fiches are fetched before the dialog opens so it renders in its final shape right away
   * (no loading state inside it to resize around).
   */
  protected takeCharge(c: Consultation): void {
    if (c.dossierId) {
      this.confirmSave.ask(
        () => this.consultations.start(c.id, null, (started) => this.open(started)),
        { header: 'consultation.start', message: 'confirm.start' },
      );
      return;
    }
    this.takingChargeId.set(c.id);
    this.dossiersBackend.listDossiers(c.patientId).subscribe({
      next: (list) => this.openFicheChoice(c, list),
      error: () => this.openFicheChoice(c, []),
    });
  }

  private openFicheChoice(c: Consultation, existing: Dossier[]): void {
    this.takingChargeId.set(null);
    this.ficheFor.set(c);
    this.ficheExisting.set(existing);
    this.ficheOpen.set(true);
  }

  protected ficheChosen(dossierId: string): void {
    const c = this.ficheFor();
    if (c) this.consultations.start(c.id, dossierId, (started) => this.open(started));
  }

  protected open(c: Consultation): void {
    void this.router.navigate(['/consultations', c.id]);
  }

  private refresh(): void {
    this.consultations.loadToday();
    if (this.canSeeAppointments()) this.appointments.loadToday();
  }
}
