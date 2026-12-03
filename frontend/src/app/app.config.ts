import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { MockAppointmentsBackend } from './backends/mock/mock-appointments-backend';
import { MockAuthBackend } from './backends/mock/mock-auth-backend';
import { MockClinicalBackend } from './backends/mock/mock-clinical-backend';
import { MockDossiersBackend } from './backends/mock/mock-dossiers-backend';
import { MockPatientsBackend } from './backends/mock/mock-patients-backend';
import { MockStaffBackend } from './backends/mock/mock-staff-backend';
import { RemoteAppointmentsBackend } from './backends/remote/remote-appointments-backend';
import { RemoteAuthBackend } from './backends/remote/remote-auth-backend';
import { RemoteClinicalBackend } from './backends/remote/remote-clinical-backend';
import { RemoteDossiersBackend } from './backends/remote/remote-dossiers-backend';
import { RemotePatientsBackend } from './backends/remote/remote-patients-backend';
import { RemoteStaffBackend } from './backends/remote/remote-staff-backend';
import { AuthBackend } from './core/auth/auth-backend';
import { AuthStore } from './core/auth/auth.store';
import { LocaleStore } from './core/i18n/locale.store';
import { TranslocoHttpLoader } from './core/i18n/transloco-loader';
import { NovadentPreset } from './core/theme/novadent-preset';
import { AppointmentsBackend } from './domain/appointments/appointments-backend';
import { ClinicalBackend } from './domain/clinical/clinical-backend';
import { DossiersBackend } from './domain/dossiers/dossiers-backend';
import { PatientsBackend } from './domain/patients/patients-backend';
import { StaffBackend } from './domain/staff/staff-backend';
import { environment } from '../environments/environment';

const remote = environment.backend === 'remote';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideHttpClient(),
    provideTransloco({
      config: {
        availableLangs: ['fr', 'ar', 'en'],
        defaultLang: 'fr',
        fallbackLang: 'fr',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
        missingHandler: { useFallbackTranslation: true, logMissingKey: isDevMode() },
      },
      loader: TranslocoHttpLoader,
    }),
    providePrimeNG({
      theme: { preset: NovadentPreset, options: { darkModeSelector: '.dark' } },
      ripple: false,
    }),
    MessageService,
    ConfirmationService,

    // Backend seams: one line per bounded context. The remote adapters are stubs until the API exists.
    {
      provide: AuthBackend,
      useFactory: () => (remote ? inject(RemoteAuthBackend) : inject(MockAuthBackend)),
    },
    {
      provide: StaffBackend,
      useFactory: () => (remote ? inject(RemoteStaffBackend) : inject(MockStaffBackend)),
    },
    {
      provide: PatientsBackend,
      useFactory: () => (remote ? inject(RemotePatientsBackend) : inject(MockPatientsBackend)),
    },
    {
      provide: DossiersBackend,
      useFactory: () => (remote ? inject(RemoteDossiersBackend) : inject(MockDossiersBackend)),
    },
    {
      provide: ClinicalBackend,
      useFactory: () => (remote ? inject(RemoteClinicalBackend) : inject(MockClinicalBackend)),
    },
    {
      provide: AppointmentsBackend,
      useFactory: () =>
        remote ? inject(RemoteAppointmentsBackend) : inject(MockAppointmentsBackend),
    },

    // Language and direction must be applied before the first render; the session before guards run.
    provideAppInitializer(() => {
      inject(LocaleStore);
      return inject(AuthStore).restore();
    }),
  ],
};
