import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { AuthStore } from './core/auth/auth.store';
import { homeRedirectGuard } from './core/auth/home-redirect.guard';
import { unsavedChangesGuard } from './core/confirm/unsaved-changes.service';
import { permissionGuard } from './core/auth/permission.guard';
import { ROLE_PERMISSIONS, USER_PERMISSIONS } from './core/auth/permission.model';
import { SETTINGS_LINKS, SETTINGS_PERMISSIONS } from './features/settings/settings-links';

export const routes: Routes = [
  {
    path: 'sign-in',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/sign-in-page').then((m) => m.SignInPage),
  },
  {
    path: 'forbidden',
    loadComponent: () => import('./features/auth/forbidden-page').then((m) => m.ForbiddenPage),
  },
  {
    path: 'print/prescription/:id',
    canActivate: [authGuard, permissionGuard('dossier.read')],
    loadComponent: () =>
      import('./features/consultations/prescription-print-page').then(
        (m) => m.PrescriptionPrintPage,
      ),
  },
  {
    path: 'print/receipt/:id/:paymentId',
    canActivate: [authGuard, permissionGuard('receipt.print')],
    loadComponent: () =>
      import('./features/reception/receipt-print-page').then((m) => m.ReceiptPrintPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./features/shell/app-shell').then((m) => m.AppShell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },
      {
        path: 'reception',
        canActivate: [permissionGuard('reception.read')],
        loadComponent: () =>
          import('./features/reception/reception-page').then((m) => m.ReceptionPage),
      },
      {
        path: 'my-day',
        canActivate: [permissionGuard('consultation.write')],
        loadComponent: () => import('./features/doctor/my-day-page').then((m) => m.MyDayPage),
      },
      {
        path: 'agenda',
        canActivate: [permissionGuard('appointment.read')],
        loadComponent: () =>
          import('./features/appointments/agenda-page').then((m) => m.AgendaPage),
      },
      {
        path: 'patients',
        canActivate: [permissionGuard('patient.read')],
        loadComponent: () =>
          import('./features/patients/patients-page').then((m) => m.PatientsPage),
      },
      {
        path: 'patients/:id',
        canActivate: [permissionGuard('patient.read')],
        loadComponent: () => import('./features/patients/patient-page').then((m) => m.PatientPage),
      },
      {
        path: 'history',
        canActivate: [permissionGuard('history.read')],
        loadComponent: () => import('./features/history/history-page').then((m) => m.HistoryPage),
      },
      {
        path: 'dossiers/:id',
        canDeactivate: [unsavedChangesGuard],
        canActivate: [permissionGuard('dossier.read')],
        loadComponent: () => import('./features/dossiers/dossier-page').then((m) => m.DossierPage),
      },
      {
        path: 'consultations/:id',
        canDeactivate: [unsavedChangesGuard],
        canActivate: [permissionGuard('consultation.read')],
        loadComponent: () =>
          import('./features/consultations/consultation-page').then((m) => m.ConsultationPage),
      },
      {
        path: 'settings',
        canActivate: [permissionGuard(...SETTINGS_PERMISSIONS)],
        loadComponent: () =>
          import('./features/settings/settings-page').then((m) => m.SettingsPage),
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: () => {
              const auth = inject(AuthStore);
              return SETTINGS_LINKS.find((l) => auth.canAny(...l.anyOf))?.path ?? 'general';
            },
          },
          {
            path: 'general',
            canDeactivate: [unsavedChangesGuard],
            canActivate: [permissionGuard('settings.clinic')],
            loadComponent: () =>
              import('./features/settings/general-settings').then((m) => m.GeneralSettings),
          },
          {
            path: 'users',
            canActivate: [permissionGuard(...USER_PERMISSIONS)],
            loadComponent: () =>
              import('./features/settings/users-settings').then((m) => m.UsersSettings),
          },
          {
            path: 'roles',
            canActivate: [permissionGuard(...ROLE_PERMISSIONS)],
            loadComponent: () =>
              import('./features/settings/roles-settings').then((m) => m.RolesSettings),
          },
          {
            path: 'demo',
            canActivate: [permissionGuard('settings.demo')],
            loadComponent: () =>
              import('./features/settings/demo-data-settings').then((m) => m.DemoDataSettings),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
