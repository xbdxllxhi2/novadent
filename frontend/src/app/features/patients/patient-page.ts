import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Tab, TabList, Tabs } from 'primeng/tabs';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { HasPermission } from '../../core/auth/has-permission.directive';
import type { Permission } from '../../core/auth/permission.model';
import { localDays } from '../../core/i18n/formats';
import { LocaleStore } from '../../core/i18n/locale.store';
import { AppointmentsStore } from '../../domain/appointments/appointments.store';
import type { Consultation } from '../../domain/dossiers/consultation.model';
import { ConsultationsStore } from '../../domain/dossiers/consultations.store';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import { DossiersStore } from '../../domain/dossiers/dossiers.store';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientNamesStore } from '../../domain/patients/patient-names.store';
import { PatientsStore } from '../../domain/patients/patients.store';
import { StaffStore } from '../../domain/staff/staff.store';
import { AppDatePipe } from '../../shared/ui/app-date.pipe';
import { EmptyState } from '../../shared/ui/empty-state';
import { Fact } from '../../shared/ui/fact';
import { LoadingBlock } from '../../shared/ui/loading-block';
import { PageHeader } from '../../shared/ui/page-header';
import { PatientName, patientDisplayName } from '../../shared/ui/patient-name';
import { PhonePipe } from '../../shared/ui/phone.pipe';
import { StatusTag } from '../../shared/ui/status-tag';
import { AppointmentDialog } from '../appointments/appointment-dialog';
import { AppointmentTable } from '../appointments/appointment-table';
import { VisitTable } from '../consultations/visit-table';
import { NewDossierDialog } from '../dossiers/new-dossier-dialog';
import { SpecialtyTag } from '../dossiers/specialty-tag';
import { RegisterVisitDialog } from '../reception/register-visit-dialog';
import { ToothChart } from '../odontogram/tooth-chart';
import { PatientDocuments } from './patient-documents';
import { PatientFacts } from './patient-facts';
import { PatientFormDialog } from './patient-form-dialog';

interface TabDef {
  id: string;
  labelKey: string;
  icon: string;
  needs?: Permission;
}

const TABS: TabDef[] = [
  { id: 'overview', labelKey: 'patients.tabOverview', icon: 'pi-id-card' },
  { id: 'dossiers', labelKey: 'patients.tabDossiers', icon: 'pi-folder-open' },
  { id: 'chart', labelKey: 'patients.tabChart', icon: 'pi-th-large' },
  { id: 'care', labelKey: 'patients.tabCare', icon: 'pi-list-check', needs: 'consultation.read' },
  {
    id: 'prescriptions',
    labelKey: 'patients.tabPrescriptions',
    icon: 'pi-file-edit',
    needs: 'consultation.read',
  },
  { id: 'documents', labelKey: 'patients.tabDocuments', icon: 'pi-images' },
  { id: 'visits', labelKey: 'patients.tabVisits', icon: 'pi-history', needs: 'consultation.read' },
  {
    id: 'appointments',
    labelKey: 'patients.tabAppointments',
    icon: 'pi-calendar',
    needs: 'appointment.read',
  },
];

/**
 * Clinicians read the patient file through tabs, one aspect each (`?tab=`). Without
 * `dossier.read` the page is a single view: demographics, upcoming appointments and visits.
 */
@Component({
  selector: 'app-patient-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TranslocoModule,
    Button,
    Tabs,
    TabList,
    Tab,
    HasPermission,
    AppDatePipe,
    EmptyState,
    LoadingBlock,
    PageHeader,
    PatientName,
    PhonePipe,
    StatusTag,
    AppointmentDialog,
    AppointmentTable,
    VisitTable,
    NewDossierDialog,
    SpecialtyTag,
    RegisterVisitDialog,
    Fact,
    PatientFacts,
    PatientFormDialog,
    PatientDocuments,
    ToothChart,
  ],
  templateUrl: './patient-page.html',
  host: { class: 'block' },
})
export class PatientPage {
  protected readonly store = inject(PatientsStore);
  protected readonly dossiers = inject(DossiersStore);
  protected readonly consultations = inject(ConsultationsStore);
  protected readonly appointments = inject(AppointmentsStore);
  protected readonly staff = inject(StaffStore);
  protected readonly auth = inject(AuthStore);
  private readonly names = inject(PatientNamesStore);
  private readonly router = inject(Router);
  private readonly locale = inject(LocaleStore);
  private readonly confirm = inject(ConfirmationService);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly transloco = inject(TranslocoService);

  /** Route param, bound by withComponentInputBinding. */
  readonly id = input.required<string>();
  readonly tab = input<string>();

  protected readonly editOpen = signal(false);
  protected readonly visitOpen = signal(false);
  protected readonly dossierOpen = signal(false);
  protected readonly apptOpen = signal(false);

  protected readonly canRegister = computed(() => this.auth.can('consultation.register'));
  protected readonly canOpenDossier = computed(() => this.auth.can('dossier.create'));
  protected readonly canSeeDossiers = computed(() => this.auth.can('dossier.read'));
  protected readonly canSeeVisits = computed(() => this.auth.can('consultation.read'));
  protected readonly canSeeAppointments = computed(() => this.auth.can('appointment.read'));
  protected readonly canBook = computed(() => this.auth.can('appointment.create'));
  protected readonly visits = computed(() =>
    this.consultations.history().filter((c) => c.patientId === this.id()),
  );
  protected readonly tabs = computed(() => TABS.filter((t) => !t.needs || this.auth.can(t.needs)));
  protected readonly activeTab = computed(
    () => this.tabs().find((t) => t.id === this.tab())?.id ?? 'overview',
  );
  protected readonly care = computed(() => this.visits().filter((c) => c.acts.length || c.notes));
  protected readonly prescriptions = computed(() =>
    this.visits().filter((c) => c.prescription.trim()),
  );
  protected readonly lastDone = computed(
    () => this.visits().find((c) => c.status === 'done') ?? null,
  );
  protected readonly allAppointments = computed(() =>
    this.appointments
      .forPatient()
      .filter((a) => a.patientId === this.id())
      .reverse(),
  );
  protected readonly upcoming = computed(() => {
    const today = localDays(new Date()).from;
    return this.appointments
      .forPatient()
      .filter((a) => a.patientId === this.id() && a.status === 'planned' && a.startsAt >= today);
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.store.load(id);
      if (this.canSeeDossiers()) this.dossiers.loadForPatient(id);
      if (this.canSeeVisits()) this.consultations.loadForPatient(id);
      if (this.canSeeAppointments()) this.appointments.loadForPatient(id);
    });
    effect(() => {
      const p = this.store.current();
      if (p) this.names.put(p);
    });
  }

  protected visitCount(d: Dossier): number {
    return this.visits().filter((c) => c.dossierId === d.id && c.status !== 'cancelled').length;
  }

  protected lastVisit(d: Dossier): string | null {
    return (
      this.visits().find((c) => c.dossierId === d.id && c.status === 'done')?.arrivedAt ?? null
    );
  }

  protected openDossier(d: Dossier): void {
    void this.router.navigate(['/dossiers', d.id]);
  }

  protected displayName(p: Patient): string {
    return patientDisplayName(p, this.locale.lang());
  }

  protected reloadVisits(): void {
    this.consultations.loadForPatient(this.id());
  }

  protected openConsultation(c: Consultation): void {
    void this.router.navigate(['/consultations', c.id]);
  }

  protected toggleArchive(patient: Patient): void {
    if (patient.archived) {
      this.confirmSave.ask(() => this.store.setArchived(patient.id, false), {
        header: 'patients.restore',
        message: 'confirm.restore',
      });
      return;
    }
    this.confirm.confirm({
      header: this.transloco.translate('patients.archive'),
      message: this.transloco.translate('patients.archiveConfirm'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.store.setArchived(patient.id, true),
    });
  }
}
