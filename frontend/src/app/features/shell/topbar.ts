import { Component, computed, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { MenuItem } from 'primeng/api';
import { Avatar } from 'primeng/avatar';
import { Menu } from 'primeng/menu';
import { Select } from 'primeng/select';
import { AuthStore } from '../../core/auth/auth.store';
import { APP_LANGS, AppLang, LocaleStore } from '../../core/i18n/locale.store';
import { ThemeToggle } from '../../core/theme/theme-toggle';
import type { Patient } from '../../domain/patients/patient.model';
import { PatientSearch } from '../patients/patient-search';

const LANG_LABELS: Record<AppLang, string> = { fr: 'Français', ar: 'العربية', en: 'English' };

@Component({
  selector: 'app-topbar',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    Avatar,
    Menu,
    Select,
    ThemeToggle,
    PatientSearch,
  ],
  templateUrl: './topbar.html',
  host: {
    class:
      'flex h-[56px] flex-none items-center gap-2 border-b border-surface-700 bg-surface-950 px-3 sm:px-5',
  },
})
export class Topbar {
  protected readonly auth = inject(AuthStore);
  protected readonly locale = inject(LocaleStore);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  readonly menuClick = output<void>();

  protected readonly langOptions = APP_LANGS.map((code) => ({ code, label: LANG_LABELS[code] }));
  protected readonly canSearch = computed(() => this.auth.can('patient.read'));
  protected readonly roleLabel = computed(() => {
    const name = this.auth.role()?.name ?? '';
    return name.startsWith('roles.') ? this.transloco.translate(name) : name;
  });
  private readonly translation = toSignal(this.transloco.selectTranslation());
  protected readonly userMenu = computed<MenuItem[]>(() => {
    this.translation();
    return [
      {
        label: this.transloco.translate('auth.signOut'),
        icon: 'pi pi-sign-out',
        command: () => void this.auth.logout(),
      },
    ];
  });

  protected open(patient: Patient): void {
    void this.router.navigate(['/patients', patient.id]);
  }
}
