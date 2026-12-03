import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { AuthStore } from '../../core/auth/auth.store';
import { formatDate, localDays, toIsoDate } from '../../core/i18n/formats';
import { LocaleStore } from '../../core/i18n/locale.store';
import type { Appointment } from '../../domain/appointments/appointment.model';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { PageHeader } from '../../shared/ui/page-header';
import { PatientName } from '../../shared/ui/patient-name';
import { StatusTag, StatusTone } from '../../shared/ui/status-tag';
import { RegisterVisitDialog } from '../reception/register-visit-dialog';
import { AppointmentDialog } from './appointment-dialog';

type View = 'day' | 'week' | 'month';

interface DayCell {
  date: Date;
  iso: string;
  inMonth: boolean;
  isToday: boolean;
  items: Appointment[];
}

const TONE: Record<Appointment['status'], StatusTone> = {
  planned: 'primary',
  honored: 'success',
  cancelled: 'neutral',
};

const MONTH_CHIPS = 3;

/**
 * Bookings by day, week or month. The desk checks patients in from the day view; everybody books
 * and moves. Doctors land on their own appointments, the desk on everyone's.
 */
@Component({
  selector: 'app-agenda-page',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    DatePicker,
    Select,
    SelectButton,
    AppDatePipe,
    PageHeader,
    PatientName,
    StatusTag,
    RegisterVisitDialog,
    AppointmentDialog,
  ],
  templateUrl: './agenda-page.html',
  host: { class: 'block' },
})
export class AgendaPage {
  protected readonly store = inject(AppointmentsStore);
  protected readonly patients = inject(PatientNamesStore);
  protected readonly staff = inject(StaffStore);
  protected readonly auth = inject(AuthStore);
  private readonly locale = inject(LocaleStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);

  protected readonly view = signal<View>('day');
  protected readonly date = signal<Date>(startOfDay(new Date()));
  protected readonly doctorId = signal<string | null>(this.auth.doctorId());
  protected readonly bookOpen = signal(false);
  protected readonly editing = signal<Appointment | null>(null);
  protected readonly arriving = signal<Appointment | null>(null);
  protected readonly registerOpen = signal(false);

  protected readonly viewOptions: { value: View; labelKey: string }[] = [
    { value: 'day', labelKey: 'appointments.viewDay' },
    { value: 'week', labelKey: 'appointments.viewWeek' },
    { value: 'month', labelKey: 'appointments.viewMonth' },
  ];
  protected readonly doctorOptions = computed(() => [
    { id: null as string | null, nameLatin: this.transloco.translate('appointments.allDoctors') },
    ...this.staff
      .activeDoctors()
      .map((d) => ({ id: d.id as string | null, nameLatin: d.nameLatin })),
  ]);

  protected readonly iso = computed(() => toIsoDate(this.date()));
  protected readonly today = toIsoDate(new Date());
  protected readonly isToday = computed(() => this.iso() === this.today);
  protected readonly canBook = computed(() => this.auth.can('appointment.create'));
  protected readonly canMove = computed(() => this.auth.can('appointment.update'));
  protected readonly canCancel = computed(() => this.auth.can('appointment.cancel'));
  protected readonly canCheckIn = computed(() => this.auth.can('consultation.register'));
  protected readonly tone = (a: Appointment): StatusTone => TONE[a.status];
  protected readonly monthChips = MONTH_CHIPS;

  /** The dates the current view spans; the month grid is always six full weeks. */
  protected readonly span = computed<{ from: Date; to: Date }>(() => {
    const d = this.date();
    switch (this.view()) {
      case 'day':
        return { from: d, to: d };
      case 'week':
        return { from: startOfWeek(d), to: addDays(startOfWeek(d), 6) };
      case 'month': {
        const from = startOfWeek(new Date(d.getFullYear(), d.getMonth(), 1));
        return { from, to: addDays(from, 41) };
      }
    }
  });
  protected readonly title = computed(() => {
    const { from, to } = this.span();
    const locale = this.locale.locale();
    switch (this.view()) {
      case 'day':
        return formatDate(from, locale, 'weekdayLong');
      case 'week':
        return `${formatDate(from, locale, 'weekdayShort')} - ${formatDate(to, locale, 'medium')}`;
      case 'month':
        return formatDate(this.date(), locale, 'monthYear');
    }
  });

  private readonly visible = computed(() => {
    const doctor = this.doctorId();
    return this.store.forRange().filter((a) => !doctor || a.doctorId === doctor);
  });
  private readonly byDay = computed(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of this.visible()) {
      const day = toIsoDate(new Date(a.startsAt));
      map.set(day, [...(map.get(day) ?? []), a]);
    }
    return map;
  });
  protected readonly dayItems = computed(() => this.byDay().get(this.iso()) ?? []);
  protected readonly cells = computed<DayCell[]>(() => {
    const { from, to } = this.span();
    const month = this.date().getMonth();
    const cells: DayCell[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const iso = toIsoDate(d);
      cells.push({
        date: d,
        iso,
        inMonth: d.getMonth() === month,
        isToday: iso === this.today,
        items: this.byDay().get(iso) ?? [],
      });
    }
    return cells;
  });

  constructor() {
    effect(() => {
      const { from, to } = this.span();
      this.store.loadRange(localDays(from, to));
    });
    effect(() => this.patients.ensure(this.store.forRange().map((a) => a.patientId)));
  }

  protected shift(direction: -1 | 1): void {
    const d = new Date(this.date());
    if (this.view() === 'month') d.setMonth(d.getMonth() + direction);
    else d.setDate(d.getDate() + direction * (this.view() === 'week' ? 7 : 1));
    this.date.set(d);
  }

  protected goToday(): void {
    this.date.set(startOfDay(new Date()));
  }

  protected setDate(d: Date | null): void {
    if (d) this.date.set(startOfDay(d));
  }

  protected openDay(d: Date): void {
    this.date.set(startOfDay(d));
    this.view.set('day');
  }

  protected book(): void {
    this.editing.set(null);
    this.bookOpen.set(true);
  }

  /** A card in the week or month view: move it when possible, otherwise go to the patient. */
  protected pick(a: Appointment): void {
    if (a.status === 'planned' && this.canMove()) this.edit(a);
    else this.openPatient(a);
  }

  protected edit(a: Appointment): void {
    this.editing.set(a);
    this.bookOpen.set(true);
  }

  protected cancel(a: Appointment): void {
    this.confirm.confirm({
      header: this.transloco.translate('appointments.cancel'),
      message: this.transloco.translate('appointments.cancelConfirm'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.store.cancel(a.id),
    });
  }

  protected arrive(a: Appointment): void {
    this.arriving.set(a);
    this.registerOpen.set(true);
  }

  protected registered(c: Consultation): void {
    const a = this.arriving();
    if (a) this.store.markHonored(a.id, c.id);
    this.arriving.set(null);
  }

  protected openPatient(a: Appointment): void {
    void this.router.navigate(['/patients', a.patientId]);
  }
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** Weeks start on Monday. */
function startOfWeek(d: Date): Date {
  const copy = startOfDay(d);
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return copy;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}
