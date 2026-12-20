import { Component, computed, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth.store';
import type { Permission } from '../../core/auth/permission.model';
import { ClinicSettingsStore } from '../../domain/staff/clinic-settings.store';
import { ClinicMark } from '../../shared/ui/clinic-mark';
import { SETTINGS_PERMISSIONS } from '../settings/settings-links';

interface NavItem {
  path: string;
  labelKey: string;
  icon: string;
  anyOf: Permission[];
}

const NAV_ITEMS: NavItem[] = [
  {
    path: '/reception',
    labelKey: 'nav.reception',
    icon: 'pi-desktop',
    anyOf: ['reception.read'],
  },
  { path: '/my-day', labelKey: 'nav.myDay', icon: 'pi-user-edit', anyOf: ['consultation.write'] },
  { path: '/agenda', labelKey: 'nav.agenda', icon: 'pi-calendar', anyOf: ['appointment.read'] },
  {
    path: '/history',
    labelKey: 'nav.history',
    icon: 'pi-history',
    anyOf: ['history.read'],
  },
  { path: '/patients', labelKey: 'nav.patients', icon: 'pi-users', anyOf: ['patient.read'] },
  {
    path: '/settings',
    labelKey: 'nav.settings',
    icon: 'pi-cog',
    anyOf: SETTINGS_PERMISSIONS,
  },
];

@Component({
  selector: 'app-sidebar-nav',
  imports: [RouterLink, RouterLinkActive, TranslocoModule, ClinicMark],
  templateUrl: './sidebar-nav.html',
  host: { class: 'flex h-full flex-col' },
})
export class SidebarNav {
  private readonly auth = inject(AuthStore);
  protected readonly settings = inject(ClinicSettingsStore);

  readonly navigated = output<void>();

  protected readonly items = computed(() =>
    NAV_ITEMS.filter((i) => i.anyOf.length === 0 || this.auth.canAny(...i.anyOf)),
  );
}
